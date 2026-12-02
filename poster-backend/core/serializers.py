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
    save_amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0.01'))

    class Meta:
        model = DiscountRule
        fields = ['id', 'min_qty', 'save_amount', 'enabled', 'created_at']
