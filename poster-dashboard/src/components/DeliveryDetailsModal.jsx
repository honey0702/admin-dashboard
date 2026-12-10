import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CalendarClock, CheckCircle2, CircleCheck, CircleX, Clock3, CreditCard, MapPin,
  Package, PackageCheck, PackageOpen, Phone, Truck, Undo2, X,
} from 'lucide-react';
import { cn, inr } from '../lib/utils';
import { orderStatusMeta } from '../context/AppContext';
import { allocateFreePosters, posterOffer } from '../lib/finance';
import { Badge } from './ui/badge';
import { ConfirmDialog } from './ui/confirm-dialog';
import { Button } from './ui/button';
import { useScrollLock } from '../lib/scrollLock';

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
  // Which footer action is currently saving (null = idle). Shows a spinner on that button
  // immediately and ignores further taps until the request settles.
  const [pending, setPending] = useState(null);
  const pendingRef = useRef(null);
  const run = async (key, action) => {
    if (pendingRef.current) return;
    pendingRef.current = key;
    setPending(key);
    try { await action(); } finally { pendingRef.current = null; setPending(null); }
  };
  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previouslyFocused = document.activeElement;
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const selector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

    // A confirmation dialog opened from this sheet is a second [role=dialog] in the document;
    // while it is up it owns Escape / Tab / focus.
    const otherDialogOpen = () => [...document.querySelectorAll('[role="dialog"]')].some((node) => node !== dialogRef.current);

    const onKeyDown = (event) => {
      if (otherDialogOpen()) return;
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
      if (otherDialogOpen()) return;
      if (!dialogRef.current?.contains(event.target)) closeButtonRef.current?.focus();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
      else document.querySelector('[aria-label="Search orders"]')?.focus();
    };
  }, [isOpen, onClose]);

  const orderItems = order?.items || [];
  const offer = useMemo(() => {
    if (!order) return { freeQty: 0, freeLines: [], available: true };
    const promotionCode = order.promotionCode ?? 'auto';
    const lines = orderItems.map((item) => {
      const design = stockById.get(item.designId);
      return { designId: item.designId, qty: item.qty, unitPrice: design?.price || 0, remaining: design?.remaining ?? 0 };
    });
    if (promotionCode.startsWith('rule-') && Number(order.freeQty) > 0) {
      const freeQty = Number(order.freeQty);
      const allocation = allocateFreePosters(lines, freeQty);
      return {
        freeQty,
        freeLines: allocation.freeLines,
        available: allocation.available,
      };
    }
    if (promotionCode !== 'auto' && !promotionCode.startsWith('buy-')) return { freeQty: 0, freeLines: [], available: true };
    return posterOffer(lines);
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
  const markNotDelivered = () => run('not-delivered', async () => {
    if (!await setOrderStatus(order.id, 'not-delivered')) return;
    pushToast('warning', 'Not delivered', `${order.id} marked unsuccessful. No sale created.`);
  });
  const retryDelivery = () => run('retry', async () => {
    if (!await setOrderStatus(order.id, 'out-for-delivery')) return;
    pushToast('info', 'Retry queued', `${order.id} back out for delivery.`);
  });
  const busy = pending !== null;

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
          initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
          transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[101] flex items-end justify-center sm:items-center sm:p-5"
        >
          <section
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-modal-title"
          tabIndex={-1}
          className="delivery-dialog-panel pointer-events-auto relative flex w-full max-w-3xl flex-col overflow-hidden rounded-t-[20px] border border-line bg-card shadow-[0_12px_38px_-22px_rgb(0_0_0/50%)] sm:h-auto sm:max-h-[88dvh] sm:rounded-[20px]"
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

          <div className="scroll-thin sheet-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
            <div className={cn('grid gap-3', order.dispatchedAt || order.deliveredAt ? 'sm:grid-cols-2' : 'grid-cols-1')}>
              <DetailSection title="Customer">
                <p className="text-[0.92rem] font-semibold text-ink">{order.customer?.name || 'Customer'}</p>
                <a href={`tel:${order.customer?.phone || ''}`} className="mt-1.5 inline-flex items-center gap-1.5 text-[0.78rem] font-semibold text-primary hover:text-primary-2"><Phone size={13} />{order.customer?.phone || 'No phone number'}</a>
                <p className="mt-3 flex items-start gap-2 text-[0.76rem] leading-relaxed text-ink-2"><MapPin size={14} className="mt-0.5 shrink-0 text-muted" /><span>{fullAddress || 'Address not provided'}</span></p>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-paper px-2.5 py-1.5 text-[0.72rem] font-semibold text-ink-2"><Truck size={13} />Home delivery</p>
              </DetailSection>

              {(order.dispatchedAt || order.deliveredAt) && (
                <DetailSection title="Delivery details">
                  {order.dispatchedAt && <DetailRow label="Dispatched" value={formatDateTime(order.dispatchedAt)} />}
                  {order.deliveredAt && <DetailRow label="Delivered" value={formatDateTime(order.deliveredAt)} />}
                </DetailSection>
              )}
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

          <footer className="sheet-footer-safe shrink-0 border-t border-line bg-card px-5 pt-4 sm:px-7">
            {/* Phones: actions wrap and share each row's width; from sm up they keep their natural size. */}
            <div className="flex flex-wrap items-center gap-2 max-sm:[&>button]:min-w-[8.5rem] max-sm:[&>button]:flex-1 max-sm:[&>button]:whitespace-normal">
              {order.status === 'request-received' && (
                <>
                  <Button size="sm" variant="primary" loading={pending === 'ready'} disabled={!allStocked || busy} onClick={() => run('ready', () => onMarkReady(order))} title={allStocked ? undefined : 'Not enough stock — move to waiting queue'}>
                    <PackageCheck size={14} />Out for delivery
                  </Button>
                  <Button size="sm" variant="soft" loading={pending === 'waiting'} disabled={busy} onClick={() => run('waiting', () => onMarkWaiting(order))}><Clock3 size={13} />Waiting for stock</Button>
                  <CancelButton onCancel={cancelOrder} disabled={busy} run={run} />
                </>
              )}
              {order.status === 'waiting-stock' && (
                <>
                  <Button size="sm" variant="primary" loading={pending === 'ready'} disabled={!allStocked || busy} onClick={() => run('ready', () => onMarkReady(order))} title={allStocked ? 'Stock available — mark ready' : 'Stock not available yet'}>
                    <PackageCheck size={14} />{allStocked ? 'Out for delivery' : 'Awaiting stock'}
                  </Button>
                  <CancelButton onCancel={cancelOrder} disabled={busy} run={run} />
                </>
              )}
              {order.status === 'out-for-delivery' && (
                <>
                  <Button size="sm" variant="primary" loading={pending === 'delivered'} disabled={busy} onClick={() => run('delivered', () => onMarkDelivered(order))}><CircleCheck size={14} />Delivered — complete sale</Button>
                  <Button size="sm" variant="danger" loading={pending === 'not-delivered'} disabled={busy} onClick={markNotDelivered}><CircleX size={14} />Not delivered</Button>
                </>
              )}
              {order.status === 'not-delivered' && (
                <>
                  <Button size="sm" variant="soft" loading={pending === 'retry'} disabled={busy} onClick={retryDelivery}><Undo2 size={13} />Retry delivery</Button>
                  <CancelButton onCancel={cancelOrder} disabled={busy} run={run} />
                </>
              )}
              {order.status === 'delivered' && (
                order.fulfilledSaleId ? (
                  <button type="button" onClick={() => navigate('/sales', { state: { openId: order.fulfilledSaleId } })} className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold text-primary hover:text-primary-2">
                    <CheckCircle2 size={14} />Delivered — sold as {order.fulfilledSaleId}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold text-success"><CheckCircle2 size={14} />Delivered</span>
                )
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

function CancelButton({ onCancel, disabled, run }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try { await run('cancel', onCancel); } finally { setBusy(false); setArmed(false); }
  };
  return (
    <>
      <Button size="sm" variant="ghost" disabled={disabled} onClick={() => setArmed(true)}>Cancel</Button>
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

function statusDot(tone) {
  if (tone === 'success') return 'bg-success';
  if (tone === 'warning') return 'bg-warning';
  if (tone === 'danger') return 'bg-danger';
  if (tone === 'muted') return 'bg-faint';
  return 'bg-primary';
}
