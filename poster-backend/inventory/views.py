from decimal import Decimal

from django.db.models import Count, F, Q, Sum
from django.utils import timezone
from django.views.decorators.http import require_http_methods
from django.http import HttpResponse
from django.db import transaction
from drf_spectacular.utils import extend_schema, extend_schema_view, OpenApiParameter
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet, ReadOnlyModelViewSet
from rest_framework.views import APIView
from rest_framework.decorators import api_view

from core.models import ShopProfile, StockMovement
from core.responses import ok, created
from core.pagination import PAGINATION_PARAMETERS, paginated_list_response
from .models import Design, PrintBatch
from . import services
from .serializers import (
    BatchCreateSerializer, DamageSerializer, DesignSerializer, DesignWriteSerializer,
    PrintBatchSerializer, StockMovementSerializer, BatchImportRowSerializer, DamageImportRowSerializer,
)

# Design create/update accept an `image` file, so document them as multipart
# (JSON still works for clients that send no file).
_DESIGN_UPLOAD_REQUEST = {
    'multipart/form-data': DesignWriteSerializer,
    'application/json': DesignWriteSerializer,
}


@extend_schema(tags=['Inventory'])
@extend_schema_view(
    list=extend_schema(parameters=PAGINATION_PARAMETERS),
    create=extend_schema(request=_DESIGN_UPLOAD_REQUEST, responses=DesignSerializer),
    partial_update=extend_schema(request=_DESIGN_UPLOAD_REQUEST, responses=DesignSerializer),
    movements=extend_schema(parameters=PAGINATION_PARAMETERS),
)
class DesignViewSet(ModelViewSet):
    """Designs (products). Search by code/name/category; filter by category/stock/archived."""
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = None  # catalogue is small (<100); return plain list in data envelope

    def get_queryset(self):
        qs = Design.objects.select_related('category').prefetch_related('batches')
        params = self.request.query_params
        search = params.get('search') or params.get('q')
        if search:
            qs = qs.filter(Q(code__icontains=search) | Q(name__icontains=search) | Q(category__name__icontains=search))
        category = params.get('category')
        if category and category.lower() != 'all':
            qs = qs.filter(category__name__iexact=category)
        if params.get('archived') is not None:
            qs = qs.filter(archived=params.get('archived', '').lower() in ('1', 'true', 'yes'))
        elif not params.get('include_archived'):
            qs = qs.exclude(archived=True)
        if params.get('out_of_stock', '').lower() in ('1', 'true', 'yes'):
            qs = qs.filter(quantity=0)
        if params.get('low_stock', '').lower() in ('1', 'true', 'yes'):
            qs = qs.filter(quantity__gt=0, quantity__lte=F('min_stock'))
        ordering = params.get('ordering')
        if ordering and ordering.lstrip('-') in ('code', 'name', 'price', 'quantity', 'created_at'):
            qs = qs.order_by(ordering)
        return qs

    def get_object(self):
        from rest_framework.exceptions import NotFound
        try:
            return Design.objects.select_related('category').prefetch_related('batches').get(code=self.kwargs['pk'])
        except Design.DoesNotExist:
            raise NotFound('Design not found')

    def get_serializer_class(self):
        return DesignWriteSerializer if self.action in ('create', 'partial_update', 'update') else DesignSerializer

    def list(self, request, *args, **kwargs):
        designs = self.get_queryset()
        page_response = paginated_list_response(
            request, designs, DesignSerializer, 'Designs',
            context={'request': request}, view=self,
        )
        if page_response is not None:
            return page_response
        return ok(DesignSerializer(designs, many=True, context={'request': request}).data, 'Designs')

    def retrieve(self, request, *args, **kwargs):
        return ok(DesignSerializer(self.get_object(), context={'request': request}).data, 'Design')

    def create(self, request, *args, **kwargs):
        serializer = DesignWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        design = serializer.save()
        return created(DesignSerializer(design, context={'request': request}).data, 'Design created')

    @action(detail=False, methods=['post'], url_path='import-csv')
    def import_csv(self, request):
        rows = request.data.get('rows') if isinstance(request.data, dict) else None
        if not isinstance(rows, list) or not rows or len(rows) > 500:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'rows': 'Provide between 1 and 500 design rows.'})
        codes = [str(row.get('code', '')).strip().casefold() for row in rows if isinstance(row, dict) and row.get('code')]
        existing_codes = {code.casefold() for code in Design.objects.values_list('code', flat=True)}
        if len(codes) != len(set(codes)) or any(code in existing_codes for code in codes):
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'code': 'The CSV contains a duplicate Design ID, or an ID that already exists.'})
        names = [
            ' '.join(str(row.get('name', '')).split()).casefold()
            for row in rows if isinstance(row, dict) and row.get('name')
        ]
        existing_names = {
            ' '.join(name.split()).casefold()
            for name in Design.objects.values_list('name', flat=True)
        }
        if len(names) != len(set(names)) or any(name in existing_names for name in names):
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'name': 'The CSV contains a duplicate design name, or a name that already exists.'})
        with transaction.atomic():
            serializer = DesignWriteSerializer(data=rows, many=True, context={'bulk_import': True})
            serializer.is_valid(raise_exception=True)
            designs = serializer.save()
        return created(DesignSerializer(designs, many=True, context={'request': request}).data,
                       f'{len(designs)} designs imported')

    @action(detail=False, methods=['post'], url_path='import-batches')
    def import_batches(self, request):
        rows = request.data.get('rows') if isinstance(request.data, dict) else None
        if not isinstance(rows, list) or not rows or len(rows) > 500:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'rows': 'Provide between 1 and 500 stock batch rows.'})
        serializer = BatchImportRowSerializer(data=rows, many=True)
        serializer.is_valid(raise_exception=True)
        codes = {row['design_id'] for row in serializer.validated_data}
        with transaction.atomic():
            designs = {design.code: design for design in
                       Design.objects.select_for_update().filter(code__in=codes).order_by('pk')}
            missing = codes - designs.keys()
            if missing:
                from rest_framework.exceptions import ValidationError
                raise ValidationError({'design_id': f'Unknown design IDs: {", ".join(sorted(missing))}.'})
            existing_counts = dict(
                PrintBatch.objects.filter(design_id__in=[d.pk for d in designs.values()])
                .values('design_id').annotate(total=Count('id'))
                .values_list('design_id', 'total')
            )
            batch_counts = {design.pk: existing_counts.get(design.pk, 0) for design in designs.values()}
            batch_rows = []
            batches = []
            movement_rows = []
            changed_designs = {}
            for row in serializer.validated_data:
                design = designs[row['design_id']]
                batch_counts[design.pk] += 1
                batch = PrintBatch(
                    code=f'{design.code}-B{batch_counts[design.pk]}', design=design,
                    date=row.get('date') or timezone.now().date(), copies=row['copies'],
                    print_cost=row['print_cost'], sleeve_cost=row['sleeve_cost'], note=row.get('note', ''),
                )
                before_value = Decimal(design.quantity) * design.avg_cost
                added_value = Decimal(batch.copies) * (batch.print_cost + batch.sleeve_cost)
                new_quantity = design.quantity + batch.copies
                design.avg_cost = ((before_value + added_value) / Decimal(new_quantity)).quantize(Decimal('0.0001'))
                design.quantity = new_quantity
                changed_designs[design.pk] = design
                batch_rows.append(batch)
                movement_rows.append(StockMovement(
                    design=design, delta=batch.copies, reason='restock', reference=batch.code,
                    note=batch.note or 'Print batch added',
                ))
                batches.append(batch)
            PrintBatch.objects.bulk_create(batch_rows)
            StockMovement.objects.bulk_create(movement_rows)
            now = timezone.now()
            for design in changed_designs.values():
                design.updated_at = now
            Design.objects.bulk_update(list(changed_designs.values()), ['quantity', 'avg_cost', 'updated_at'])
        return created(PrintBatchSerializer(batches, many=True).data, f'{len(batches)} stock batches imported')

    @action(detail=False, methods=['post'], url_path='import-damage')
    def import_damage(self, request):
        rows = request.data.get('rows') if isinstance(request.data, dict) else None
        if not isinstance(rows, list) or not rows or len(rows) > 500:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'rows': 'Provide between 1 and 500 damage rows.'})
        serializer = DamageImportRowSerializer(data=rows, many=True)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        codes = {row['design_id'] for row in validated}
        totals = {}
        for row in validated:
            totals[row['design_id']] = totals.get(row['design_id'], 0) + row['quantity']
        with transaction.atomic():
            designs = {design.code: design for design in
                       Design.objects.select_for_update().filter(code__in=codes).order_by('pk')}
            missing = codes - designs.keys()
            if missing:
                from rest_framework.exceptions import ValidationError
                raise ValidationError({'design_id': f'Unknown design IDs: {", ".join(sorted(missing))}.'})
            for code, quantity in totals.items():
                if quantity > designs[code].quantity:
                    from rest_framework.exceptions import ValidationError
                    raise ValidationError({'quantity': f'{code} has {designs[code].quantity} copies in stock; CSV requests {quantity}.'})
            movements = []
            now = timezone.now()
            for code, quantity in totals.items():
                design = designs[code]
                design.quantity -= quantity
                design.damaged_quantity += quantity
                design.updated_at = now
            for row in validated:
                movements.append(StockMovement(
                    design=designs[row['design_id']], delta=-row['quantity'], reason='damage',
                    reference='damage', note=row.get('note', ''), created_by=request.user,
                ))
            Design.objects.bulk_update(designs.values(), ['quantity', 'damaged_quantity', 'updated_at'])
            StockMovement.objects.bulk_create(movements)
        result = Design.objects.filter(code__in=sorted(codes)).select_related('category').prefetch_related('batches')
        return created(DesignSerializer(result, many=True, context={'request': request}).data,
                       f'{len(validated)} damage entries imported')

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        # QueryDict.copy() deep-copies uploaded files and can fail on multipart; .dict() keeps the file object
        data = request.data.dict() if hasattr(request.data, 'dict') else dict(request.data)
        # never allow direct stock edits here — use batches / damage / adjustment
        for forbidden in ('quantity', 'avg_cost', 'damaged_quantity', 'code'):
            data.pop(forbidden, None)
        serializer = DesignWriteSerializer(instance, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        design = serializer.save()
        return ok(DesignSerializer(design, context={'request': request}).data, 'Design updated')

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.archived = True  # delete = archive; history must survive
        instance.save(update_fields=['archived', 'updated_at'])
        return ok({'id': instance.code}, 'Design archived')

    @action(detail=True, methods=['post'])
    def archive(self, request, pk=None):
        design = self.get_object()
        design.archived = not design.archived  # toggle: archive ↔ restore
        design.save(update_fields=['archived', 'updated_at'])
        return ok(DesignSerializer(design, context={'request': request}).data,
                  'Design archived' if design.archived else 'Design restored')

    @action(detail=True, methods=['post'])
    def batches(self, request, pk=None):
        serializer = BatchCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        from rest_framework.exceptions import NotFound
        with transaction.atomic():
            try:
                design = (Design.objects.select_for_update().select_related('category')
                          .get(code=pk))
            except Design.DoesNotExist:
                raise NotFound('Design not found')
            count = design.batches.count() + 1
            batch = PrintBatch.objects.create(
                code=f'{design.code}-B{count}', design=design,
                date=d.get('date') or timezone.now().date(), copies=d['copies'],
                print_cost=d['print_cost'], sleeve_cost=d['sleeve_cost'], note=d.get('note', ''),
            )
            services.apply_batch(batch, design=design)
        design = Design.objects.select_related('category').prefetch_related('batches').get(pk=design.pk)
        return created({'batch': PrintBatchSerializer(batch).data,
                        'design': DesignSerializer(design, context={'request': request}).data},
                       'Batch recorded')

    @action(detail=True, methods=['post'])
    def damage(self, request, pk=None):
        serializer = DamageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        qty = serializer.validated_data['quantity']
        note = serializer.validated_data.get('note', '')
        from rest_framework.exceptions import NotFound
        with transaction.atomic():
            try:
                design = Design.objects.select_for_update().select_related('category').get(code=pk)
            except Design.DoesNotExist:
                raise NotFound('Design not found')
            if qty > design.quantity:
                from rest_framework.exceptions import ValidationError
                raise ValidationError({'quantity': f'Only {design.quantity} copies on hand.'})
            services.adjust_stock(
                design.id, -qty, 'damage', reference='damage', note=note, user=request.user,
                design=design, damaged_delta=qty,
            )
        return ok(DesignSerializer(design, context={'request': request}).data, 'Damage logged')

    @action(detail=True, methods=['get'])
    def movements(self, request, pk=None):
        design = self.get_object()
        rows = StockMovement.objects.filter(design=design).order_by('-created_at')
        page_response = paginated_list_response(request, rows, StockMovementSerializer, 'Stock movements', view=self)
        if page_response is not None:
            return page_response
        rows = rows[:100]
        return ok(StockMovementSerializer(rows, many=True).data, 'Stock movements')

    @action(detail=False, methods=['get'])
    def stats(self, request):
        qs = Design.objects.filter(archived=False)
        totals = qs.aggregate(
            designs=Count('id'), total_copies=Sum('quantity'),
            stock_value=Sum(F('quantity') * F('avg_cost')),
            low=Count('id', filter=Q(quantity__gt=0, quantity__lte=F('min_stock'))),
            out=Count('id', filter=Q(quantity=0)),
        )
        return ok({
            'designs': totals['designs'] or 0,
            'total_copies': totals['total_copies'] or 0,
            'stock_value': str((totals['stock_value'] or Decimal('0')).quantize(Decimal('0.01'))),
            'low_stock': totals['low'] or 0,
            'out_of_stock': totals['out'] or 0,
        }, 'Inventory statistics')


@extend_schema(tags=['Inventory'], summary='Low-stock designs', parameters=PAGINATION_PARAMETERS)
class LowStockView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (Design.objects.select_related('category').prefetch_related('batches')
              .filter(archived=False, quantity__gt=0, quantity__lte=F('min_stock')).order_by('quantity'))
        page_response = paginated_list_response(request, qs, DesignSerializer, 'Low stock',
                                                context={'request': request}, view=self)
        if page_response is not None:
            return page_response
        return ok(DesignSerializer(qs, many=True, context={'request': request}).data, 'Low stock')


@extend_schema(tags=['Inventory'], summary='Out-of-stock designs', parameters=PAGINATION_PARAMETERS)
class OutOfStockView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (Design.objects.select_related('category').prefetch_related('batches')
              .filter(archived=False, quantity=0).order_by('code'))
        page_response = paginated_list_response(request, qs, DesignSerializer, 'Out of stock',
                                                context={'request': request}, view=self)
        if page_response is not None:
            return page_response
        return ok(DesignSerializer(qs, many=True, context={'request': request}).data, 'Out of stock')
