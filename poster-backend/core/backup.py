"""JSON backup in the exact shape of the frontend's localStorage snapshot.

    {version: 1, meta, settings, categories[], designs[], sales[], expenses[], orders[], rules[]}

Export and import both use this shape, so a file downloaded from the API restores
cleanly into either a live or a demo frontend, and vice-versa.
"""
from decimal import Decimal

from django.db import transaction
from django.db.models import Prefetch
from django.utils import timezone

from core.models import Category, DiscountRule, ShopProfile, StockMovement, DocumentCounter
from inventory.models import Design, PrintBatch
from sales.models import Sale, SaleItem
from expenses.models import Expense, ExpenseCategory
from delivery.models import Order, OrderItem, OrderStatusHistory


EXPORT_SECTIONS = ('settings', 'categories', 'designs', 'sales', 'expenses', 'orders', 'rules', 'expenseCategories')
METHOD_MAP_INV = {'home-delivery': 'Home Delivery', 'pickup': 'Customer Pickup'}


def _design_rows(include_bootstrap):
    rows = []
    for d in Design.objects.prefetch_related('batches').select_related('category'):
        row = {
            'id': d.code, 'name': d.name, 'category': d.category.name,
            'price': float(d.price), 'damaged': d.damaged_quantity, 'notes': d.notes,
            'rights': d.rights, 'archived': d.archived,
            'batches': [{
                'id': b.code, 'date': b.date.isoformat(), 'copies': b.copies,
                'printCost': float(b.print_cost), 'sleeveCost': float(b.sleeve_cost), 'note': b.note,
            } for b in d.batches.all()],
            'createdAt': d.created_at.isoformat(),
        }
        if include_bootstrap:
            row['quantity'] = d.quantity
            row['avgCost'] = float(d.avg_cost)
        rows.append(row)
    return rows


def _sale_rows():
    return [{
        'id': s.number, 'date': s.date.isoformat(),
        'lines': [{'designId': i.design_code, 'name': i.name, 'category': i.category,
                   'qty': i.qty, 'unitPrice': float(i.unit_price), 'unitCost': float(i.unit_cost)}
                  for i in s.items.all()],
        'gross': float(s.gross), 'discount': float(s.discount), 'net': float(s.total),
        'promotionCode': s.promotion_code, 'freeQty': s.free_qty,
        'payment': s.payment, 'note': s.note, 'status': s.status,
        'cancelReason': s.cancel_reason or None, 'createdAt': s.created_at.isoformat(),
    } for s in Sale.objects.prefetch_related('items').order_by('date')]


def _expense_rows():
    return [{
        'id': e.code, 'date': e.date.isoformat(), 'category': e.category.name,
        'description': e.title, 'amount': float(e.amount), 'mode': e.mode,
        'kind': e.kind, 'note': e.note, 'createdAt': e.created_at.isoformat(),
    } for e in Expense.objects.select_related('category').order_by('date')]


def _order_rows():
    history = Prefetch('history', queryset=OrderStatusHistory.objects.select_related('by').order_by('at', 'id'))
    rows = []
    for o in Order.objects.select_related('linked_sale').prefetch_related('items', history).order_by('created_at'):
        rows.append({
            'id': o.number, 'date': o.created_at.isoformat(), 'status': o.status,
            'customer': {'name': o.customer_name, 'phone': o.phone, 'address': o.address,
                         'area': o.area, 'city': o.city, 'pin': o.pin},
            'items': [{'designId': i.design_code, 'name': i.name, 'qty': i.qty} for i in o.items.all()],
            'method': METHOD_MAP_INV.get(o.method, o.method),
            'expectedDate': o.expected_date.isoformat() if o.expected_date else None,
            'dispatchedAt': o.dispatched_at.isoformat() if o.dispatched_at else None,
            'deliveredAt': o.delivered_at.isoformat() if o.delivered_at else None,
            'fulfilledSaleId': o.linked_sale.number if o.linked_sale_id else None,
            'payment': {'mode': o.payment_mode, 'amount': float(o.payment_amount), 'status': o.payment_status},
            'discount': float(o.discount), 'promotionCode': o.promotion_code, 'freeQty': o.free_qty,
            'note': o.note,
            'history': [{'id': h.id, 'at': h.at.isoformat(), 'status': h.status,
                         'by': h.by.username if h.by_id else None, 'note': h.note}
                        for h in o.history.all()],
        })
    return rows


def dump_state(*, include_bootstrap=False, sections=None):
    """Full snapshot, or only the requested `sections` (a subset of EXPORT_SECTIONS).

    Partial snapshots let the app refresh just the data a form changed instead of
    re-downloading every sale, expense and order after each save. A partial
    `designs` section always carries live stock (`quantity` / `avgCost`).
    """
    wanted = set(EXPORT_SECTIONS if sections is None else sections)
    partial = sections is not None
    state = {'version': 1}
    if not partial:
        profile = ShopProfile.load()
        state['meta'] = {'seededAt': timezone.now().isoformat(), 'business': profile.business_name,
                         'source': 'rang-poster-api'}
    if 'settings' in wanted:
        profile = ShopProfile.load()
        state['settings'] = {
            'businessName': profile.business_name, 'ownerName': profile.owner_name,
            'ownerRole': profile.owner_role, 'phone': profile.phone, 'address': profile.address,
            'defaultPrice': float(profile.default_price), 'lowStockThreshold': profile.low_stock_threshold,
            'breakEvenTarget': float(profile.break_even_target), 'currency': profile.currency,
            'defaultPayment': profile.default_payment,
        }
    if 'categories' in wanted:
        state['categories'] = list(Category.objects.filter(is_active=True).values_list('name', flat=True))
    if 'designs' in wanted:
        state['designs'] = _design_rows(include_bootstrap or partial)
    if 'sales' in wanted:
        state['sales'] = _sale_rows()
    if 'expenses' in wanted:
        state['expenses'] = _expense_rows()
    if 'orders' in wanted:
        state['orders'] = _order_rows()
    if 'rules' in wanted:
        state['rules'] = [{'id': f'rule-{r.min_qty}-{r.rule_type}', 'qty': r.min_qty, 'type': r.rule_type,
                           'save': float(r.save_amount), 'freeQty': r.free_qty, 'enabled': r.enabled}
                          for r in DiscountRule.objects.order_by('min_qty', 'rule_type')]
    if 'expenseCategories' in wanted and (include_bootstrap or partial):
        state['expenseCategories'] = list(
            ExpenseCategory.objects.filter(is_active=True).values_list('name', flat=True)
        )
    return state


@transaction.atomic
def restore_state(payload):
    if not isinstance(payload, dict) or payload.get('version') != 1:
        raise ValueError('Not a valid OwnV!be backup (version must be 1).')
    required = ('designs', 'sales', 'expenses', 'orders', 'settings', 'rules')
    missing = [k for k in required if k not in payload]
    if missing:
        raise ValueError(f'Backup is missing sections: {", ".join(missing)}')

    from core.demo_seed import clear_business_data
    clear_business_data()
    ShopProfile.objects.all().delete()

    owner_name = 'Aarav Mehta'
    st = payload.get('settings') or {}
    ShopProfile.objects.create(
        pk=1,
        business_name=st.get('businessName', 'OwnV!be'),
        owner_name=st.get('ownerName', owner_name),
        owner_role=st.get('ownerRole', 'Owner'),
        phone=st.get('phone', ''), address=st.get('address', ''),
        currency=st.get('currency', 'INR'),
        default_price=Decimal(str(st.get('defaultPrice', 60))),
        default_payment=st.get('defaultPayment', 'UPI'),
        low_stock_threshold=int(st.get('lowStockThreshold', 5)),
        break_even_target=Decimal(str(st.get('breakEvenTarget', 25000))),
    )

    # Collect and load categories once rather than issuing one lookup/create for
    # each design and expense in a large backup.
    design_rows = payload['designs']
    category_names = list(dict.fromkeys([
        *(payload.get('categories') or []),
        *(d.get('category', 'Miscellaneous') for d in design_rows),
    ]))
    Category.objects.bulk_create([Category(name=name) for name in category_names])
    category_map = {category.name: category for category in Category.objects.filter(name__in=category_names)}

    rules = [DiscountRule(
        min_qty=int(rule.get('qty', 0)), rule_type=rule.get('type', 'amount'),
        save_amount=Decimal(str(rule.get('save', 0))), free_qty=int(rule.get('freeQty', 0)),
        enabled=bool(rule.get('enabled', True)),
    ) for rule in payload.get('rules') or []]
    DiscountRule.objects.bulk_create(rules)

    design_objects = []
    batches_by_code = {}
    for row in design_rows:
        batches = row.get('batches') or []
        qty = 0
        avg_cost = Decimal('0')
        for batch in batches:
            copies = int(batch.get('copies', 0))
            print_cost = Decimal(str(batch.get('printCost', 0)))
            sleeve_cost = Decimal(str(batch.get('sleeveCost', 0)))
            new_qty = qty + copies
            avg_cost = ((Decimal(qty) * avg_cost + Decimal(copies) * (print_cost + sleeve_cost)) /
                        Decimal(new_qty)) if new_qty else Decimal('0')
            qty = new_qty
        design = Design(
            code=row['id'], name=row.get('name', row['id']),
            category=category_map[row.get('category', 'Miscellaneous')],
            price=Decimal(str(row.get('price', 0))), quantity=qty, avg_cost=avg_cost,
            min_stock=int(row.get('minStock', 5)) if isinstance(row.get('minStock'), int) else 5,
            damaged_quantity=int(row.get('damaged', 0)), notes=row.get('notes', ''),
            rights=row.get('rights', ''), archived=bool(row.get('archived', False)),
        )
        design_objects.append(design)
        batches_by_code[design.code] = batches
    Design.objects.bulk_create(design_objects)
    design_map = Design.objects.select_related('category').in_bulk(
        [d.code for d in design_objects], field_name='code',
    )

    batch_objects = []
    for code, rows in batches_by_code.items():
        design = design_map[code]
        for batch in rows:
            batch_objects.append(PrintBatch(
                code=batch['id'], design=design, date=batch['date'][:10], copies=int(batch['copies']),
                print_cost=Decimal(str(batch.get('printCost', 0))),
                sleeve_cost=Decimal(str(batch.get('sleeveCost', 0))), note=batch.get('note', ''),
            ))
    PrintBatch.objects.bulk_create(batch_objects)

    # Stock on hand is printed minus damaged units and completed sales, clamped
    # at zero exactly as in the version 1 restore behavior.
    for design in design_map.values():
        design.quantity = max(design.quantity - design.damaged_quantity, 0)

    sale_rows = []
    sale_counter = {}
    for row in sorted(payload.get('sales') or [], key=lambda item: item.get('date', '')):
        lines = row.get('lines') or []
        if not lines:
            continue
        date = timezone.datetime.fromisoformat(row['date'].replace('Z', '+00:00'))
        gross = Decimal(str(row.get('gross', 0)))
        sale_rows.append(Sale(
            number=row.get('id') or 'PENDING', date=date, gross=gross,
            discount=Decimal(str(row.get('discount', 0))), total=Decimal(str(row.get('net', gross))),
            promotion_code=row.get('promotionCode') or '', free_qty=int(row.get('freeQty') or 0),
            payment=row.get('payment', 'UPI'), status=row.get('status', 'completed'),
            cancel_reason=row.get('cancelReason') or '', note=row.get('note', ''),
        ))
        sale_counter[date.year] = sale_counter.get(date.year, 0) + 1
    Sale.objects.bulk_create(sale_rows)
    sale_map = Sale.objects.in_bulk([sale.number for sale in sale_rows], field_name='number')

    sale_items = []
    ordered_sales = sorted(payload.get('sales') or [], key=lambda item: item.get('date', ''))
    for row in ordered_sales:
        lines = row.get('lines') or []
        if not lines:
            continue
        sale = sale_map[row.get('id') or 'PENDING']
        for line in lines:
            design = design_map.get(line.get('designId'))
            if design is None:
                continue
            qty = int(line.get('qty', 1))
            unit_price = Decimal(str(line.get('unitPrice', design.price)))
            sale_items.append(SaleItem(
                sale=sale, design=design, design_code=design.code,
                name=line.get('name', design.name),
                category=line.get('category', design.category.name), qty=qty,
                unit_price=unit_price,
                unit_cost=Decimal(str(line.get('unitCost', design.avg_cost))),
                line_total=Decimal(qty) * unit_price,
            ))
            if sale.status == 'completed':
                design.quantity = max(design.quantity - qty, 0)
    SaleItem.objects.bulk_create(sale_items)
    Design.objects.bulk_update(list(design_map.values()), ['quantity'])

    METHOD_MAP = {'Home Delivery': 'home-delivery', 'Customer Pickup': 'pickup'}
    order_rows = []
    for idx, row in enumerate(payload.get('orders') or [], start=1):
        customer = row.get('customer') or {}
        raw_date = row.get('date') or timezone.now().isoformat()
        payment = row.get('payment') or {}
        expected = row.get('expectedDate')
        order_rows.append(Order(
            number=row.get('id') or f'HD-{idx:04d}',
            customer_name=customer.get('name', 'Customer'), phone=customer.get('phone', ''),
            address=customer.get('address', ''), area=customer.get('area', ''),
            city=customer.get('city', 'Surat'), pin=customer.get('pin', ''),
            method=METHOD_MAP.get(row.get('method', 'Home Delivery'), 'home-delivery'),
            status=row.get('status', 'request-received'),
            expected_date=timezone.datetime.fromisoformat(expected).date() if expected else None,
            payment_mode=payment.get('mode', 'UPI'),
            payment_amount=Decimal(str(payment.get('amount', 0))),
            payment_status=payment.get('status', 'unpaid'),
            discount=Decimal(str(row.get('discount', 0))),
            promotion_code=row.get('promotionCode', 'auto') or '',
            free_qty=int(row.get('freeQty', 0) or 0), note=row.get('note', ''),
        ))
    Order.objects.bulk_create(order_rows)
    order_map = Order.objects.in_bulk([order.number for order in order_rows], field_name='number')

    order_items = []
    histories = []
    for idx, row in enumerate(payload.get('orders') or [], start=1):
        order = order_map[row.get('id') or f'HD-{idx:04d}']
        for item in row.get('items') or []:
            design = design_map.get(item.get('designId'))
            if design is not None:
                order_items.append(OrderItem(order=order, design=design, design_code=design.code,
                                             name=design.name, qty=int(item.get('qty', 1))))
        for history in row.get('history') or []:
            histories.append(OrderStatusHistory(order=order, status=history.get('status', order.status)))
    OrderItem.objects.bulk_create(order_items)
    OrderStatusHistory.objects.bulk_create(histories)

    counters = [DocumentCounter(name=f'sale-{year}', seq=count) for year, count in sale_counter.items()]
    order_counter = len(order_rows)
    counters.extend([
        DocumentCounter(name='order', seq=order_counter),
        DocumentCounter(name='expense', seq=len(payload.get('expenses') or [])),
    ])
    DocumentCounter.objects.bulk_create(counters)

    expense_rows = payload.get('expenses') or []
    category_by_key = {}
    for row in expense_rows:
        category_name = row.get('category', 'Miscellaneous')
        category_by_key.setdefault(category_name.casefold(), category_name)
    ExpenseCategory.objects.bulk_create([ExpenseCategory(name=name) for name in category_by_key.values()])
    expense_categories = {category.name.casefold(): category for category in
                          ExpenseCategory.objects.filter(name__in=list(category_by_key.values()))}
    expenses = []
    for idx, row in enumerate(expense_rows, start=1):
        category_name = row.get('category', 'Miscellaneous')
        date = timezone.datetime.fromisoformat(row['date'].replace('Z', '+00:00'))
        expenses.append(Expense(
            code=row.get('id') or f'E-{1000 + idx}',
            title=row.get('description') or row.get('title') or 'Expense',
            category=expense_categories[category_name.casefold()],
            amount=Decimal(str(row.get('amount', 0))), date=date,
            mode=row.get('mode', 'Cash'), kind=row.get('kind', 'one-time'), note=row.get('note', ''),
        ))
    Expense.objects.bulk_create(expenses)
    return {'designs': len(design_map), 'sales': len(sale_counter) and sum(sale_counter.values()),
            'expenses': len(payload.get('expenses') or []), 'orders': order_counter}
