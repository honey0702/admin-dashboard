import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CalendarClock, CheckCircle2, CircleCheck, CircleX, Clock3, CreditCard, MapPin,
  Package, PackageCheck, PackageOpen, Phone, Store, Truck, Undo2, X,
} from 'lucide-react';
import { cn, inr } from '../lib/utils';
import { orderStatusMeta } from '../context/AppContext';
import { posterOffer } from '../lib/finance';
import { Badge } from './ui/badge';
import { ConfirmDialog } from './ui/confirm-dialog';
import { Button } from './ui/button';

export function DeliveryDetailsModal({
  order,
  stockById,
  onClose,
  onMarkReady,
  onMarkDelivered,
  onMarkWaiting,
  setOrderStatus,
  pushToast,
  navigate,
}) {
  const isOpen = Boolean(order);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const duration = reduceMotion ? 0 : 0.2;

  useEffect(() => {
    if (!isOpen) return undefined;

    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const selector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      const focusable = [...(dialog?.querySelectorAll(selector) || [])];
      if (!focusable.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (event) => {
      if (!dialogRef.current?.contains(event.target)) closeButtonRef.current?.focus();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
      else document.querySelector('[aria-label="Search orders"]')?.focus();
    };
  }, [isOpen, onClose]);

  const orderItems = order?.items || [];
  const offer = useMemo(() => {
    if (!order) return { freeQty: 0, freeLines: [], available: true };
    const promotionCode = order.promotionCode ?? 'auto';
    if (promotionCode !== 'auto' && !promotionCode.startsWith('buy-')) return { freeQty: 0, freeLines: [], available: true };
    return posterOffer(orderItems.map((item) => {
      const design = stockById.get(item.designId);
      return { designId: item.designId, qty: item.qty, unitPrice: design?.price || 0, remaining: design?.remaining ?? 0 };
    }));
  }, [order, orderItems, stockById]);

  if (!order) {
    return createPortal(<AnimatePresence />, document.body);
  }

  const status = orderStatusMeta[order.status] || orderStatusMeta['request-received'];
  const isPaid = order.payment?.status === 'paid';
  const freeItemCount = Number(order.freeQty ?? offer.freeQty ?? 0);
  const freeByDesign = new Map(offer.freeLines.map((line) => [line.designId, line.qty]));
  const allStocked = offer.available && orderItems.every((item) => (stockById.get(item.designId)?.remaining ?? 0) >= item.qty);
  const fullAddress = [order.customer?.address, order.customer?.area, order.customer?.city, order.customer?.pin].filter(Boolean).join(', ');

  const cancelOrder = async () => {
    if (!await setOrderStatus(order.id, 'cancelled')) return;
    pushToast('info', 'Order cancelled', `${order.id} moved to cancelled — kept in history.`);
  };
  const markNotDelivered = async () => {
    if (!await setOrderStatus(order.id, 'not-delivered')) return;
    pushToast('warning', 'Not delivered', `${order.id} marked unsuccessful. No sale created.`);
  };
  const retryDelivery = async () => {
    if (!await setOrderStatus(order.id, 'out-for-delivery')) return;
    pushToast('info', 'Retry queued', `${order.id} back out for delivery.`);
  };

  return createPortal(
    <AnimatePresence>
      {[
        <motion.div
          key={`delivery-modal-backdrop-${order.id}`}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration }}
          className="fixed inset-0 z-[100]"
          style={{ background: 'rgba(0, 0, 0, 0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
          onClick={onClose}
        />,

        <motion.div
          key={`delivery-modal-layer-${order.id}`}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[101] flex origin-bottom items-end justify-center sm:origin-center sm:items-center sm:p-5"
        >
          <section
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-modal-title"
          tabIndex={-1}
          className="pointer-events-auto relative flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[20px] border border-line bg-card shadow-[0_12px_38px_-22px_rgb(0_0_0/50%)] sm:h-auto sm:max-h-[88vh] sm:rounded-[20px]"
        >
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-7 sm:py-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 id="delivery-modal-title" className="font-mono text-[1.02rem] font-bold tracking-wide text-ink">{order.id}</h2>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 text-[0.74rem] text-muted"><Clock3 size={13} />Ordered {formatDateTime(order.date)}</p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close order details"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-line-2 hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X size={17} />
            </button>
          </header>

          <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <DetailSection title="Customer">
                <p className="text-[0.92rem] font-semibold text-ink">{order.customer?.name || 'Customer'}</p>
                <a href={`tel:${order.customer?.phone || ''}`} className="mt-1.5 inline-flex items-center gap-1.5 text-[0.78rem] font-semibold text-primary hover:text-primary-2"><Phone size={13} />{order.customer?.phone || 'No phone number'}</a>
                <p className="mt-3 flex items-start gap-2 text-[0.76rem] leading-relaxed text-ink-2"><MapPin size={14} className="mt-0.5 shrink-0 text-muted" /><span>{fullAddress || 'Address not provided'}</span></p>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-paper px-2.5 py-1.5 text-[0.72rem] font-semibold text-ink-2"><DeliveryIcon method={order.method} />{order.method === 'Customer Pickup' ? 'Pickup at stall' : 'Home delivery'}</p>
              </DetailSection>

              <DetailSection title="Delivery details">
                <DetailRow label="Method" value={order.method || 'Home Delivery'} />
                <DetailRow label="Order placed" value={formatDateTime(order.date)} />
                <DetailRow label="Expected date" value={formatExpectedDate(order.expectedDate)} />
                {order.dispatchedAt && <DetailRow label="Dispatched" value={formatDateTime(order.dispatchedAt)} />}
                {order.deliveredAt && <DetailRow label="Delivered" value={formatDateTime(order.deliveredAt)} />}
              </DetailSection>
            </div>

            <DetailSection title="Items" icon={<Package size={13} />}>
              {orderItems.length > 0 ? (
                <div className="divide-y divide-line">
                  {orderItems.map((item, index) => {
                    const design = stockById.get(item.designId);
                    const freeQty = freeByDesign.get(item.designId) || 0;
                    return (
                      <div key={`${item.designId}-${index}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="truncate text-[0.8rem] font-semibold text-ink">{design?.name || item.name || item.designId}</p>
                          <p className="mt-0.5 text-[0.7rem] text-muted">Code: {item.designId}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-[0.74rem] font-medium text-ink-2">
                          <span>Qty {item.qty}</span>
                          {freeQty > 0 && <span className="font-semibold text-success">+{freeQty} free</span>}
                        </div>
                      </div>
                    );
                  })}
                  {freeItemCount > 0 && offer.freeLines.length === 0 && <p className="pt-3 text-[0.72rem] font-semibold text-success">{freeItemCount} complimentary {freeItemCount === 1 ? 'copy' : 'copies'} included.</p>}
                </div>
              ) : <p className="text-[0.76rem] text-muted">No order items recorded.</p>}
            </DetailSection>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailSection title="Payment details" icon={<CreditCard size={13} />}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-[0.74rem] text-muted">Status</span>
                  <Badge tone={isPaid ? 'success' : 'warning'}>{isPaid ? 'Paid' : 'Unpaid'}</Badge>
                </div>
                <DetailRow label="Amount" value={inr(order.payment?.amount || 0)} />
                <DetailRow label="Payment method" value={order.payment?.mode || 'Not specified'} />
                {Number(order.discount || 0) > 0 && <DetailRow label="Discount" value={inr(order.discount)} />}
                {freeItemCount > 0 && <DetailRow label="Free items" value={`${freeItemCount} ${freeItemCount === 1 ? 'copy' : 'copies'}`} valueClassName="text-success" />}
              </DetailSection>

              {order.note && <DetailSection title="Order note"><p className="text-[0.76rem] leading-relaxed text-ink-2">{order.note}</p></DetailSection>}
            </div>

            <DetailSection title="Order history" icon={<Clock3 size={13} />}>
              {(order.history || []).length > 0 ? (
                <ol className="space-y-3">
                  {[...(order.history || [])].sort((a, b) => new Date(a.at) - new Date(b.at)).map((entry, index) => {
                    const entryStatus = orderStatusMeta[entry.status] || { label: entry.status, tone: 'neutral' };
                    return (
                      <li key={entry.id || `${entry.status}-${entry.at}-${index}`} className="flex items-start gap-3">
                        <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', statusDot(entryStatus.tone))} />
                        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                          <div>
                            <p className="text-[0.76rem] font-semibold text-ink-2">{entryStatus.label}</p>
                            {(entry.by || entry.note) && <p className="mt-0.5 text-[0.69rem] text-muted">{[entry.by, entry.note].filter(Boolean).join(' · ')}</p>}
                          </div>
                          <span className="text-[0.69rem] text-muted">{formatDateTime(entry.at)}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="text-[0.74rem] text-muted">No status history recorded.</p>}
            </DetailSection>
          </div>

          <footer className="shrink-0 border-t border-line bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-7">
            <div className="flex flex-wrap items-center gap-2">
              {order.status === 'request-received' && (
                <>
                  <Button size="sm" variant="primary" onClick={() => onMarkReady(order)} disabled={!allStocked} title={allStocked ? undefined : 'Not enough stock — move to waiting queue'}>
                    <PackageCheck size={14} />{order.method === 'Customer Pickup' ? 'Ready for pickup' : 'Out for delivery'}
                  </Button>
                  <Button size="sm" variant="soft" onClick={() => onMarkWaiting(order)}><Clock3 size={13} />Waiting for stock</Button>
                  <CancelButton onCancel={cancelOrder} />
                </>
              )}
              {order.status === 'waiting-stock' && (
                <>
                  <Button size="sm" variant="primary" onClick={() => onMarkReady(order)} disabled={!allStocked} title={allStocked ? 'Stock available — mark ready' : 'Stock not available yet'}>
                    <PackageCheck size={14} />{allStocked ? (order.method === 'Customer Pickup' ? 'Ready for pickup' : 'Out for delivery') : 'Awaiting stock'}
                  </Button>
                  <CancelButton onCancel={cancelOrder} />
                </>
              )}
              {order.status === 'ready-pickup' && <Button size="sm" variant="primary" onClick={() => onMarkDelivered(order)}><CircleCheck size={14} />Collected — complete sale</Button>}
              {order.status === 'out-for-delivery' && (
                <>
                  <Button size="sm" variant="primary" onClick={() => onMarkDelivered(order)}><CircleCheck size={14} />Delivered — complete sale</Button>
                  <Button size="sm" variant="danger" onClick={markNotDelivered}><CircleX size={14} />Not delivered</Button>
                </>
              )}
              {order.status === 'not-delivered' && (
                <>
                  <Button size="sm" variant="soft" onClick={retryDelivery}><Undo2 size={13} />Retry delivery</Button>
                  <CancelButton onCancel={cancelOrder} />
                </>
              )}
              {order.status === 'delivered' && (
                <button type="button" onClick={() => navigate('/sales', { state: { openId: order.fulfilledSaleId } })} className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold text-primary hover:text-primary-2">
                  <CheckCircle2 size={14} />Delivered — sold as {order.fulfilledSaleId || 'sale'}
                </button>
              )}
              {order.status === 'cancelled' && <span className="inline-flex items-center gap-1.5 text-[0.74rem] font-medium text-muted"><PackageOpen size={14} />Cancelled — not counted in sales or stock.</span>}
            </div>
          </footer>
          </section>
        </motion.div>,
      ]}
    </AnimatePresence>,
    document.body,
  );
}

function DetailSection({ title, icon, children }) {
  return (
    <section className="rounded-xl border border-line bg-paper/55 p-4">
      <h3 className="mb-3 flex items-center gap-1.5 text-[0.67rem] font-bold uppercase tracking-[0.09em] text-muted">{icon}{title}</h3>
      {children}
    </section>
  );
}

function DetailRow({ label, value, valueClassName }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[0.74rem]">
      <span className="text-muted">{label}</span>
      <span className={cn('text-right font-medium text-ink-2', valueClassName)}>{value}</span>
    </div>
  );
}

function DeliveryIcon({ method }) {
  const Icon = method === 'Customer Pickup' ? Store : Truck;
  return <Icon size={13} />;
}

function CancelButton({ onCancel }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try { await onCancel(); } finally { setBusy(false); setArmed(false); }
  };
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setArmed(true)}>Cancel</Button>
      <ConfirmDialog
        open={armed}
        title="Cancel this order?"
        message="The order moves to Cancelled and stays in your history. This can't be undone from here."
        confirmLabel="Yes, cancel order"
        cancelLabel="Keep order"
        loading={busy}
        onCancel={() => setArmed(false)}
        onConfirm={confirm}
      />
    </>
  );
}

function formatDateTime(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function formatExpectedDate(value) {
  if (!value) return 'Not scheduled';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return 'Not scheduled';
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function statusDot(tone) {
  if (tone === 'success') return 'bg-success';
  if (tone === 'warning') return 'bg-warning';
  if (tone === 'danger') return 'bg-danger';
  if (tone === 'muted') return 'bg-faint';
  return 'bg-primary';
}
