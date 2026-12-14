/** Order tracking timeline, invoice and summary, shared by the account, tracking and admin pages. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, FileText, Gift, Truck, X } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { cn, formatDate, formatDateTime, inr } from '../../lib/utils';
import { canReturn, requestOrder, useStore } from '../lib/db';
import { PAYMENT_STATUS, RETURN_DAYS, STATUS_META, TRACK_STEPS, paymentLabel } from '../lib/orders';
import { WRAPS, materialOf } from '../lib/pricing';
import { Field, Poster, Totals, lineArt, toast, totalsOf } from './ui';

export const StatusBadge = ({ status }) => <Badge tone={STATUS_META[status].tone}>{STATUS_META[status].label}</Badge>;

const REQUEST_TEXT = { requested: 'under review', approved: 'approved', rejected: 'declined' };

export function Timeline({ order }) {
  const at = (status) => order.history.find((h) => h.status === status)?.at;
  const cancelled = order.status === 'cancelled';
  // A cancelled order keeps only the steps it actually reached.
  const steps = cancelled ? [...TRACK_STEPS.filter((s) => at(s)), 'cancelled'] : TRACK_STEPS;
  const current = steps.indexOf(order.status);
  return (
    <ol aria-label="Order progress">
      {steps.map((step, i) => {
        const done = i <= current;
        const bad = step === 'cancelled';
        return (
          <li key={step} className="relative flex gap-4 pb-6 last:pb-0" aria-current={i === current ? 'step' : undefined}>
            {i < steps.length - 1 && <span className={cn('absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5', i < current ? 'bg-success' : 'bg-line')} />}
            <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2', bad ? 'border-danger bg-danger text-white' : done ? 'border-success bg-success text-white' : 'border-line-2 bg-card')}>
              {bad ? <X size={14} strokeWidth={3} /> : done && <Check size={14} strokeWidth={3} />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn('text-sm font-semibold', !done && 'text-faint')}>{STATUS_META[step].label}</p>
              {at(step) && <p className="t-caption text-muted">{formatDateTime(at(step))}</p>}
              {i === current && <p className="mt-0.5 text-sm text-ink-2">{STATUS_META[step].note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Opens a printable invoice in a new window. The browser's print dialog saves it as PDF. */
export function printInvoice(order, settings) {
  const win = window.open('', '_blank', 'width=820,height=1000');
  if (!win) { toast('Allow pop-ups to open the invoice', 'info'); return; }
  const gst = settings.gstRate || 0;
  const taxable = Math.round(order.total / (1 + gst / 100));
  const rows = order.items.map((i) => `<tr><td>${esc(i.name)}${i.design?.text ? ` <small>(“${esc(i.design.text)}”)</small>` : ''}<br><small>${esc(i.size)} · ${esc(materialOf(i.material).label)}</small></td><td class="r">${i.qty}</td><td class="r">${esc(inr(i.unit))}</td><td class="r">${esc(inr(i.unit * i.qty))}</td></tr>`).join('');
  const line = (label, value) => `<tr><td colspan="3" class="r">${esc(label)}</td><td class="r">${esc(value)}</td></tr>`;
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ${esc(order.id)}</title><style>
    body{font:14px/1.5 Georgia,serif;color:#25211D;margin:40px;max-width:720px}h1{font-size:28px;margin:0}small{color:#6E665C}
    table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:8px 6px;border-bottom:1px solid #E4DCCF;text-align:left;vertical-align:top}.r{text-align:right}
    .top{display:flex;justify-content:space-between;gap:24px}.note{margin-top:28px;padding:10px;background:#F3EDE2;font-size:12px}@media print{button{display:none}}
  </style></head><body>
    <div class="top"><div>${settings.logo ? `<img src="${esc(settings.logo)}" alt="" style="height:40px">` : `<h1>${esc(settings.storeName)}</h1>`}<p><small>${esc(settings.address)}<br>${esc(settings.email)} · ${esc(settings.phone)}</small></p></div>
    <div class="r"><h1>Invoice</h1><p>${esc(order.id)}<br><small>${esc(formatDate(order.createdAt, { year: 'numeric' }))}</small></p></div></div>
    <p><strong>Bill to</strong><br>${esc(order.contact.name)}<br>${esc(order.address.line)}, ${esc(order.address.area)}<br>${esc(order.address.city)}, ${esc(order.address.state)} ${esc(order.address.pin)}<br>${esc(order.contact.email)}</p>
    <table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Unit</th><th class="r">Amount</th></tr></thead><tbody>${rows}
    ${line('Subtotal', inr(order.subtotal))}${order.offers.map((o) => line(o.label, `− ${inr(o.amount)}`)).join('')}
    ${order.couponDiscount ? line(`Coupon ${order.coupon}`, `− ${inr(order.couponDiscount)}`) : ''}${line('Delivery', order.delivery ? inr(order.delivery) : 'Free')}
    ${order.wrapFee ? line('Gift wrap', inr(order.wrapFee)) : ''}${line(`Includes GST ${gst}% (taxable value ${inr(taxable)})`, inr(order.total - taxable))}
    <tr><td colspan="3" class="r"><strong>Total</strong></td><td class="r"><strong>${esc(inr(order.total))}</strong></td></tr>
    ${order.giftApplied ? line('Paid by gift card', `− ${inr(order.giftApplied)}`) : ''}</tbody></table>
    <p>Payment: ${esc(paymentLabel(order.paymentMethod))} (${esc(PAYMENT_STATUS[order.paymentStatus].label)})</p>
    <p class="note">Demo invoice generated by a prototype store. It is not a tax document and no payment was taken.</p>
    <button onclick="print()">Print or save as PDF</button>
  </body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 300);
}

function RequestDialog({ order, type, onClose }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) { setError('Tell us a little more so we can help.'); return; }
    requestOrder(order.id, type, reason);
    toast(type === 'return' ? 'Return requested' : 'Cancellation requested');
    onClose();
  };
  return (
    <Dialog open={!!type} onClose={onClose} title={type === 'return' ? 'Request a return' : 'Request cancellation'} subtitle={type === 'return' ? `Returns are accepted within ${RETURN_DAYS} days of delivery. Our team reviews every request.` : 'Our team will review it before your order is printed.'}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field as="textarea" rows={3} label="Reason" value={reason} error={error} onChange={(e) => setReason(e.target.value)} placeholder={type === 'return' ? 'The print arrived creased at one corner' : 'I ordered the wrong size'} />
        <Button type="submit" size="lg" className="w-full">Send request</Button>
      </form>
    </Dialog>
  );
}

export function OrderView({ order }) {
  const s = useStore();
  const [asking, setAsking] = useState(null);
  const cancellable = ['pending', 'confirmed'].includes(order.status) && !order.request;
  const wrap = WRAPS.find((w) => w.id === order.wrap && w.id);
  const ship = order.shipping || {};
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="t-section">Order {order.id}</h2><StatusBadge status={order.status} />
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => printInvoice(order, s.settings)}><FileText size={15} />Invoice (PDF)</Button>
        <p className="t-caption w-full text-muted">Placed {formatDateTime(order.createdAt)}</p>
      </div>
      {order.request && (
        <p className={cn('mt-4 rounded-[6px] p-3 text-sm', order.request.status === 'rejected' ? 'bg-danger-soft text-danger' : 'bg-primary-soft')}>
          Your {order.request.type === 'return' ? 'return' : 'cancellation'} request is {REQUEST_TEXT[order.request.status]}. “{order.request.reason}”
        </p>
      )}
      <div className="mt-5 grid items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <section className="panel p-5"><Timeline order={order} /></section>
          {order.status !== 'cancelled' && (
            <section className="panel space-y-1 p-5 text-sm">
              <p className="mb-2 flex items-center gap-2 font-semibold"><Truck size={16} />Shipping</p>
              <p><span className="text-muted">Tracking number:</span> <span className="tnum font-medium">{ship.tracking || '—'}</span></p>
              <p><span className="text-muted">Courier:</span> {ship.courier || 'Assigned when shipped'}</p>
              {order.status !== 'delivered' && ship.eta && <p><span className="text-muted">Estimated delivery:</span> <strong>{formatDate(ship.eta, { weekday: 'short', year: 'numeric' })}</strong></p>}
              <p className="t-caption pt-1 text-faint">Demo tracking: the courier and number are generated, not live.</p>
            </section>
          )}
        </div>
        <section className="panel p-5">
          <ul className="divide-y divide-line">
            {order.items.map((i, n) => {
              const product = s.products.find((p) => p.id === i.productId && !p.hidden);
              return (
                <li key={n} className="flex items-center gap-3 py-3 text-sm first:pt-0">
                  <span className="w-12 shrink-0"><Poster item={lineArt(s, i)} /></span>
                  <span className="min-w-0 grow">
                    {product ? <Link to={`/product/${product.id}`} className="block font-semibold hover:text-primary">{i.name}</Link> : <span className="block font-semibold">{i.name}</span>}
                    <span className="text-muted">{i.size} · {materialOf(i.material).label} · Qty {i.qty}</span>
                    {(i.custom || i.design?.text) && <span className="block text-muted">“{i.custom || i.design.text}”</span>}
                  </span>
                  <span className="tnum font-semibold">{inr(i.unit * i.qty)}</span>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 border-t border-line pt-4"><Totals {...totalsOf(order)} /></div>
          {(wrap || order.giftMessage) && (
            <div className="mt-4 rounded-[6px] bg-elevated p-3 text-sm"><p className="flex items-center gap-2 font-semibold"><Gift size={15} />Gift{wrap && `: ${wrap.label}`}</p>{order.giftMessage && <p className="mt-1 text-ink-2">“{order.giftMessage}”</p>}</div>
          )}
          <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div><p className="eyebrow mb-1">Delivery address</p><p>{order.contact.name}<br />{order.address.line}, {order.address.area}<br />{order.address.city} {order.address.pin}</p></div>
            <div><p className="eyebrow mb-1">Payment</p><p>{paymentLabel(order.paymentMethod)}</p><Badge className="mt-1" tone={PAYMENT_STATUS[order.paymentStatus].tone}>{PAYMENT_STATUS[order.paymentStatus].label}</Badge></div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {cancellable && <Button variant="danger" size="sm" onClick={() => setAsking('cancel')}>Request cancellation</Button>}
            {canReturn(order) && <Button variant="outline" size="sm" onClick={() => setAsking('return')}>Request a return</Button>}
          </div>
        </section>
      </div>
      <RequestDialog key={asking} order={order} type={asking} onClose={() => setAsking(null)} />
    </div>
  );
}
