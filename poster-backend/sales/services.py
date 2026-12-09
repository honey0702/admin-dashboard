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


def allocate_free_posters(items, requested_qty):
    """Allocate gifts to the cheapest selected designs that have extra stock."""
    remaining_qty = max(0, int(requested_qty))
    free_by_code = {}
    free_value = Decimal('0')
    candidates = sorted(items, key=lambda row: (row['design'].price, row['design'].code))
    for item in candidates:
        if not remaining_qty:
            break
        design = item['design']
        available_qty = max(0, design.quantity - item['paid_qty'])
        free_qty = min(remaining_qty, available_qty)
        if free_qty:
            free_by_code[design.code] = free_qty
            free_value += Decimal(free_qty) * design.price
            remaining_qty -= free_qty
    return free_by_code, free_value, remaining_qty == 0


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
def create_sale(*, lines, payment, note='', discount=None, discount_override=None, free_qty_override=None,
                promotion_code='auto', created_by=None, date=None):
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

    designs = {d.code: d for d in
               Design.objects.select_for_update().select_related('category').filter(code__in=codes).order_by('pk')}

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
    custom_free_qty = 0
    if promotion_code == 'auto':
        selected_rule = eligible_rule
        selected_code = selected_rule['code'] if selected_rule else ''
    elif promotion_code is None or promotion_code == '':
        selected_rule = None
    elif str(promotion_code).startswith('rule-'):
        selected_rule = None
        try:
            rule_parts = str(promotion_code).removeprefix('rule-').split('-')
            if len(rule_parts) not in (1, 2):
                raise ValueError
            min_qty = int(rule_parts[0])
        except ValueError as exc:
            raise SaleValidationError('Unknown discount rule.', 'promotion_code') from exc
        rules = DiscountRule.objects.filter(min_qty=min_qty, enabled=True)
        if len(rule_parts) == 2:
            rules = rules.filter(rule_type=rule_parts[1])
        configured_rule = rules.first()
        required_qty = (configured_rule.min_qty + configured_rule.free_qty
                        if configured_rule and configured_rule.rule_type == 'free'
                        else configured_rule.min_qty if configured_rule else 0)
        if configured_rule is None or poster_count < required_qty:
            raise SaleValidationError('This discount rule is unavailable for the selected poster quantity.', 'promotion_code')
        if configured_rule.rule_type == 'free':
            custom_free_qty = configured_rule.free_qty
        else:
            custom_discount = min(paid_gross, configured_rule.save_amount)
        selected_code = f'rule-{configured_rule.min_qty}-{configured_rule.rule_type}'
    else:
        selected_rule = next((rule for rule in POSTER_PROMOTIONS if rule['code'] == promotion_code), None)
        if selected_rule is None:
            raise SaleValidationError('Unknown poster promotion.', 'promotion_code')
        if eligible_rule is None or selected_rule['code'] != eligible_rule['code']:
            raise SaleValidationError('This promotion does not match the selected poster quantity.', 'promotion_code')
        selected_code = selected_rule['code']
    free_qty = selected_rule['free'] if selected_rule else custom_free_qty
    if free_qty_override is not None:
        free_qty = int(free_qty_override)
        if free_qty < 0:
            raise SaleValidationError('Free poster quantity cannot be negative.', 'promotion_code')
    free_value = Decimal('0')
    free_by_code = {}
    if free_qty:
        free_by_code, free_value, available = allocate_free_posters(items, free_qty)
        if not available:
            raise SaleValidationError(
                'Not enough stock among the selected designs to fulfil the free poster offer.',
                'stock')

    gross = paid_gross + free_value
    sale_discount = free_value + custom_discount
    if discount is not None:
        # Kept for trusted internal seed/legacy callers; the REST serializer
        # deliberately does not accept client-supplied discount amounts.
        extra_discount = Decimal(str(discount))
        if extra_discount < 0:
            raise SaleValidationError('Discount cannot be negative.', 'discount')
        sale_discount += extra_discount
    if discount_override is not None:
        sale_discount = Decimal(str(discount_override))
        if sale_discount < 0:
            raise SaleValidationError('Discount cannot be negative.', 'discount')
    sale_discount = min(sale_discount, gross)
    total = gross - sale_discount

    sale = Sale.objects.create(
        number=next_sale_number(date),
        date=date or timezone.now(),
        gross=gross, discount=sale_discount, total=total,
        promotion_code=selected_code, free_qty=free_qty,
        payment=payment, note=note, created_by=created_by,
    )
    from .models import SaleItem
    sale_items = []
    movements = []
    changed_designs = []
    now = timezone.now()
    for item in items:
        design = item['design']
        qty = item['paid_qty'] + free_by_code.get(design.code, 0)
        line_total = Decimal(qty) * design.price
        sale_items.append(SaleItem(
            sale=sale, design=design,
            design_code=design.code, name=design.name, category=design.category.name,
            qty=qty, unit_price=design.price, unit_cost=design.avg_cost, line_total=line_total,
        ))
        design.quantity -= qty
        design.updated_at = now
        changed_designs.append(design)
        movements.append(StockMovement(
            design=design, delta=-qty, reason='sale', reference=sale.number,
            note='', created_by=created_by,
        ))
    SaleItem.objects.bulk_create(sale_items)
    Design.objects.bulk_update(changed_designs, ['quantity', 'updated_at'])
    StockMovement.objects.bulk_create(movements)
    # The create response includes both `items` and its legacy `lines` alias.
    # Fetch the children once and let the serializer reuse the same objects.
    sale._serialized_items = list(SaleItem.objects.filter(sale_id=sale.pk).order_by('id'))
    return sale


@transaction.atomic
def cancel_sale(sale, *, reason, created_by=None):
    from rest_framework.exceptions import ValidationError
    sale = Sale.objects.select_for_update().prefetch_related('items').get(pk=sale.pk)
    if sale.status == 'cancelled':
        raise ValidationError({'status': 'Sale is already cancelled.'})
    items = list(sale.items.all())
    designs = {design.pk: design for design in
               Design.objects.select_for_update().filter(pk__in={item.design_id for item in items}).order_by('pk')}
    changed_designs = []
    movements = []
    now = timezone.now()
    for item in items:
        design = designs[item.design_id]
        design.quantity += item.qty
        design.updated_at = now
        changed_designs.append(design)
        movements.append(StockMovement(
            design=design, delta=item.qty, reason='sale-cancelled',
            reference=sale.number, note=reason, created_by=created_by,
        ))
    Design.objects.bulk_update(changed_designs, ['quantity', 'updated_at'])
    StockMovement.objects.bulk_create(movements)
    sale.status = 'cancelled'
    sale.cancel_reason = reason
    sale.save(update_fields=['status', 'cancel_reason', 'updated_at'])
    return sale
