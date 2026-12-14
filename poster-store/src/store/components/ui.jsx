import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Info, Minus, Plus, X } from 'lucide-react';
import { Artwork } from '../data/art';
import { DesignArt } from './design';
import { cn, inr } from '../../lib/utils';
import { discountPct } from '../lib/pricing';
import { EASE } from '../../lib/motion';

/* ---------- poster ---------- */

export function Poster({ item, className, title }) {
  return (
    <span className={cn('sheet', className)}>
      {item.design
        ? <DesignArt design={item.design} title={title || item.name} />
        : item.image
        ? <img src={item.image} alt={title || item.name} loading="lazy" decoding="async" />
        : <Artwork art={item.art} title={title || item.name} />}
    </span>
  );
}

export function Price({ price, mrp, size = 'md', className }) {
  const off = discountPct(price, mrp);
  return (
    <span className={cn('flex flex-wrap items-baseline gap-x-2', className)}>
      <span className={cn('tnum font-bold', size === 'lg' ? 'text-2xl' : 'text-[0.95rem]')}>{inr(price)}</span>
      {off > 0 && (
        <>
          <s className={cn('tnum text-faint', size === 'lg' ? 'text-base' : 'text-[0.8rem]')}><span className="sr-only">was </span>{inr(mrp)}</s>
          <span className={cn('font-semibold text-primary', size === 'lg' ? 'text-sm' : 'text-[0.75rem]')}>{off}% off</span>
        </>
      )}
    </span>
  );
}

export function QtyStepper({ value, onChange, max, label = 'Quantity' }) {
  return (
    <div className="inline-flex items-center rounded-[var(--radius-control)] border border-line-2 bg-card" role="group" aria-label={label}>
      <button type="button" className="icon-btn !h-10 !w-10 disabled:opacity-35" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity"><Minus size={15} /></button>
      <span className="tnum w-8 text-center text-sm font-semibold" aria-live="polite">{value}</span>
      <button type="button" className="icon-btn !h-10 !w-10 disabled:opacity-35" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity"><Plus size={15} /></button>
    </div>
  );
}

export function Field({ label, error, hint, className, as = 'input', children, ...props }) {
  const id = useId();
  const Control = as;
  const describe = error || hint ? `${id}-note` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {as === 'select'
        ? <select id={id} className="field cursor-pointer" aria-invalid={error ? 'true' : undefined} aria-describedby={describe} {...props}>{children}</select>
        : <Control id={id} className={cn('field', as === 'textarea' && '!h-auto py-2.5')} aria-invalid={error ? 'true' : undefined} aria-describedby={describe} {...props} />}
      {(error || hint) && <p id={describe} className={cn('t-caption mt-1.5', error ? 'text-danger' : 'text-faint')}>{error || hint}</p>}
    </div>
  );
}

/** Scroll the first invalid field into view after a failed submit. */
export function focusFirstError(form) {
  requestAnimationFrame(() => {
    const field = form?.querySelector('[aria-invalid="true"]');
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v) => /^[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '').replace(/^\+?91(?=\d{10}$)/, ''));
export const isPin = (v) => /^[1-9]\d{5}$/.test(v.trim());

export function addressErrors(a) {
  const e = {};
  if (a.line.trim().length < 5) e.line = 'Enter your house number and street';
  if (!a.area.trim()) e.area = 'Enter your area or locality';
  if (!a.city.trim()) e.city = 'Enter your city';
  if (!a.state.trim()) e.state = 'Enter your state';
  if (!isPin(a.pin)) e.pin = 'Enter a 6-digit PIN code';
  return e;
}

export function AddressFields({ value, onChange, errors }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2" label="House number and street" value={value.line} onChange={set('line')} error={errors.line} autoComplete="street-address" />
      <Field label="Area / locality" value={value.area} onChange={set('area')} error={errors.area} autoComplete="address-level3" />
      <Field label="City" value={value.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" />
      <Field label="State" value={value.state} onChange={set('state')} error={errors.state} autoComplete="address-level1" />
      <Field label="PIN code" value={value.pin} onChange={set('pin')} error={errors.pin} autoComplete="postal-code" inputMode="numeric" maxLength={6} />
    </div>
  );
}
export const emptyAddress = { line: '', area: '', city: '', state: '', pin: '' };

/* ---------- reveal on scroll ---------- */

export function Reveal({ children, className, delay = 0, as: Tag = 'div' }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { rootMargin: '0px 0px -40px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={cn('reveal', seen && 'is-in', className)} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>{children}</Tag>;
}

/* ---------- toasts ---------- */

let toasts = [];
let nextId = 0;
const subs = new Set();
const publish = (next) => { toasts = next; subs.forEach((fn) => fn()); };
const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };

export function toast(message, tone = 'success') {
  const id = ++nextId;
  publish([...toasts.slice(-2), { id, message, tone }]);
  setTimeout(() => publish(toasts.filter((t) => t.id !== id)), 3800);
}

export function Toasts() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[140] flex flex-col items-center gap-2 p-4 sm:items-end" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }} aria-live="polite">
      <AnimatePresence>
        {list.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25, ease: EASE }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[6px] bg-ink px-4 py-3 text-paper shadow-pop">
            {t.tone === 'success' ? <Check size={17} className="shrink-0" /> : <Info size={17} className="shrink-0" />}
            <p className="grow text-sm font-medium">{t.message}</p>
            <button type="button" className="icon-btn !h-7 !w-7 hover:!bg-white/15" onClick={() => publish(toasts.filter((x) => x.id !== t.id))} aria-label="Dismiss"><X size={14} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

/* ---------- totals ---------- */

const Row = ({ label, value, accent }) => (
  <div className="flex justify-between gap-4"><dt className="text-ink-2">{label}</dt><dd className={cn('tnum font-medium', accent && 'text-success')}>{value}</dd></div>
);

export function Totals({ subtotal, offers = [], coupon, couponDiscount, delivery, total, wrapFee = 0, giftApplied = 0 }) {
  return (
    <dl className="space-y-2 text-sm">
      <Row label="Subtotal" value={inr(subtotal)} />
      {offers.map((o) => <Row key={o.label} label={o.label} value={`− ${inr(o.amount)}`} accent />)}
      {coupon && couponDiscount > 0 && <Row label={`Coupon ${coupon}`} value={`− ${inr(couponDiscount)}`} accent />}
      <Row label="Delivery" value={delivery ? inr(delivery) : 'Free'} />
      {wrapFee > 0 && <Row label="Gift wrap" value={inr(wrapFee)} />}
      <div className="flex justify-between gap-4 border-t border-line pt-3 text-base"><dt className="font-semibold">Total</dt><dd className="tnum text-xl font-bold">{inr(total)}</dd></div>
      {giftApplied > 0 && <Row label="Paid by gift card" value={`− ${inr(giftApplied)}`} accent />}
      {giftApplied > 0 && <div className="flex justify-between gap-4 font-semibold"><dt>To pay</dt><dd className="tnum">{inr(total - giftApplied)}</dd></div>}
    </dl>
  );
}

/** Line or order item as a poster: a customer's own design wins over the catalogue art. */
export const lineArt = (s, i) => ({ ...(s.products.find((p) => p.id === i.productId) || i), design: i.design || null });
export const totalsOf = (p) => ({ subtotal: p.subtotal, offers: p.applied || p.offers, coupon: p.couponCode ?? p.coupon, couponDiscount: p.couponDiscount, delivery: p.delivery, total: p.total, wrapFee: p.wrapFee || 0, giftApplied: p.giftApplied || 0 });
