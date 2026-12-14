/** Cart page, checkout with a simulated payment gateway, and the confirmation page. */
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Lock, ShoppingBag } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { cn, formatDate, inr } from '../../lib/utils';
import { currentCustomer, placeOrder, serviceable, useStore } from '../lib/db';
import { PAYMENT_METHODS, paymentLabel } from '../lib/orders';
import { materialOf } from '../lib/pricing';
import { CartLines, CartSuggestions, CouponBox, DeliveryMeter, GiftCardBox, GiftOptions, usePricedCart } from '../components/shop';
import { AddressFields, Field, Poster, Totals, addressErrors, emptyAddress, focusFirstError, isEmail, isPhone, isPin, lineArt, toast, totalsOf } from '../components/ui';

const emptyCart = (
  <div className="wrap section">
    <EmptyState icon={ShoppingBag} title="Your cart is empty" sub="Find something for your wall." action={<Link to="/shop" className="inline-flex h-11 items-center rounded-[4px] bg-primary px-6 font-semibold text-on-ink">Browse posters</Link>} />
  </div>
);

const totalsProps = totalsOf;

/** Delivery estimate for a PIN code, from the store's shipping settings. */
export function etaFor(settings, pin) {
  if (!isPin(pin) || !serviceable(settings, pin)) return null;
  const days = settings.dispatchDays + (pin.startsWith(settings.localPrefix) ? settings.localDays : settings.nationalDays);
  return new Date(Date.now() + days * 864e5).toISOString();
}

export function Cart() {
  const priced = usePricedCart();
  if (!priced.items.length) return emptyCart;
  return (
    <div className="wrap py-8 lg:py-12">
      <h1 className="h-title">Your cart</h1>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="panel px-4 sm:px-6"><CartLines items={priced.items} /></section>
        <aside className="panel space-y-5 p-5 sm:p-6 lg:sticky lg:top-28">
          <DeliveryMeter priced={priced} />
          <CouponBox priced={priced} />
          <GiftCardBox />
          <GiftOptions />
          <Totals {...totalsProps(priced)} />
          <Link to="/checkout" className="flex h-12 items-center justify-center rounded-[4px] bg-primary font-semibold text-on-ink hover:bg-primary-2">Proceed to checkout</Link>
          <Link to="/shop" className="link block text-center text-sm">Continue shopping</Link>
          <div className="border-t border-line pt-5"><CartSuggestions priced={priced} /></div>
        </aside>
      </div>
    </div>
  );
}

function PaymentGateway({ open, method, total, onClose, onPaid }) {
  const [phase, setPhase] = useState('ready'); // ready | working | failed
  const run = (success) => {
    setPhase('working');
    setTimeout(() => {
      if (success) { onPaid(); setPhase('ready'); } else setPhase('failed');
    }, 1100);
  };
  const close = () => { if (phase !== 'working') { setPhase('ready'); onClose(); } };
  return (
    <Dialog open={open} onClose={close} title="Demo payment" subtitle="This is a simulation. No money moves and no payment details are collected." size="sm">
      <div className="rounded-[4px] bg-elevated p-4 text-center">
        <p className="t-caption text-muted">Paying OwnV!be by {paymentLabel(method)}</p>
        <p className="tnum mt-1 text-3xl font-bold">{inr(total)}</p>
      </div>
      {phase === 'failed' && <p className="mt-3 rounded-[4px] bg-danger-soft p-3 text-sm font-medium text-danger" role="alert">Payment was declined. Your cart is safe. Try again or pick another method.</p>}
      <div className="mt-4 grid gap-2">
        <Button size="lg" loading={phase === 'working'} onClick={() => run(true)}>{phase === 'working' ? 'Confirming payment' : 'Approve payment'}</Button>
        <Button variant="ghost" disabled={phase === 'working'} onClick={() => run(false)}>Simulate a failed payment</Button>
      </div>
    </Dialog>
  );
}

const Step = ({ n, title }) => <h2 className="t-section mb-4 flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-sm text-paper">{n}</span>{title}</h2>;

export function Checkout() {
  const s = useStore();
  const priced = usePricedCart();
  const navigate = useNavigate();
  const customer = currentCustomer(s);
  const saved = customer?.addresses[0];

  const [contact, setContact] = useState({ name: customer?.name || '', email: customer?.email || '', phone: customer?.phone || '' });
  const [addressId, setAddressId] = useState(saved?.id || 'new');
  const [address, setAddress] = useState(emptyAddress);
  const [saveToAccount, setSave] = useState(true);
  const methods = PAYMENT_METHODS.filter((m) => s.settings.payments[m.id] !== false);
  const [method, setMethod] = useState(methods[0]?.id || 'cod');
  const [submitted, setSubmitted] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState(false);

  // Signing in from this page fills the form.
  const [filledFor, setFilledFor] = useState(customer?.id);
  if (customer?.id !== filledFor) {
    setFilledFor(customer?.id);
    if (customer) { setContact({ name: customer.name, email: customer.email, phone: customer.phone }); setAddressId(customer.addresses[0]?.id || 'new'); }
  }

  if (!priced.items.length && !placed) return emptyCart;

  const chosen = customer?.addresses.find((a) => a.id === addressId);
  const finalAddress = chosen || address;
  const pinOk = isPin(finalAddress.pin || '');
  const deliverable = pinOk && serviceable(s.settings, finalAddress.pin.trim());
  const eta = etaFor(s.settings, (finalAddress.pin || '').trim());
  const payable = priced.payable;
  const errors = {
    ...(contact.name.trim().length < 2 && { name: 'Enter your full name' }),
    ...(!isEmail(contact.email) && { email: 'Enter a valid email address' }),
    ...(!isPhone(contact.phone) && { phone: 'Enter a 10-digit mobile number' }),
    ...(!chosen && addressErrors(address)),
    ...(pinOk && !deliverable && { pin: 'We don’t deliver to this PIN code yet' }),
  };
  const shown = submitted ? errors : {};

  const finish = () => {
    const result = placeOrder({ contact, address: finalAddress, paymentMethod: method, saveToAccount: saveToAccount && !chosen });
    setPaying(false);
    if (!result.ok) { setError(result.error); toast(result.error, 'info'); return; }
    setPlaced(true);
    navigate(`/order-placed/${result.id}`, { replace: true });
  };

  const submit = (event) => {
    event.preventDefault();
    setSubmitted(true);
    setError('');
    if (Object.keys(errors).length) { focusFirstError(event.currentTarget); return; }
    if (priced.couponError) { setError(priced.couponError); return; }
    if (method === 'cod' || payable === 0) finish(); else setPaying(true);
  };

  const set = (key) => (e) => setContact({ ...contact, [key]: e.target.value });

  return (
    <div className="wrap py-8 lg:py-12">
      <h1 className="h-title">Checkout</h1>
      {!customer && <p className="mt-2 text-sm text-ink-2">Have an account? <Link to="/login?next=/checkout" className="link">Sign in</Link> to use saved addresses, or continue as a guest.</p>}

      <form className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]" onSubmit={submit} noValidate>
        <div className="space-y-4">
          <section className="panel p-5 sm:p-6">
            <Step n="1" title="Your details" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field className="sm:col-span-2" label="Full name" value={contact.name} onChange={set('name')} error={shown.name} autoComplete="name" />
              <Field label="Email" type="email" value={contact.email} onChange={set('email')} error={shown.email} autoComplete="email" />
              <Field label="Mobile number" type="tel" value={contact.phone} onChange={set('phone')} error={shown.phone} autoComplete="tel" inputMode="tel" />
            </div>
          </section>

          <section className="panel p-5 sm:p-6">
            <Step n="2" title="Delivery address" />
            {customer?.addresses.length > 0 && (
              <div className="mb-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Saved addresses">
                {customer.addresses.map((a) => (
                  <button type="button" role="radio" aria-checked={addressId === a.id} key={a.id} className="option" onClick={() => setAddressId(a.id)}>
                    <span className="text-sm font-bold">{a.label}</span><span className="t-caption text-ink-2">{a.line}, {a.area}, {a.city} {a.pin}</span>
                  </button>
                ))}
                <button type="button" role="radio" aria-checked={addressId === 'new'} className="option" onClick={() => setAddressId('new')}><span className="text-sm font-bold">Use a new address</span></button>
              </div>
            )}
            {chosen && !deliverable && <p className="mb-3 text-sm font-medium text-danger" role="alert">We don’t deliver to {chosen.pin} yet. Choose another address.</p>}
            {!chosen && (
              <>
                <AddressFields value={address} onChange={setAddress} errors={shown} />
                {customer && <label className="mt-4 flex min-h-9 items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={saveToAccount} onChange={(e) => setSave(e.target.checked)} />Save this address to my account</label>}
              </>
            )}
            {eta && <p className="mt-4 rounded-[6px] bg-success-soft p-3 text-sm text-success">Delivers to {finalAddress.pin} by <strong>{formatDate(eta, { weekday: 'long' })}</strong> (estimate).</p>}
          </section>

          <section className="panel p-5 sm:p-6">
            <Step n="3" title="Gift options" />
            <GiftOptions />
          </section>

          <section className="panel p-5 sm:p-6">
            <Step n="4" title="Payment" />
            {payable === 0 ? <p className="text-sm text-success">Your gift card covers this order. Nothing more to pay.</p> : (
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
              {methods.map((m) => (
                <button type="button" role="radio" aria-checked={method === m.id} key={m.id} className="option" onClick={() => setMethod(m.id)}>
                  <span className="text-sm font-bold">{m.label}</span><span className="t-caption text-muted">{m.note}</span>
                </button>
              ))}
            </div>)}
            <p className="t-caption mt-3 flex items-center gap-1.5 text-muted"><Lock size={13} />Demo checkout. Never enter real card or bank details.</p>
          </section>
        </div>

        <aside className="panel space-y-5 p-5 sm:p-6 lg:sticky lg:top-28">
          <h2 className="t-section">Order summary</h2>
          <ul className="space-y-3">
            {priced.items.map((i) => (
              <li key={i.key} className="flex items-center gap-3 text-sm">
                <span className="w-11 shrink-0"><Poster item={lineArt(s, i)} /></span>
                <span className="min-w-0 grow"><span className="block font-semibold">{i.product.name}</span><span className="text-muted">{i.size} · {materialOf(i.material).label} · Qty {i.qty}</span></span>
                <span className="tnum font-semibold">{inr(i.total)}</span>
              </li>
            ))}
          </ul>
          <CouponBox priced={priced} />
          <GiftCardBox />
          <Totals {...totalsProps(priced)} />
          {error && <p className="rounded-[4px] bg-danger-soft p-3 text-sm font-medium text-danger" role="alert">{error} <Link to="/cart" className="underline">Review cart</Link></p>}
          {submitted && Object.keys(errors).length > 0 && <p className="text-sm font-medium text-danger" role="alert">Please fix the highlighted fields.</p>}
          <Button size="lg" type="submit" className="w-full">{payable === 0 ? 'Place order' : method === 'cod' ? `Place order · ${inr(payable)}` : `Pay ${inr(payable)}`}</Button>
        </aside>
      </form>
      <PaymentGateway open={paying} method={method} total={payable} onClose={() => setPaying(false)} onPaid={finish} />
    </div>
  );
}

export function OrderPlaced() {
  const { id } = useParams();
  const s = useStore();
  const order = s.orders.find((o) => o.id === id);
  const mine = order && (s.recentOrderIds.includes(id) || order.customerId === s.sessionId);
  if (!mine) return <Navigate to="/track" replace />;
  const signedIn = order.customerId && order.customerId === s.sessionId;
  return (
    <div className="wrap max-w-3xl py-10 lg:py-16">
      <div className="text-center">
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }} className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success text-white"><Check size={30} strokeWidth={3} /></motion.span>
        <h1 className="h-title mt-5">Thank you, {order.contact.name.split(' ')[0]}.</h1>
        <p className="mt-2 text-ink-2">Your order <strong className="text-ink">{order.id}</strong> is placed. In a live store a confirmation would be emailed to {order.contact.email}.</p>
        {order.shipping?.eta && <p className="mt-1 text-sm text-ink-2">Estimated delivery: <strong>{formatDate(order.shipping.eta, { weekday: 'long' })}</strong></p>}
      </div>
      <div className="panel mt-8 p-5 sm:p-7">
        <ul className="divide-y divide-line">
          {order.items.map((i, n) => (
            <li key={n} className="flex items-center gap-4 py-3 text-sm">
              <span className="w-12 shrink-0"><Poster item={lineArt(s, i)} /></span>
              <span className="grow"><span className="block font-semibold">{i.name}</span><span className="text-muted">{i.size} · {materialOf(i.material).label} · Qty {i.qty}</span></span>
              <span className="tnum font-semibold">{inr(i.unit * i.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-6 border-t border-line pt-5 sm:grid-cols-2">
          <div className="text-sm">
            <p className="eyebrow mb-1">Delivering to</p>
            <p>{order.contact.name}<br />{order.address.line}, {order.address.area}<br />{order.address.city}, {order.address.state} {order.address.pin}</p>
            <p className="eyebrow mb-1 mt-4">Payment</p>
            <p className={cn(order.paymentStatus === 'paid' && 'text-success')}>{paymentLabel(order.paymentMethod)}: {order.paymentStatus === 'paid' ? 'received (demo)' : 'pay on delivery'}</p>
          </div>
          <Totals {...totalsOf(order)} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={signedIn ? `/account/orders/${order.id}` : `/track?order=${order.id}`} className="inline-flex h-12 items-center rounded-[4px] bg-ink px-6 font-semibold text-paper">Track this order</Link>
        <Link to="/shop" className="inline-flex h-12 items-center rounded-[4px] border border-line-2 bg-card px-6 font-semibold">Continue shopping</Link>
      </div>
    </div>
  );
}
