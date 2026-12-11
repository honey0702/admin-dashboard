from datetime import datetime

from django.db import transaction
from django.db.models import Exists, OuterRef, Prefetch, Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet
from rest_framework.views import APIView

from core.responses import ok, created
from core.models import next_order_numbers
from core.pagination import PAGINATION_PARAMETERS, paginated_list_response, paginated_rows_response
from . import services
from .models import Order, OrderItem, OrderStatusHistory, STATUSES
from .serializers import (
    OrderCreateSerializer, OrderPatchSerializer, OrderSerializer,
    OrderStatusHistorySerializer, OrderStatusSerializer,
)


def _parse_bound(value, end_of_day=False):
    dt = datetime.strptime(value, '%Y-%m-%d')
    dt = dt.replace(hour=23, minute=59, second=59) if end_of_day else dt.replace(hour=0, minute=0, second=0)
    return timezone.make_aware(dt, timezone.get_current_timezone())


@extend_schema(tags=['Delivery'])
@extend_schema_view(list=extend_schema(parameters=PAGINATION_PARAMETERS))
class OrderViewSet(ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer
    pagination_class = None
    http_method_names = ['get', 'post', 'patch', 'head']

    def get_queryset(self):
        qs = Order.objects.select_related('linked_sale').prefetch_related(
            'items', Prefetch('history', queryset=OrderStatusHistory.objects.select_related('by').order_by('at')),
        )
        params = self.request.query_params
        status = params.get('status')
        if status and status.lower() != 'all':
            qs = qs.filter(status=status.lower())
        method = params.get('method')
        if method and method.lower() != 'all':
            qs = qs.filter(method=method.lower())
        if params.get('from'):
            qs = qs.filter(created_at__gte=_parse_bound(params['from'], False))
        if params.get('to'):
            qs = qs.filter(created_at__lte=_parse_bound(params['to'], True))
        search = params.get('search') or params.get('q')
        if search:
            matching_item = OrderItem.objects.filter(order_id=OuterRef('pk'), design_code__icontains=search)
            qs = qs.annotate(_has_matching_item=Exists(matching_item)).filter(
                Q(number__icontains=search) | Q(customer_name__icontains=search) |
                Q(phone__icontains=search) | Q(pin__icontains=search) | Q(_has_matching_item=True)
            )
        return qs

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        page_response = paginated_list_response(request, qs, OrderSerializer, 'Orders',
                                                context={'request': request}, view=self)
        if page_response is not None:
            return page_response
        return ok(OrderSerializer(qs, many=True).data, 'Orders')

    def retrieve(self, request, *args, **kwargs):
        return ok(OrderSerializer(self.get_object()).data, 'Order')

    def create(self, request, *args, **kwargs):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        customer = d['customer']
        for field in ('name', 'phone'):
            if not str(customer.get(field, '')).strip():
                raise ValidationError({field: f'customer.{field} is required.'})
        order = services.create_order(
            customer=customer, items=d['items'], method=d['method'],
            payment_mode=d['payment_mode'],
            payment_status=d['payment_status'], expected_date=d.get('expected_date'),
            note=d.get('note', ''), promotion_code=d.get('promotion_code', 'auto'), created_by=request.user,
        )
        return created(OrderSerializer(order).data, 'Order created')

    @action(detail=False, methods=['post'], url_path='import-csv')
    def import_csv(self, request):
        rows = request.data.get('rows') if isinstance(request.data, dict) else None
        if not isinstance(rows, list) or not rows or len(rows) > 500:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'rows': 'Provide between 1 and 500 delivery rows.'})
        serializer = OrderCreateSerializer(data=rows, many=True)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            numbers = next_order_numbers(len(serializer.validated_data))
            orders = [services.create_order(
                customer=row['customer'], items=row['items'], method=row['method'],
                payment_mode=row['payment_mode'], payment_amount=row['payment_amount'],
                payment_status=row['payment_status'], expected_date=row.get('expected_date'),
                note=row.get('note', ''), promotion_code=row.get('promotion_code', 'auto'), created_by=request.user,
                number=number,
            ) for row, number in zip(serializer.validated_data, numbers)]
        return created(OrderSerializer(orders, many=True).data, f'{len(orders)} orders imported')

    def partial_update(self, request, *args, **kwargs):
        order = self.get_object()
        serializer = OrderPatchSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        for field, value in d.items():
            setattr(order, field, value)
        order.save()
        return ok(OrderSerializer(order).data, 'Order updated')

    def get_object(self):
        try:
            return Order.objects.select_related('linked_sale').prefetch_related(
                'items', Prefetch('history', queryset=OrderStatusHistory.objects.select_related('by').order_by('at')),
            ).get(number=self.kwargs['pk'])
        except Order.DoesNotExist:
            raise NotFound('Order not found')

    @action(detail=True, methods=['post'])
    def status(self, request, pk=None):
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        order = services.transition_status(pk, d['status'], note=d.get('note', ''), by=request.user)
        return ok(OrderSerializer(order).data, f"Order marked {dict(STATUSES).get(d['status'], d['status'])}")

    @action(detail=True, methods=['post'])
    def fulfill(self, request, pk=None):
        order = services.fulfill_order(pk, created_by=request.user)
        already = order._was_already_fulfilled
        message = (f'Already fulfilled — sale {order.linked_sale.number} recorded earlier'
                   if already else 'Order fulfilled — sale recorded')
        return ok(OrderSerializer(order).data, message)

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        order = self.get_object()
        return ok(OrderStatusHistorySerializer(order.history.all(), many=True).data, 'Status history')


@extend_schema(tags=['Delivery'], summary='Waiting-for-stock radar', parameters=PAGINATION_PARAMETERS)
class WaitingRadarView(APIView):
    """Which customers are queued for which out-of-stock / low-stock design."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(status='waiting-stock').prefetch_related('items__design').order_by('created_at')
        rows = []
        for o in orders:
            rows.append({
                'order': o.number,
                'customer': o.customer_name,
                'phone': o.phone,
                'items': [{'design_code': i.design_code, 'name': i.name, 'qty': i.qty,
                           'design_quantity': i.design.quantity} for i in o.items.all()],
                'since': o.created_at.isoformat(),
            })
        page_response = paginated_rows_response(request, rows, 'Waiting-for-stock orders', view=self)
        if page_response is not None:
            return page_response
        return ok(rows, 'Waiting-for-stock orders')
