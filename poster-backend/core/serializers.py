from decimal import Decimal
from rest_framework import serializers

from core.models import Category, DiscountRule, ShopProfile


class ShopProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShopProfile
        fields = ['business_name', 'owner_name', 'owner_role', 'phone', 'address',
                  'currency', 'default_price', 'default_payment', 'low_stock_threshold',
                  'break_even_target']


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'is_active', 'created_at']


class DiscountRuleSerializer(serializers.ModelSerializer):
    min_qty = serializers.IntegerField(min_value=1)
    rule_type = serializers.ChoiceField(choices=DiscountRule.RULE_TYPES, default='amount')
    save_amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0'), required=False, default=Decimal('0'))
    free_qty = serializers.IntegerField(min_value=0, required=False, default=0)

    class Meta:
        model = DiscountRule
        fields = ['id', 'min_qty', 'rule_type', 'save_amount', 'free_qty', 'enabled', 'created_at']

    def validate(self, attrs):
        rule_type = attrs.get('rule_type', getattr(self.instance, 'rule_type', 'amount'))
        min_qty = attrs.get('min_qty', getattr(self.instance, 'min_qty', None))
        save_amount = attrs.get('save_amount', getattr(self.instance, 'save_amount', Decimal('0')))
        free_qty = attrs.get('free_qty', getattr(self.instance, 'free_qty', 0))
        existing = DiscountRule.objects.filter(min_qty=min_qty, rule_type=rule_type)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if min_qty is not None and existing.exists():
            raise serializers.ValidationError({'min_qty': 'A rule of this type already exists for this quantity.'})
        if rule_type == 'amount' and save_amount <= 0:
            raise serializers.ValidationError({'save_amount': 'Enter a discount greater than zero.'})
        if rule_type == 'free' and free_qty < 1:
            raise serializers.ValidationError({'free_qty': 'At least one free poster is required.'})
        return attrs
