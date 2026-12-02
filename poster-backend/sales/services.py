"""Sale pipeline: prices/COGS from the database, never from the client."""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from core.models import DiscountRule, StockMovement, next_sale_number
from inventory.models import Design
from sales.models import Sale

POSTER_PROMOTIONS = (
    {'code': 'buy-2-get-1', 'quantity': 3, 'buy': 2, 'free': 1},
    {'code': 'buy-4-get-2', 'quantity': 6, 'buy': 4, 'free': 2},
    {'code': 'buy-5-get-5', 'quantity': 10, 'buy': 5, 'free': 5},
)


def free_poster_count(paid_count: int) -> int:
    """Return the free quantity for an exact selected-cart quantity."""
    rule = next((rule for rule in POSTER_PROMOTIONS if rule['quantity'] == paid_count), None)
    return rule['free'] if rule else 0


class SaleValidationError(Exception):
    def __init__(self, message, field=None):
        super().__init__(message)
        self.message = message
        self.field = field


@transaction.atomic
def create_sale(*, lines, payment, note='', discount=None, promotion_code='auto', created_by=None, date=None):
    """
    lines: iterable of {'design_code': 'D001', 'qty': 2}
    Cart quantities count selected posters. Exact promotion freebies are added
    to sale items and inventory deductions; client requests cannot supply a
    discount amount.
    """
    if not lines:
        raise SaleValidationError('A sale needs at least one line.')

    codes = [l['design_code'] for l in lines]
    if len(codes) != len(set(codes)):
        raise SaleValidationError('Duplicate design in lines. Merge quantities instead.')

    designs = {d.code: d for d in Design.objects.select_for_update().filter(code__in=codes)}

    items, paid_gross, poster_count = [], Decimal('0'), 0
    for l in lines:
        code = l['design_code']
        design = designs.get(code)
        if design is None:
            raise SaleValidationError(f'Unknown design {code}.', 'design_code')
        if design.archived:
            raise SaleValidationError(f'Design {code} is archived and cannot be sold.', 'design_code')
        qty = int(l.get('qty', 0))
        if qty < 1:
            raise SaleValidationError(f'Quantity for {code} must be at least 1.', 'qty')
        if design.quantity < qty:
            raise SaleValidationError(
                f'Not enough stock of {code} ({design.name}): {design.quantity} left, asked for {qty}.',
                'stock')
        line_total = Decimal(qty) * design.price
        paid_gross += line_total
        poster_count += qty
        items.append({'design': design, 'paid_qty': qty})

    eligible_rule = next((rule for rule in POSTER_PROMOTIONS if rule['quantity'] == poster_count), None)
    selected_code = ''
    custom_discount = Decimal('0')
    if promotion_code == 'auto':
        selected_rule = eligible_rule
        selected_code = selected_rule['code'] if selected_rule else ''
    elif promotion_code is None or promotion_code == '':
        selected_rule = None
    elif str(promotion_code).startswith('rule-'):
        selected_rule = None
        try:
            min_qty = int(str(promotion_code).removeprefix('rule-'))
        except ValueError as exc:
            raise SaleValidationError('Unknown discount rule.', 'promotion_code') from exc
        configured_rule = DiscountRule.objects.filter(min_qty=min_qty, enabled=True).first()
        if configured_rule is None or poster_count < configured_rule.min_qty:
            raise SaleValidationError('This discount rule is unavailable for the selected poster quantity.', 'promotion_code')
        custom_discount = min(paid_gross, configured_rule.save_amount)
        selected_code = f'rule-{configured_rule.min_qty}'
    else:
        selected_rule = next((rule for rule in POSTER_PROMOTIONS if rule['code'] == promotion_code), None)
        if selected_rule is None:
            raise SaleValidationError('Unknown poster promotion.', 'promotion_code')
        if eligible_rule is None or selected_rule['code'] != eligible_rule['code']:
            raise SaleValidationError('This promotion does not match the selected poster quantity.', 'promotion_code')
        selected_code = selected_rule['code']
    free_qty = selected_rule['free'] if selected_rule else 0
    free_value = Decimal('0')
    free_by_code = {}
    if free_qty:
        lowest = min(items, key=lambda row: (row['design'].price, row['design'].code))
        design = lowest['design']
        if design.quantity < lowest['paid_qty'] + free_qty:
            raise SaleValidationError(
                f'Not enough stock of {design.code} ({design.name}) to fulfil the free poster offer.',
                'stock')
        free_by_code[design.code] = free_qty
        free_value = Decimal(free_qty) * design.price

    gross = paid_gross + free_value
    sale_discount = free_value + custom_discount
    if discount is not None:
        # Kept for trusted internal seed/legacy callers; the REST serializer
        # deliberately does not accept client-supplied discount amounts.
        extra_discount = Decimal(str(discount))
        if extra_discount < 0:
            raise SaleValidationError('Discount cannot be negative.', 'discount')
        sale_discount += extra_discount
    sale_discount = min(sale_discount, gross)
    total = gross - sale_discount

    sale = Sale.objects.create(
        number=next_sale_number(date),
        date=date or timezone.now(),
        gross=gross, discount=sale_discount, total=total,
        promotion_code=selected_code, free_qty=free_qty,
        payment=payment, note=note, created_by=created_by,
    )
    for item in items:
        design = item['design']
        qty = item['paid_qty'] + free_by_code.get(design.code, 0)
        line_total = Decimal(qty) * design.price
        from .models import SaleItem
        SaleItem.objects.create(
            sale=sale, design=design,
            design_code=design.code, name=design.name, category=design.category.name,
            qty=qty, unit_price=design.price, unit_cost=design.avg_cost, line_total=line_total,
        )
        design.quantity -= qty
        design.save(update_fields=['quantity', 'updated_at'])
        StockMovement.objects.create(
            design=design, delta=-qty, reason='sale', reference=sale.number,
            note='', created_by=created_by,
        )
    return sale


@transaction.atomic
def cancel_sale(sale, *, reason, created_by=None):
    from rest_framework.exceptions import ValidationError
    sale = Sale.objects.select_for_update().prefetch_related('items').get(pk=sale.pk)
    if sale.status == 'cancelled':
        raise ValidationError({'status': 'Sale is already cancelled.'})
    for item in sale.items.all():
        design = Design.objects.select_for_update().get(pk=item.design_id)
        design.quantity += item.qty
        design.save(update_fields=['quantity', 'updated_at'])
        StockMovement.objects.create(
            design=design, delta=item.qty, reason='sale-cancelled',
            reference=sale.number, note=reason, created_by=created_by,
        )
    sale.status = 'cancelled'
    sale.cancel_reason = reason
    sale.save(update_fields=['status', 'cancel_reason', 'updated_at'])
    return sale
