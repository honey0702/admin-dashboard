from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from core.models import Category, DocumentCounter, StockMovement
from .models import Design, PrintBatch
from . import services


class PrintBatchSerializer(serializers.ModelSerializer):
    design = serializers.CharField(source='design.code', read_only=True)
    unit_cost = serializers.DecimalField(max_digits=12, decimal_places=4, read_only=True)
    total_cost = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = PrintBatch
        fields = ['id', 'code', 'design', 'date', 'copies', 'print_cost', 'sleeve_cost',
                  'unit_cost', 'total_cost', 'note', 'created_at']
        read_only_fields = ['id', 'code', 'unit_cost', 'total_cost', 'created_at']


class BatchCreateSerializer(serializers.Serializer):
    date = serializers.DateField(required=False)
    copies = serializers.IntegerField(min_value=1)
    print_cost = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    sleeve_cost = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    note = serializers.CharField(max_length=120, required=False, allow_blank=True, default='')


class BatchImportRowSerializer(BatchCreateSerializer):
    design_id = serializers.CharField(max_length=12)


class DamageImportRowSerializer(serializers.Serializer):
    design_id = serializers.CharField(max_length=12)
    quantity = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')


class DesignWriteListSerializer(serializers.ListSerializer):
    def create(self, validated_data):
        rows = [dict(row) for row in validated_data]
        codes = DocumentCounter.reserve_design_codes([row.get('code') for row in rows])
        if len({code.casefold() for code in codes}) != len(codes):
            raise serializers.ValidationError({'code': 'This code is already in use.'})

        existing_categories = {}
        for category in Category.objects.all().order_by('name'):
            existing_categories.setdefault(category.name.casefold(), category)
        category_names = []
        category_keys = []
        for row in rows:
            clean = ' '.join(row.pop('category').split()).strip()
            key = clean.casefold()
            category_keys.append(key)
            if key not in existing_categories and key not in {name.casefold() for name in category_names}:
                category_names.append(clean)
        if category_names:
            Category.objects.bulk_create([Category(name=name) for name in category_names])
            for category in Category.objects.filter(name__in=category_names).order_by('name'):
                existing_categories.setdefault(category.name.casefold(), category)

        pending_rows = []
        for row, code, category_key in zip(rows, codes, category_keys):
            design_data = dict(row)
            design_data.pop('code', None)
            copies = design_data.pop('initial_copies', 0) or 0
            print_cost = design_data.pop('print_cost', None)
            sleeve_cost = design_data.pop('sleeve_cost', None)
            pending_rows.append((Design(category=existing_categories[category_key],
                                        code=code, quantity=0, **design_data),
                                 copies, print_cost, sleeve_cost))
        Design.objects.bulk_create([row[0] for row in pending_rows])
        design_map = Design.objects.select_related('category').in_bulk(codes, field_name='code')
        design_rows = [(design_map[code], copies, print_cost, sleeve_cost)
                       for code, (_, copies, print_cost, sleeve_cost) in zip(codes, pending_rows)]

        opening_batches = []
        movements = []
        now = timezone.now()
        for design, copies, print_cost, sleeve_cost in design_rows:
            if copies <= 0:
                continue
            unit_print_cost = print_cost if print_cost is not None else max(design.price * Decimal('0.18'), Decimal('1'))
            unit_sleeve_cost = sleeve_cost if sleeve_cost is not None else Decimal('2.50')
            design.quantity = copies
            design.avg_cost = unit_print_cost + unit_sleeve_cost
            batch = PrintBatch(
                code=f'{design.code}-B1', design=design, date=now.date(), copies=copies,
                print_cost=unit_print_cost, sleeve_cost=unit_sleeve_cost, note='Opening batch',
            )
            opening_batches.append(batch)
            movements.append(StockMovement(
                design=design, delta=copies, reason='restock', reference=batch.code, note=batch.note,
            ))
        if opening_batches:
            PrintBatch.objects.bulk_create(opening_batches)
            StockMovement.objects.bulk_create(movements)
            for design, copies, _, _ in design_rows:
                if copies > 0:
                    design.updated_at = now
            Design.objects.bulk_update([row[0] for row in design_rows if row[1] > 0],
                                       ['quantity', 'avg_cost', 'updated_at'])

        loaded = (Design.objects.filter(code__in=codes).select_related('category')
                  .prefetch_related('batches'))
        by_code = {design.code: design for design in loaded}
        return [by_code[code] for code in codes]


class DesignSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source='code', read_only=True)
    code = serializers.CharField(read_only=True)
    category = serializers.CharField(source='category.name', read_only=True)
    batches = PrintBatchSerializer(many=True, read_only=True)
    stock_value = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)
    is_out_of_stock = serializers.BooleanField(read_only=True)
    image_url = serializers.SerializerMethodField()
    unit_cost = serializers.DecimalField(source='avg_cost', max_digits=12, decimal_places=4, read_only=True)

    class Meta:
        model = Design
        fields = ['id', 'code', 'name', 'category', 'description', 'price', 'quantity',
                  'min_stock', 'avg_cost', 'unit_cost', 'stock_value', 'damaged_quantity',
                  'notes', 'rights', 'archived', 'batches', 'image_url',
                  'is_low_stock', 'is_out_of_stock', 'created_at', 'updated_at']
        read_only_fields = ['code', 'avg_cost', 'damaged_quantity', 'created_at', 'updated_at']

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get('request')
            url = obj.image.url
            return request.build_absolute_uri(url) if request else url
        return None


class DesignWriteSerializer(serializers.ModelSerializer):
    """Create/update a design. Accepts category name; price/qty validated."""
    category = serializers.CharField(write_only=True)
    code = serializers.CharField(max_length=12, required=False, write_only=True)
    initial_copies = serializers.IntegerField(min_value=0, required=False, default=0, write_only=True)
    print_cost = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, required=False, write_only=True)
    sleeve_cost = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, required=False, write_only=True)

    class Meta:
        model = Design
        fields = ['code', 'name', 'category', 'description', 'price', 'min_stock', 'notes', 'rights',
                  'image', 'initial_copies', 'print_cost', 'sleeve_cost']
        list_serializer_class = DesignWriteListSerializer

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError('Price cannot be negative.')
        return value

    def validate_name(self, value):
        value = ' '.join(value.split()).strip()
        if not value:
            raise serializers.ValidationError('Name is required.')
        if self.context.get('bulk_import'):
            return value
        matches = Design.objects.filter(name__iexact=value)
        if self.instance:
            matches = matches.exclude(pk=self.instance.pk)
        if matches.exists():
            raise serializers.ValidationError('A design with this name already exists.')
        return value

    def validate_code(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Design ID cannot be blank.')
        if self.context.get('bulk_import'):
            return value
        if Design.objects.filter(code__iexact=value).exclude(pk=getattr(self.instance, 'pk', None)).exists():
            raise serializers.ValidationError('This code is already in use.')
        return value

    def validate_category(self, value):
        clean = ' '.join(value.split()).strip()
        if not clean:
            raise serializers.ValidationError('Category is required.')
        return clean

    def _category(self, name):
        clean = ' '.join(name.split()).strip()
        if not clean:
            raise serializers.ValidationError({'category': 'Category is required.'})
        cat = Category.objects.filter(name__iexact=clean).first()
        if cat is None:
            cat = Category.objects.create(name=clean)
        return cat

    @transaction.atomic
    def create(self, validated_data):
        copies = validated_data.pop('initial_copies', 0) or 0
        print_cost = validated_data.pop('print_cost', None)
        sleeve_cost = validated_data.pop('sleeve_cost', None)
        category = self._category(validated_data.pop('category'))
        requested_code = validated_data.pop('code', None)
        if requested_code and Design.objects.filter(code__iexact=requested_code).exists():
            raise serializers.ValidationError({'code': 'This code is already in use.'})
        next_code = requested_code or f'D{DocumentCounter.next_design_number():03d}'
        design = Design(category=category, code=next_code, quantity=0, **validated_data)
        design.save()
        if copies > 0:
            batch = PrintBatch.objects.create(
                code=f'{design.code}-B1', design=design, date=timezone.now().date(), copies=copies,
                print_cost=print_cost if print_cost is not None else max(design.price * Decimal('0.18'), Decimal('1')),
                sleeve_cost=sleeve_cost if sleeve_cost is not None else Decimal('2.50'),
                note='Opening batch',
            )
            services.apply_batch(batch, design=design)
        return design

    def update(self, instance, validated_data):
        if 'category' in validated_data:
            validated_data['category'] = self._category(validated_data['category'])
        return super().update(instance, validated_data)


class DamageSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')


class StockMovementSerializer(serializers.ModelSerializer):
    design = serializers.CharField(source='design.code', read_only=True)

    class Meta:
        model = StockMovement
        fields = ['id', 'design', 'delta', 'reason', 'reference', 'note', 'created_at', 'created_by']
