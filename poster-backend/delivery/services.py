"""Order pipeline business logic."""
from decimal import Decimal

from django.db import transaction
from django.db.models import Prefetch
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from core.discounts import (
    DiscountRuleCodeError,
    discount_rule_matches_quantity,
    discount_rule_required_quantity,
    resolve_discount_rule,
)
from core.models import next_order_number
from .models import Order, OrderItem, OrderStatusHistory, TERMINAL_STATUSES


@transaction.atomic
def create_order(*, customer, items, method, payment_mode, payment_amount=None, payment_status,
                 expected_date=None, note='', promotion_code='auto', created_by=None, number=None):
    from inventory.models import Design
    from sales.services import POSTER_PROMOTIONS, allocate_free_posters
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
            rule = resolve_discount_rule(selected_code)
        except DiscountRuleCodeError as exc:
            raise ValidationError({'promotion_code': str(exc)}) from exc
        required_qty = discount_rule_required_quantity(rule)
        if not discount_rule_matches_quantity(rule, poster_count):
            message = (f'This free-poster offer applies to exactly {required_qty} selected posters.'
                       if rule.rule_type == 'free'
                       else f'This discount rule applies to exactly {required_qty} selected posters.')
            raise ValidationError({'promotion_code': message})
        if rule.rule_type == 'free':
            free_qty = rule.free_qty
            gift_items = [{'design': designs[code], 'paid_qty': qty} for code, qty in merged_items.items()]
            _, discount, available = allocate_free_posters(gift_items, free_qty)
            if not available:
                raise ValidationError({'promotion_code': 'Not enough stock among the selected designs for the free posters.'})
        else:
            discount = min(paid_gross, rule.save_amount)
        selected_code = f'rule-{rule.min_qty}-{rule.rule_type}'
    elif selected_code:
        gift_rule = next((rule for rule in POSTER_PROMOTIONS if rule['code'] == selected_code), None)
        if gift_rule is None or gift_rule['quantity'] != poster_count:
            raise ValidationError({'promotion_code': 'This poster offer does not match the selected quantity.'})
        free_qty = gift_rule['free']
        gift_items = [{'design': designs[code], 'paid_qty': qty} for code, qty in merged_items.items()]
        _, discount, available = allocate_free_posters(gift_items, free_qty)
        if not available:
            raise ValidationError({'promotion_code': 'Not enough stock among the selected designs for the free posters.'})
    else:
        selected_code = ''

    payable = max(Decimal('0'), paid_gross + (discount if free_qty else Decimal('0')) - discount)
    # Any selected offer uses the server-priced payable amount. Undiscounted
    # CSV imports may retain their supplied historical amount.
    final_payment_amount = payable if payment_amount is None or selected_code else payment_amount

    order = Order.objects.create(
        number=number or next_order_number(),
        customer_name=customer['name'].strip(),
        phone=customer['phone'].strip(),
        address=customer.get('address', '').strip(),
        area=customer.get('area', '').strip(),
        city=customer.get('city', 'Surat').strip() or 'Surat',
        pin=customer.get('pin', '').strip(),
        method=method,
        expected_date=expected_date,
        payment_mode=payment_mode,
        payment_amount=final_payment_amount,
        payment_status=payment_status,
        discount=discount,
        promotion_code=selected_code,
        free_qty=free_qty,
        note=note,
        created_by=created_by,
    )
    order_items = []
    for code, qty in merged_items.items():
        d = designs[code]
        order_items.append(OrderItem(order=order, design=d, design_code=d.code, name=d.name, qty=qty))
    OrderItem.objects.bulk_create(order_items)
    history = OrderStatusHistory.objects.create(order=order, status=order.status, by=created_by, note='Order created')
    order._serialized_items = order_items
    order._serialized_history = [history]
    return order


@transaction.atomic
def transition_status(order, status, *, note='', by=None):
    order = _lock_order(order)
    if order.status in TERMINAL_STATUSES:
        raise ValidationError({'status': f'Order {order.number} is {order.status} and cannot be changed.'})
    if status == order.status:
        return order
    if status == 'delivered' and not order.linked_sale_id:
        # The sale reference goes on the single 'delivered' history row below
        # rather than a second row still labelled with the previous status.
        order = _fulfill_locked(order, created_by=by, record_history=False)
        note = note or f'Fulfilled — sale {order.linked_sale.number} recorded'
    order.status = status
    now = timezone.now()
    if status == 'out-for-delivery':
        order.dispatched_at = now
    elif status == 'delivered':
        order.delivered_at = now
    order.save(update_fields=['status', 'dispatched_at', 'delivered_at', 'updated_at'])
    history = OrderStatusHistory.objects.create(order=order, status=status, by=by, note=note)
    _append_serialized_history(order, history)
    return order


@transaction.atomic
def fulfill_order(order, *, created_by=None):
    """Create the real sale for this order (idempotent). Stock is reserved here, atomically."""
    order = _lock_order(order)
    was_already_fulfilled = bool(order.linked_sale_id)
    previous_status = order.status
    order = _fulfill_locked(order, created_by=created_by, record_history=False)

    # Fulfillment represents a completed delivery. Keep this endpoint consistent
    # with the delivered status transition, including its timestamp and history.
    delivered_at = order.delivered_at or timezone.now()
    if order.status != 'delivered' or order.delivered_at is None:
        order.status = 'delivered'
        order.delivered_at = delivered_at
        order.save(update_fields=['status', 'delivered_at', 'updated_at'])

    # A new sale or a status correction gets one delivered event. Repeating the
    # request for an already fulfilled, delivered order stays fully idempotent.
    if not was_already_fulfilled or previous_status != 'delivered':
        history = OrderStatusHistory.objects.create(
            order=order,
            status='delivered',
            by=created_by,
            note=f'Fulfilled — sale {order.linked_sale.number} recorded',
        )
        _append_serialized_history(order, history)

    order._was_already_fulfilled = was_already_fulfilled
    return order


def _lock_order(order_ref):
    # Lock only the order row; PostgreSQL cannot lock the nullable linked-sale join.
    queryset = (Order.objects.select_for_update(of=('self',)).select_related('linked_sale')
                .prefetch_related(
                    'items',
                    Prefetch('history', queryset=OrderStatusHistory.objects.select_related('by').order_by('at')),
                ))
    lookup = {'number': order_ref} if isinstance(order_ref, str) else {'pk': getattr(order_ref, 'pk', order_ref)}
    try:
        return queryset.get(**lookup)
    except Order.DoesNotExist as exc:
        raise NotFound('Order not found') from exc


def _append_serialized_history(order, history):
    existing = getattr(order, '_serialized_history', None)
    if existing is None:
        cache = getattr(order, '_prefetched_objects_cache', {}).get('history')
        existing = list(cache) if cache is not None else []
    order._serialized_history = [*existing, history]


def _fulfill_locked(order, *, created_by=None, record_history=True):
    """Fulfill an order row already locked by the caller's transaction."""
    from sales.services import create_sale
    if order.status == 'cancelled':
        raise ValidationError({'status': 'A cancelled order cannot be fulfilled.'})
    if order.linked_sale_id:
        return order  # already fulfilled — no duplicate sale
    lines = [{'design_code': i.design_code, 'qty': i.qty} for i in order.items.all()]
    from sales.services import SaleValidationError
    try:
        if order.promotion_code.startswith('rule-'):
            sale = create_sale(lines=lines, payment=order.payment_mode, note=f'Home delivery · {order.number}',
                               discount_override=order.discount, free_qty_override=order.free_qty,
                               promotion_code='', created_by=created_by)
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
    if record_history:
        history = OrderStatusHistory.objects.create(order=order, status=order.status, by=created_by,
                                                    note=f'Fulfilled — sale {sale.number} recorded')
        _append_serialized_history(order, history)
    return order
