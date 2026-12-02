import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus, Search, Phone, MapPin, Truck, Store, CalendarClock, Package, CircleCheck, CircleX,
  PackageCheck, PackageOpen, Undo2, Hourglass,
} from 'lucide-react';
import { cn, inr, formatTime, parseImportDate } from '../lib/utils';
import { useApp, orderStatusMeta } from '../context/AppContext';
import { inventoryView, posterOffer } from '../lib/finance';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { EmptyState } from '../components/ui/empty-state';
import { NewOrderDialog } from '../components/NewOrderDialog';
import { CsvImport } from '../components/CsvImport';
import { normalizePhone, validateAddress, validateName, validatePin } from '../lib/validate';

const TABS = [
  { id: 'pending', label: 'Action queue', match: (s) => ['request-received', 'waiting-stock'].includes(s) },
  { id: 'progress', label: 'Ready / Out', match: (s) => ['ready-pickup', 'out-for-delivery'].includes(s) },
  { id: 'delivered', label: 'Delivered', match: (s) => s === 'delivered' },
  { id: 'unsuccessful', label: 'Not delivered', match: (s) => ['not-delivered', 'cancelled'].includes(s) },
  { id: 'all', label: 'All orders', match: () => true },
];

export default function HomeDelivery() {
  const { state, setOrderStatus, fulfillOrder, importOrders, pushToast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [query, setQuery] = useState(location.state?.highlightId || '');
  const [method, setMethod] = useState('all');
  const [tab, setTab] = useState('pending');
  const [newOpen, setNewOpen] = useState(!!location.state?.newOrder);

  useEffect(() => {
    if (location.state?.newOrder) {
      setNewOpen(true);
      window.history.replaceState({}, document.title);
    }
    if (location.state?.highlightId) setQuery(location.state.highlightId);
  }, [location.state]);

  const inv = useMemo(() => inventoryView(state.designs, state.sales), [state.designs, state.sales]);
  const stockById = useMemo(() => new Map(inv.map((d) => [d.id, d])), [inv]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tabDef = TABS.find((t) => t.id === tab);
    return [...state.orders]
      .filter((o) => tabDef.match(o.status))
      .filter((o) => (method === 'all' ? true : o.method === method))
      .filter((o) => {
        if (!q) return true;
        const hay = [o.id, o.customer?.name, o.customer?.phone, o.customer?.pin, o.customer?.area, ...(o.items || []).map((i) => i.designId)].join(' ').toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [state.orders, query, method, tab]);

  const counts = useMemo(() => {
    const c = {};
    for (const t of TABS) c[t.id] = state.orders.filter((o) => t.match(o.status)).length;
    return c;
  }, [state.orders]);

  const markReady = async (order) => {
    const next = order.method === 'Customer Pickup' ? 'ready-pickup' : 'out-for-delivery';
    if (!await setOrderStatus(order.id, next)) return;
    pushToast('success', order.method === 'Customer Pickup' ? 'Marked ready for pickup' : 'Out for delivery', `${order.id} — ${order.customer?.name}`);
  };

  const markDelivered = async (order) => {
    const saleRef = await fulfillOrder(order.id, { paymentMode: order.payment?.mode || 'Cash' });
    if (!saleRef) return;
    pushToast('success', saleRef ? `Delivered — sale ${saleRef} created` : 'Order delivered', saleRef ? 'Stock reduced · revenue, summary and reports updated.' : 'Order marked delivered.');
  };

  const markWaiting = async (order) => { if (!await setOrderStatus(order.id, 'waiting-stock')) return; pushToast('info', 'Waiting for stock', `${order.id} moved to the waiting list.`); };

  const importDeliveryRows = async (rows) => {
    const grouped = new Map();
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const groupKey = row.import_group || `row-${index}`;
      const current = grouped.get(groupKey);
      const signature = JSON.stringify(row.order);
      if (current && current.signature !== signature) {
        pushToast('warning', 'Order group mismatch', `Rows in group ${groupKey} must have matching customer and payment details.`);
        return false;
      }
      if (current) current.items.push(row.item);
      else grouped.set(groupKey, { order: row.order, signature, items: [row.item] });
    }
    if (grouped.size === 0) return false;
    const payload = [...grouped.values()].map(({ order, items }) => ({ ...order, items }));
    const imported = await importOrders(payload);
    if (!imported) return false;
    pushToast('success', 'Delivery orders imported', `${payload.length} orders added (${rows.length} design lines).`);
    return true;
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <CsvImport
          title="Import delivery orders from CSV"
          description="Use one row per design line. Repeat an Order Group value to combine lines into the same order. Imports are validated and saved together."
          templateName="poster-delivery-orders-template.csv"
          headers={['Order Group', 'Customer Name', 'Phone', 'Address', 'Area', 'City', 'PIN', 'Design ID', 'Quantity', 'Method', 'Payment Mode', 'Payment Amount', 'Payment Status', 'Expected Date', 'Note']}
          example={['ORDER-1', 'Aarav Patel', '9876543210', '12 River Road', 'Adajan', 'Surat', '395009', 'D001', 2, 'Home Delivery', 'UPI', 300, 'unpaid', '2026-12-01', 'Call on arrival']}
          normalizeRow={(row) => {
            const get = (...keys) => keys.map((key) => row[key]).find((value) => value !== undefined && value !== '');
            const name = get('customername', 'name') || '';
            const phoneInput = get('phone', 'mobile') || '';
            const normalizedPhone = normalizePhone(phoneInput);
            const address = get('address') || '';
            const pin = get('pin', 'pincode') || '';
            const designId = get('designid', 'designcode', 'code') || '';
            const quantity = Number(get('quantity', 'qty'));
            const methodInput = String(get('method', 'fulfilment') || 'Home Delivery').trim().toLowerCase();
            const method = ['pickup', 'customer pickup', 'customer-pickup'].includes(methodInput) ? 'Customer Pickup' : ['home delivery', 'home-delivery', 'delivery'].includes(methodInput) ? 'Home Delivery' : '';
            const paymentMode = String(get('paymentmode', 'payment') || 'Cash').trim();
            const paymentStatus = String(get('paymentstatus') || 'unpaid').trim().toLowerCase();
            const paymentAmount = Number(get('paymentamount', 'amount') || 0);
            const design = state.designs.find((item) => item.id.toLowerCase() === designId.trim().toLowerCase() && !item.archived);
            if (validateName(name)) throw new Error(validateName(name));
            if (!normalizedPhone.ok) throw new Error(normalizedPhone.error);
            if (validateAddress(address)) throw new Error(validateAddress(address));
            if (validatePin(pin)) throw new Error(validatePin(pin));
            if (!design) throw new Error(`Unknown active design ${designId}.`);
            if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Quantity must be a whole number greater than zero.');
            if (!method) throw new Error('Method must be Home Delivery or Customer Pickup.');
            if (!['Cash', 'UPI', 'Card', 'Bank', 'Other'].includes(paymentMode)) throw new Error('Payment Mode is invalid.');
            if (!['paid', 'unpaid'].includes(paymentStatus)) throw new Error('Payment Status must be paid or unpaid.');
            if (!Number.isFinite(paymentAmount) || paymentAmount < 0) throw new Error('Payment Amount must be zero or greater.');
            const order = { customer: { name: name.trim(), phone: normalizedPhone.value, address: address.trim(), area: get('area') || '', city: get('city') || 'Surat', pin: pin.trim() }, method,
              payment_mode: paymentMode, payment_amount: paymentAmount, payment_status: paymentStatus,
              expected_date: get('expecteddate') ? parseImportDate(get('expecteddate')).slice(0, 10) : null, note: get('note') || '' };
            return { import_group: String(get('ordergroup', 'group', 'orderid') || '').trim(), order, customer: order.customer,
              item: { design_code: design.id, qty: quantity } };
          }}
          onImport={importDeliveryRows}
        />
        <Button variant="primary" onClick={() => setNewOpen(true)}><Plus size={15} strokeWidth={1.6} /> New order</Button>
      </div>

      {/* Status and search */}   {/* Tabs + filters */}
      <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
        <div role="tablist" className="scroll-thin -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-[0.78rem] font-semibold transition-all duration-150',
                tab === t.id ? 'bg-primary text-on-ink' : 'text-muted hover:bg-elevated hover:text-ink',
              )}
            >
              {t.label}
              <span className={cn('tnum text-[0.66rem] font-bold', tab === t.id ? 'text-on-ink/75' : 'text-faint')}>{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 xl:w-72">
            <Search size={15} strokeWidth={2.1} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Customer, phone, PIN or design…" className="field pl-9" aria-label="Search orders" />
          </div>
          <Select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Fulfilment method">
            <option value="all">All methods</option>
            <option value="Home Delivery">Home Delivery</option>
            <option value="Customer Pickup">Pickup at stall</option>
          </Select>
        </div>
      </div>

      {/* Order cards */}
      {filtered.length === 0 ? (
        <EmptyState icon={Truck} title="No orders here" sub="Nothing matches this view yet. New orders you create will show up here." action={<Button variant="primary" size="sm" onClick={() => setNewOpen(true)}><Plus size={14} strokeWidth={2.4} /> New order</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((order) => <OrderCard key={order.id} order={order} onMarkReady={markReady} onMarkDelivered={markDelivered} onMarkWaiting={markWaiting} setOrderStatus={setOrderStatus} pushToast={pushToast} stockById={stockById} navigate={navigate} />)}
        </div>
      )}

      <NewOrderDialog open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}

function OrderCard({ order, onMarkReady, onMarkDelivered, onMarkWaiting, setOrderStatus, pushToast, stockById, navigate }) {
  const meta = orderStatusMeta[order.status] || orderStatusMeta['request-received'];
  const MethodIcon = order.method === 'Customer Pickup' ? Store : Truck;
  const done = order.status === 'delivered';
  const savedPromotionCode = order.promotionCode ?? 'auto';
  const usesGiftOffer = savedPromotionCode === 'auto' || savedPromotionCode.startsWith('buy-');
  const offer = usesGiftOffer ? posterOffer((order.items || []).map((item) => {
    const design = stockById.get(item.designId);
    return { designId: item.designId, qty: item.qty, unitPrice: design?.price || 0, remaining: design?.remaining ?? 0 };
  })) : { freeQty: 0, freeLines: [], available: true, discount: 0 };
  const giftDiscount = Number(order.discount) > 0 ? order.discount : offer.discount;
  const allStocked = offer.available && (order.items || []).every((i) => (stockById.get(i.designId)?.remaining ?? 0) >= i.qty);

  return (
    <article className={cn('card flex flex-col p-4', done && 'border-success/25', order.status === 'cancelled' && 'opacity-70')}>
      {/* Top row */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[0.72rem] font-bold text-primary-ink">{order.id}</span>
        <div className="flex items-center gap-2">
          <span className="tnum text-[0.66rem] text-faint">{new Date(order.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {formatTime(order.date)}</span>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>
      </div>

      {/* Customer */}
      <div className="mt-2.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.92rem] font-semibold leading-tight text-ink">{order.customer?.name}</p>
          <a href={`tel:${order.customer?.phone}`} className="tnum mt-0.5 inline-flex items-center gap-1 text-[0.74rem] font-semibold text-primary hover:text-primary-2"><Phone size={11} strokeWidth={2.5} />{order.customer?.phone}</a>
          {(order.customer?.address || order.customer?.area) && (
            <p className="mt-1 flex items-start gap-1 text-[0.7rem] leading-snug text-muted"><MapPin size={11} strokeWidth={2.2} className="mt-0.5 shrink-0" /><span className="line-clamp-1">{[order.customer?.address, order.customer?.area, order.customer?.pin].filter(Boolean).join(' · ')}</span></p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-right">
          <span className="inline-flex items-center gap-1 rounded-md bg-paper px-2 py-1 text-[0.65rem] font-semibold text-ink-2"><MethodIcon size={11} strokeWidth={2.2} />{order.method === 'Customer Pickup' ? 'Pickup' : 'Delivery'}</span>
          <span className={cn('text-[0.65rem] font-bold', order.payment?.status === 'paid' ? 'text-success' : 'text-warning')}>{order.payment?.status === 'paid' ? 'Paid' : 'Due'} · {inr(order.payment?.amount || 0)} {order.payment?.mode}</span>
        </div>
      </div>

      {/* Items */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {(order.items || []).map((item) => {
          const stock = stockById.get(item.designId)?.remaining;
          const freeQty = offer.freeLines.find((free) => free.designId === item.designId)?.qty || 0;
          const short = stock !== undefined && stock < item.qty + freeQty;
          return (
            <span key={item.designId} className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[0.7rem] font-semibold', short ? 'border-danger/20 bg-danger-soft text-danger' : 'border-line bg-card text-ink-2')}>
              <Package size={11} strokeWidth={2.2} />{item.designId} <span className="text-faint">×</span> {item.qty}
              {freeQty > 0 && <span className="font-semibold text-success">+{freeQty} free</span>}
              {short && <span className="text-[0.58rem] uppercase tracking-wide">· {stock === 0 ? 'out' : `${stock} left`}</span>}
            </span>
          );
        })}
      </div>

      {offer.freeQty > 0 && <p className="mt-2 text-[0.68rem] font-semibold text-success">Poster offer: {offer.freeQty} free · saves {inr(giftDiscount)}</p>}
      {savedPromotionCode.startsWith('rule-') && Number(order.discount) > 0 && <p className="mt-2 text-[0.68rem] font-semibold text-success">Discount rule applied · saves {inr(order.discount)}</p>}
      {order.note && <p className="mt-2 rounded-md bg-warning-soft/60 px-2.5 py-1.5 text-[0.7rem] font-medium leading-snug text-warning">“{order.note}”</p>}

      {order.expectedDate && !done && (
        <p className="tnum mt-2 flex items-center gap-1.5 text-[0.68rem] font-semibold text-muted"><CalendarClock size={12} strokeWidth={2.2} /> Expected {new Date(order.expectedDate).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
      )}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {order.status === 'request-received' && (
          <>
            <Button size="sm" variant="primary" onClick={() => onMarkReady(order)} disabled={!allStocked} title={allStocked ? undefined : 'Not enough stock — move to waiting queue'}>
              <PackageCheck size={14} /> {order.method === 'Customer Pickup' ? 'Ready for pickup' : 'Out for delivery'}
            </Button>
            <Button size="sm" variant="soft" onClick={() => onMarkWaiting(order)}><Hourglass size={13} /> Waiting for stock</Button>
            <CancelButton onCancel={async () => { if (!await setOrderStatus(order.id, 'cancelled')) return; pushToast('info', 'Order cancelled', `${order.id} moved to cancelled — kept in history.`); }} />
          </>
        )}
        {order.status === 'waiting-stock' && (
          <>
            <Button size="sm" variant="primary" onClick={() => onMarkReady(order)} disabled={!allStocked} title={allStocked ? 'Stock available — mark ready' : 'Stock not available yet'}>
              <PackageCheck size={14} /> {allStocked ? 'Stock arrived — mark ready' : 'Awaiting stock…'}
            </Button>
            <CancelButton onCancel={async () => { if (!await setOrderStatus(order.id, 'cancelled')) return; pushToast('info', 'Order cancelled', `${order.id} moved to cancelled — kept in history.`); }} />
          </>
        )}
        {order.status === 'ready-pickup' && (
          <Button size="sm" variant="primary" onClick={() => onMarkDelivered(order)}><CircleCheck size={14} /> Collected — complete sale</Button>
        )}
        {order.status === 'out-for-delivery' && (
          <>
            <Button size="sm" variant="primary" onClick={() => onMarkDelivered(order)}><CircleCheck size={14} /> Delivered — complete sale</Button>
            <Button size="sm" variant="danger" onClick={async () => { if (!await setOrderStatus(order.id, 'not-delivered')) return; pushToast('warning', 'Not delivered', `${order.id} marked unsuccessful. No sale created.`); }}><CircleX size={14} /> Not delivered</Button>
          </>
        )}
        {order.status === 'not-delivered' && (
          <>
            <Button size="sm" variant="soft" onClick={async () => { if (!await setOrderStatus(order.id, 'out-for-delivery')) return; pushToast('info', 'Retry queued', `${order.id} back out for delivery.`); }}><Undo2 size={13} /> Retry delivery</Button>
            <CancelButton onCancel={async () => { if (!await setOrderStatus(order.id, 'cancelled')) return; pushToast('info', 'Order cancelled', `${order.id} moved to cancelled — kept in history.`); }} />
          </>
        )}
        {done && (
          <button onClick={() => navigate('/sales', { state: { openId: order.fulfilledSaleId } })} className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold text-primary hover:text-primary-2">
            <CircleCheck size={13} strokeWidth={2.3} /> Delivered — sold as {order.fulfilledSaleId || 'sale'} <span aria-hidden>→</span>
          </button>
        )}
        {order.status === 'cancelled' && (
          <span className="inline-flex items-center gap-1.5 text-[0.74rem] font-medium text-muted"><PackageOpen size={13} strokeWidth={2} /> Cancelled — not counted in sales or stock.</span>
        )}
      </div>
    </article>
  );
}

function CancelButton({ onCancel }) {
  const [armed, setArmed] = useState(false);
  if (armed) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="text-[0.7rem] font-semibold text-muted">Cancel order?</span>
        <Button size="sm" variant="danger" onClick={onCancel}>Yes, cancel</Button>
        <Button size="sm" variant="ghost" onClick={() => setArmed(false)}>Keep</Button>
      </span>
    );
  }
  return <Button size="sm" variant="ghost" onClick={() => setArmed(true)}>Cancel</Button>;
}
