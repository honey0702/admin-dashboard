from decimal import Decimal

from django.db.models import Avg, Count, Q, Sum
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet
from rest_framework.views import APIView

from core.responses import ok, created
from core.pagination import PAGINATION_PARAMETERS, paginated_list_response
from .models import Sale, SaleItem
from . import services, filters
from .serializers import (
    CancelSaleSerializer, SaleCreateSerializer, SaleSerializer,
)


@extend_schema(tags=['Sales'])
@extend_schema_view(
    list=extend_schema(parameters=PAGINATION_PARAMETERS + [
        OpenApiParameter('limit', OpenApiTypes.INT, description='Return only the first N sales (ignored when paginating).'),
    ]),
)
class SaleViewSet(ModelViewSet):
    """List/create/retrieve sales. Creating validates stock and deducts it atomically."""
    serializer_class = SaleSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None
    http_method_names = ['get', 'post', 'head']

    def get_queryset(self):
        qs = Sale.objects.prefetch_related('items')
        params = self.request.query_params
        qs = filters.apply_sales_filters(qs, params)
        return qs

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        page_response = paginated_list_response(
            request, qs, SaleSerializer, 'Sales', context={'request': request}, view=self,
        )
        if page_response is not None:
            return page_response
        limit = int(request.query_params.get('limit', 0) or 0)
        if limit > 0:
            qs = qs[:limit]
        return ok(SaleSerializer(qs, many=True).data, 'Sales')

    def retrieve(self, request, *args, **kwargs):
        return ok(SaleSerializer(self.get_object()).data, 'Sale')

    def get_object(self):
        # lookups by sale number (S-2026-0001), matching the frontend route ids
        number = self.kwargs['pk']
        try:
            return Sale.objects.prefetch_related('items').get(number=number)
        except Sale.DoesNotExist:
            from rest_framework.exceptions import NotFound
            raise NotFound('Sale not found')

    def create(self, request, *args, **kwargs):
        serializer = SaleCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        try:
            sale = services.create_sale(
                lines=d['lines'], payment=d['payment'], note=d.get('note', ''),
                promotion_code=d.get('promotion_code', 'auto'), created_by=request.user, date=d.get('date'),
            )
        except services.SaleValidationError as exc:
            raise ValidationError({exc.field or 'sale': exc.message})
        return created(SaleSerializer(sale).data, 'Sale recorded')

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        sale = self.get_object()
        serializer = CancelSaleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        sale = services.cancel_sale(sale, reason=serializer.validated_data['reason'], created_by=request.user)
        return ok(SaleSerializer(sale).data, 'Sale cancelled — stock restored')

    @action(detail=False, methods=['get'])
    def stats(self, request):
        qs = filters.apply_sales_filters(Sale.objects.all(), request.query_params)
        agg = qs.aggregate(
            count=Count('id', filter=Q(status='completed')),
            revenue=Sum('total', filter=Q(status='completed')),
            discount=Sum('discount', filter=Q(status='completed')),
            gross=Sum('gross', filter=Q(status='completed')),
            avg_order=Avg('total', filter=Q(status='completed')),
            cancelled=Count('id', filter=Q(status='cancelled')),
        )
        posters = SaleItem.objects.filter(sale__in=qs.filter(status='completed')).aggregate(total=Sum('qty'))['total'] or 0
        return ok({
            'transactions': agg['count'] or 0,
            'revenue': str(agg['revenue'] or Decimal('0')),
            'gross': str(agg['gross'] or Decimal('0')),
            'discounts': str(agg['discount'] or Decimal('0')),
            'avg_order_value': str((agg['avg_order'] or Decimal('0')).quantize(Decimal('0.01')) if agg['avg_order'] else '0.00'),
            'posters_sold': posters,
            'cancelled': agg['cancelled'] or 0,
        }, 'Sales statistics')


@extend_schema(tags=['Sales'], summary='Sales net total (lightweight)')
class SalesSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = filters.apply_sales_filters(Sale.objects.all(), request.query_params).filter(status='completed')
        agg = qs.aggregate(t=Sum('total'), count=Count('id'))
        return ok({'revenue': str(agg['t'] or Decimal('0')), 'count': agg['count'] or 0}, 'Summary')
