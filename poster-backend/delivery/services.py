"""Order pipeline business logic."""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.models import DiscountRule, next_order_number
from .models import Order, OrderItem, OrderStatusHistory, TERMINAL_STATUSES


@transaction.atomic
def create_order(*, customer, items, method, payment_mode, payment_amount, payment_status,
                 expected_date=None, note='', promotion_code='auto', created_by=None):
    from inventory.models import Design
    from sales.services import POSTER_PROMOTIONS
    merged_items = {}
    for item in items:
        code = item['design_code']
        qty = int(item.get('qty', 0))
        if qty < 1:
            raise ValidationError({'items': f"Quantity for {code} must be at least 1."})
        merged_items[code] = merged_items.get(code, 0) + qty
    codes = list(merged_items)
    if not codes:
        raise ValidationError({'items': 'An order needs at least one design.'})
    designs = {d.code: d for d in Design.objects.filter(code__in=codes)}
    for code in codes:
        if code not in designs:
            raise ValidationError({'items': f"Unknown design {code}."})
        if designs[code].archived:
            raise ValidationError({'items': f"Design {code} is archived and cannot be ordered."})

    poster_count = sum(merged_items.values())
    paid_gross = sum((designs[code].price * qty for code, qty in merged_items.items()), start=Decimal('0'))
    discount = Decimal('0')
    free_qty = 0
    selected_code = promotion_code or ''
    if selected_code == 'auto':
        selected_rule = next((rule for rule in POSTER_PROMOTIONS if rule['quantity'] == poster_count), None)
        selected_code = selected_rule['code'] if selected_rule else ''
    if selected_code.startswith('rule-'):
        try:
            min_qty = int(selected_code.removeprefix('rule-'))
        except ValueError as exc:
            raise ValidationError({'promotion_code': 'Unknown discount rule.'}) from exc
        rule = DiscountRule.objects.filter(min_qty=min_qty, enabled=True).first()
        if rule is None or poster_count < rule.min_qty:
            raise ValidationError({'promotion_code': 'This discount rule is unavailable for the selected poster quantity.'})
        discount = min(paid_gross, rule.save_amount)
        selected_code = f'rule-{rule.min_qty}'
    elif selected_code:
        gift_rule = next((rule for rule in POSTER_PROMOTIONS if rule['code'] == selected_code), None)
        if gift_rule is None or gift_rule['quantity'] != poster_count:
            raise ValidationError({'promotion_code': 'This poster offer does not match the selected quantity.'})
        free_qty = gift_rule['free']
        lowest = min((designs[code] for code in merged_items), key=lambda design: (design.price, design.code))
        discount = lowest.price * free_qty
    else:
        selected_code = ''

    order = Order.objects.create(
        number=next_order_number(),
        customer_name=customer['name'].strip(),
        phone=customer['phone'].strip(),
        address=customer.get('address', '').strip(),
        area=customer.get('area', '').strip(),
        city=customer.get('city', 'Surat').strip() or 'Surat',
        pin=customer.get('pin', '').strip(),
        method=method,
        expected_date=expected_date,
        payment_mode=payment_mode,
        payment_amount=payment_amount,
        payment_status=payment_status,
        discount=discount,
        promotion_code=selected_code,
        free_qty=free_qty,
        note=note,
        created_by=created_by,
    )
    for code, qty in merged_items.items():
        d = designs[code]
        OrderItem.objects.create(order=order, design=d, design_code=d.code, name=d.name, qty=qty)
    OrderStatusHistory.objects.create(order=order, status=order.status, by=created_by, note='Order created')
    return order


@transaction.atomic
def transition_status(order, status, *, note='', by=None):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status in TERMINAL_STATUSES:
        raise ValidationError({'status': f'Order {order.number} is {order.status} and cannot be changed.'})
    if status == order.status:
        return order
    if status == 'delivered' and not order.linked_sale_id:
        order = fulfill_order(order, created_by=by)
    order.status = status
    now = timezone.now()
    if status == 'out-for-delivery':
        order.dispatched_at = now
    elif status == 'delivered':
        order.delivered_at = now
    order.save(update_fields=['status', 'dispatched_at', 'delivered_at', 'updated_at'])
    OrderStatusHistory.objects.create(order=order, status=status, by=by, note=note)
    return order


@transaction.atomic
def fulfill_order(order, *, created_by=None):
    """Create the real sale for this order (idempotent). Stock is reserved here, atomically."""
    from sales.services import create_sale
    order = Order.objects.select_for_update().prefetch_related('items__design').get(pk=order.pk)
    if order.status == 'cancelled':
        raise ValidationError({'status': 'A cancelled order cannot be fulfilled.'})
    if order.linked_sale_id:
        return order  # already fulfilled — no duplicate sale
    lines = [{'design_code': i.design_code, 'qty': i.qty} for i in order.items.all()]
    from sales.services import SaleValidationError
    try:
        if order.promotion_code.startswith('rule-'):
            sale = create_sale(lines=lines, payment=order.payment_mode, note=f'Home delivery · {order.number}',
                               discount=order.discount, promotion_code='', created_by=created_by)
            sale.promotion_code = order.promotion_code
            sale.save(update_fields=['promotion_code', 'updated_at'])
        else:
            sale = create_sale(lines=lines, payment=order.payment_mode, note=f'Home delivery · {order.number}',
                               promotion_code=order.promotion_code, created_by=created_by)
    except SaleValidationError as exc:
        raise ValidationError({exc.field or 'sale': exc.message}) from exc
    order.linked_sale = sale
    order.payment_status = 'paid' if order.payment_status == 'unpaid' else order.payment_status
    order.save(update_fields=['linked_sale', 'payment_status', 'updated_at'])
    OrderStatusHistory.objects.create(order=order, status=order.status, by=created_by,
                                      note=f'Fulfilled — sale {sale.number} recorded')
    return order
