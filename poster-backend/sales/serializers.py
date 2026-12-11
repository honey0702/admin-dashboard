from decimal import Decimal

from rest_framework import serializers

from .models import Sale, SaleItem, PAYMENT_METHODS


class SaleItemSerializer(serializers.ModelSerializer):
    design_id = serializers.CharField(source='design_code', read_only=True)

    class Meta:
        model = SaleItem
        fields = ['id', 'design_id', 'design_code', 'name', 'category', 'qty',
                  'unit_price', 'unit_cost', 'line_total']


class SaleSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source='number', read_only=True)
    number = serializers.CharField(read_only=True)
    items = serializers.SerializerMethodField()
    lines = serializers.SerializerMethodField()  # frontend alias
    poster_count = serializers.SerializerMethodField()
    cogs = serializers.SerializerMethodField()
    gross_profit = serializers.SerializerMethodField()

    class Meta:
        model = Sale
        fields = ['id', 'number', 'date', 'gross', 'discount', 'promotion_code', 'free_qty', 'total', 'net',
                  'payment', 'status', 'cancel_reason', 'note',
                  'items', 'lines', 'poster_count', 'cogs', 'gross_profit',
                  'created_at', 'updated_at']

    net = serializers.DecimalField(source='total', max_digits=12, decimal_places=2, read_only=True)

    @staticmethod
    def _items(obj):
        # Cache one related-manager evaluation for both aliases and all summary
        # fields. On list endpoints this reads Django's prefetched cache.
        if not hasattr(obj, '_serialized_items'):
            obj._serialized_items = list(obj.items.all())
        return obj._serialized_items

    def get_items(self, obj):
        return SaleItemSerializer(self._items(obj), many=True, context=self.context).data

    def get_lines(self, obj):
        return SaleItemSerializer(self._items(obj), many=True, context=self.context).data

    def get_poster_count(self, obj):
        return sum(i.qty for i in self._items(obj))

    def get_cogs(self, obj):
        cogs = sum((Decimal(i.qty) * i.unit_cost for i in self._items(obj)), Decimal('0'))
        return str(cogs.quantize(Decimal('0.01')))

    def get_gross_profit(self, obj):
        cogs = sum((Decimal(i.qty) * i.unit_cost for i in self._items(obj)), Decimal('0'))
        return str((obj.total - cogs).quantize(Decimal('0.01')))


class SaleCreateLineSerializer(serializers.Serializer):
    design_code = serializers.CharField()
    qty = serializers.IntegerField(min_value=1)


class SaleCreateSerializer(serializers.Serializer):
    lines = SaleCreateLineSerializer(many=True)
    payment = serializers.ChoiceField(choices=[m for m, _ in PAYMENT_METHODS], default='UPI')
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')
    promotion_code = serializers.CharField(
        max_length=24, required=False, allow_null=True, allow_blank=True, default='auto',
    )
    date = serializers.DateTimeField(required=False)


class CancelSaleSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')
