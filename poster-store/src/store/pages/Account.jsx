/** Account area, wishlist, order tracking and help. */
import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Award, ChevronRight, Copy, Gift, Heart, MapPin, Package, ShoppingBag } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { cn, formatDate, inr } from '../../lib/utils';
import { changePassword, currentCustomer, deleteAddress, logout, redeemPoints, saveAddress, savePrefs, toggleWishlist, updateProfile, useStore, wishlistOf } from '../lib/db';
import { LEVELS, POINTS_PER_REWARD, REWARD_VALUE, inStockSizes, loyaltyOf, viewedProducts } from '../lib/catalog';
import { MATERIALS, SIZES } from '../lib/pricing';
import { ProductGrid, useShop } from '../components/shop';
import { OrderView, StatusBadge } from '../components/order';
import { PageHead } from '../components/fx';
import { AddressFields, Field, Poster, addressErrors, emptyAddress, focusFirstError, isPhone, lineArt, toast } from '../components/ui';

function Orders({ customer }) {
  const s = useStore();
  const orders = s.orders.filter((o) => o.customerId === customer.id);
  if (!orders.length) return <EmptyState icon={Package} title="No orders yet" sub="Your orders will appear here after checkout." action={<Link to="/shop" className="link">Start shopping</Link>} />;
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link to={`/account/orders/${o.id}`} className="panel flex flex-wrap items-center gap-4 p-4 hover:!border-ink">
            <span className="flex shrink-0 gap-1.5">{o.items.slice(0, 3).map((i, n) => <span key={n} className="w-10"><Poster item={lineArt(s, i)} /></span>)}</span>
            <span className="min-w-32 grow"><span className="block font-semibold">{o.id}</span><span className="t-caption text-muted">{formatDate(o.createdAt, { year: 'numeric' })} · {o.items.reduce((a, i) => a + i.qty, 0)} items{o.request && ` · ${o.request.type} ${o.request.status}`}</span></span>
            <StatusBadge status={o.status} />
            <span className="tnum font-bold">{inr(o.total)}</span>
            <ChevronRight size={17} className="text-faint" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Password() {
  const [form, setForm] = useState({ current: '', next: '', again: '' });
  const [errors, setErrors] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const next = {
      ...(!form.current && { current: 'Enter your current password' }),
      ...(form.next.length < 8 && { next: 'Use at least 8 characters' }),
      ...(form.again !== form.next && { again: 'Passwords don’t match' }),
    };
    if (!Object.keys(next).length) {
      const r = changePassword(form.current, form.next);
      if (!r.ok) next.current = r.error;
      else { toast('Password changed'); setForm({ current: '', next: '', again: '' }); }
    }
    setErrors(next);
  };
  const field = (key, label) => <Field label={label} type="password" autoComplete={key === 'current' ? 'current-password' : 'new-password'} value={form[key]} error={errors[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />;
  return (
    <form className="panel space-y-4 p-5 sm:p-6" onSubmit={submit} noValidate>
      <h2 className="t-section">Change password</h2>
      {field('current', 'Current password')}{field('next', 'New password')}{field('again', 'Repeat new password')}
      <Button type="submit" variant="outline">Update password</Button>
    </form>
  );
}

function Profile({ customer }) {
  const [form, setForm] = useState({ name: customer.name, phone: customer.phone });
  const [errors, setErrors] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const next = { ...(form.name.trim().length < 2 && { name: 'Enter your full name' }), ...(!isPhone(form.phone) && { phone: 'Enter a 10-digit mobile number' }) };
    setErrors(next);
    if (!Object.keys(next).length) { updateProfile(form); toast('Profile saved'); }
  };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <form className="panel space-y-4 p-5 sm:p-6" onSubmit={submit} noValidate>
        <h2 className="t-section">Your details</h2>
        <Field label="Full name" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field label="Mobile number" type="tel" value={form.phone} error={errors.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <Field label="Email" value={customer.email} disabled hint="Your email is your sign-in and can’t be changed." />
        <Button type="submit">Save changes</Button>
      </form>
      <Password />
    </div>
  );
}

function Addresses({ customer }) {
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [errors, setErrors] = useState({});
  const [last, setLast] = useState(null);
  const open = (address) => { setEditing(address); setLast(address); setErrors({}); };
  const draft = editing || last;
  const submit = (e) => {
    e.preventDefault();
    const next = { ...addressErrors(editing), ...(!editing.label.trim() && { label: 'Name this address' }) };
    setErrors(next);
    if (Object.keys(next).length) { focusFirstError(e.currentTarget); return; }
    saveAddress({ ...editing, name: customer.name, phone: customer.phone });
    setEditing(null);
    toast('Address saved');
  };
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {customer.addresses.map((a) => (
          <div key={a.id} className="panel p-5 text-sm">
            <p className="flex items-center gap-2 font-bold"><MapPin size={15} />{a.label}</p>
            <p className="mt-2 text-ink-2">{a.line}, {a.area}<br />{a.city}, {a.state} {a.pin}</p>
            <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => open(a)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => setRemoving(a)}>Delete</Button></div>
          </div>
        ))}
      </div>
      <Button className="mt-4" onClick={() => open({ label: customer.addresses.length ? 'Office' : 'Home', ...emptyAddress })}>Add address</Button>
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={draft?.id ? 'Edit address' : 'Add address'}>
        {draft && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <Field label="Label" value={draft.label} error={errors.label} onChange={(e) => setEditing({ ...draft, label: e.target.value })} placeholder="Home, Office" />
            <AddressFields value={draft} onChange={setEditing} errors={errors} />
            <Button type="submit" size="lg" className="w-full">Save address</Button>
          </form>
        )}
      </Dialog>
      <ConfirmDialog open={!!removing} onCancel={() => setRemoving(null)} onConfirm={() => { deleteAddress(removing.id); setRemoving(null); toast('Address deleted'); }} title="Delete this address?" message={removing ? `${removing.label}: ${removing.line}, ${removing.city}` : ''} confirmLabel="Delete" />
    </div>
  );
}

const copy = (text, what = 'Code copied') => { navigator.clipboard?.writeText(text); toast(what); };

function Rewards({ customer }) {
  const s = useStore();
  const l = loyaltyOf(s, customer);
  const canRedeem = l.points >= POINTS_PER_REWARD;
  const redeem = () => { const r = redeemPoints(POINTS_PER_REWARD, REWARD_VALUE); if (r.ok) toast(`${inr(REWARD_VALUE)} reward card created: ${r.code}`); };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="panel p-5 sm:p-6">
        <p className="flex items-center gap-2 text-sm text-muted"><Award size={16} />Your level</p>
        <p className="mt-1 text-3xl font-semibold">{l.level.name}</p>
        <p className="mt-1 text-sm text-ink-2">{inr(l.spent)} spent across {l.orders} order{l.orders === 1 ? '' : 's'}.</p>
        {l.next && (
          <>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-elevated"><div className="h-full bg-primary" style={{ width: `${Math.min(100, (l.spent / l.next.min) * 100)}%` }} /></div>
            <p className="t-caption mt-2 text-muted">{inr(l.next.min - l.spent)} more to reach {l.next.name}.</p>
          </>
        )}
        <ul className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
          {LEVELS.map((x) => <li key={x.id} className={cn('flex justify-between gap-3', x.id === l.level.id ? 'font-semibold' : 'text-muted')}><span>{x.name}</span><span>{x.min ? `from ${inr(x.min)}` : 'from your first order'}</span></li>)}
        </ul>
      </section>
      <section className="panel p-5 sm:p-6">
        <p className="text-sm text-muted">Points balance</p>
        <p className="tnum mt-1 text-3xl font-semibold">{l.points}</p>
        <p className="mt-1 text-sm text-ink-2">One point for every ₹10 spent, plus referral bonuses. {POINTS_PER_REWARD} points = {inr(REWARD_VALUE)} reward card.</p>
        <Button className="mt-4" disabled={!canRedeem} onClick={redeem}>{canRedeem ? `Redeem ${POINTS_PER_REWARD} points` : `${POINTS_PER_REWARD - l.points} points to your next reward`}</Button>
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-sm font-semibold">Refer a friend</p>
          <p className="mt-1 text-sm text-ink-2">They get 50 points when they sign up with your code. You get 100.</p>
          <button type="button" className="mt-3 flex w-full cursor-pointer items-center justify-between rounded-[6px] border border-dashed border-ink px-4 py-2.5 font-semibold tracking-wider" onClick={() => copy(customer.referralCode)}>{customer.referralCode}<Copy size={15} /></button>
        </div>
      </section>
    </div>
  );
}

function GiftCardList({ customer }) {
  const s = useStore();
  const cards = s.giftCards.filter((g) => g.ownerId === customer.id);
  if (!cards.length) return <EmptyState icon={Gift} title="No gift cards yet" sub="Cards you buy or earn from points appear here." action={<Link to="/gift-cards" className="link">Buy a gift card</Link>} />;
  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {cards.map((g) => (
          <li key={g.code} className="panel p-5 text-sm">
            <div className="flex items-start justify-between gap-3"><p className="font-semibold tracking-wider">{g.code}</p><button type="button" className="icon-btn !h-8 !w-8" onClick={() => copy(g.code)} aria-label={`Copy ${g.code}`}><Copy size={14} /></button></div>
            <p className="mt-2"><span className="tnum text-xl font-semibold">{inr(g.balance)}</span> <span className="text-muted">left of {inr(g.amount)}</span></p>
            <p className="t-caption mt-1 text-muted">For {g.to} · {formatDate(g.createdAt, { year: 'numeric' })}</p>
          </li>
        ))}
      </ul>
      <Link to="/gift-cards" className="link mt-4 inline-block text-sm">Buy another gift card</Link>
    </div>
  );
}

function Notifications({ customer }) {
  const prefs = customer.prefs || {};
  const rows = [['orders', 'Order updates', 'Confirmation, shipping and delivery'], ['offers', 'Offers and sales', 'New coupons and seasonal sales'], ['newsletter', 'New arrivals newsletter', 'A short email when new prints land']];
  return (
    <div className="panel max-w-xl divide-y divide-line p-2">
      {rows.map(([key, label, note]) => (
        <label key={key} className="flex cursor-pointer items-center justify-between gap-4 px-4 py-4">
          <span><span className="block text-sm font-semibold">{label}</span><span className="t-caption text-muted">{note}</span></span>
          <input type="checkbox" role="switch" className="h-5 w-5 accent-[var(--studio-action)]" checked={!!prefs[key]} onChange={(e) => { savePrefs({ ...prefs, [key]: e.target.checked }); toast('Preferences saved'); }} />
        </label>
      ))}
      <p className="t-caption px-4 py-3 text-faint">Demo store: preferences are saved, but no emails or messages are sent.</p>
    </div>
  );
}

function Viewed() {
  const s = useStore();
  const items = viewedProducts(s);
  return items.length ? <ProductGrid products={items} /> : <EmptyState title="Nothing viewed yet" sub="Posters you open appear here." action={<Link to="/shop" className="link">Browse posters</Link>} />;
}

const TABS = [['orders', 'Orders'], ['profile', 'Profile'], ['addresses', 'Addresses'], ['rewards', 'Rewards'], ['gift-cards', 'Gift cards'], ['notifications', 'Notifications'], ['viewed', 'Recently viewed']];

export function Account() {
  const s = useStore();
  const customer = currentCustomer(s);
  const { pathname } = useLocation();
  const { tab = 'orders', id } = useParams();
  const navigate = useNavigate();
  if (!customer) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  const order = id && s.orders.find((o) => o.id === id && o.customerId === customer.id);
  const level = loyaltyOf(s, customer).level;
  const panel = {
    profile: <Profile customer={customer} />,
    addresses: <Addresses customer={customer} />,
    rewards: <Rewards customer={customer} />,
    'gift-cards': <GiftCardList customer={customer} />,
    notifications: <Notifications customer={customer} />,
    viewed: <Viewed />,
  }[tab];

  return (
    <div className="wrap py-8 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="h-title">Hello, {customer.name.split(' ')[0]}</h1><p className="mt-1 text-sm text-muted">{customer.email} · {level.name} member</p></div>
        <Button variant="outline" onClick={() => { logout(); navigate('/'); toast('You are signed out'); }}>Sign out</Button>
      </div>
      <nav className="scroll-thin mt-6 flex gap-6 overflow-x-auto border-b border-line" aria-label="Account">
        {TABS.map(([key, label]) => (
          <NavLink key={key} to={key === 'orders' ? '/account' : `/account/${key}`} end className="nav-link flex min-h-11 shrink-0 items-center" aria-current={tab === key ? 'page' : undefined}>{label}</NavLink>
        ))}
        <NavLink to="/wishlist" className="nav-link flex min-h-11 shrink-0 items-center">Wishlist</NavLink>
      </nav>
      <div className="mt-6">
        {panel || (id ? (
          <>
            <Link to="/account" className="link mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm"><ArrowLeft size={15} />All orders</Link>
            {order ? <OrderView order={order} /> : <EmptyState icon={Package} title="Order not found" sub="This order isn’t on your account." />}
          </>
        ) : <Orders customer={customer} />)}
      </div>
    </div>
  );
}

export function Wishlist() {
  const s = useStore();
  const { addMany } = useShop();
  const items = wishlistOf(s).map((id) => s.products.find((p) => p.id === id)).filter((p) => p && p.visible !== false);
  const ready = items.filter((p) => !p.customisable && inStockSizes(p).length);
  const moveAll = () => {
    if (addMany(ready.map((p) => ({ productId: p.id, size: inStockSizes(p)[0] })), { message: `${ready.length} poster${ready.length > 1 ? 's' : ''} moved to your cart` })) ready.forEach((p) => toggleWishlist(p.id));
  };
  return (
    <>
      <PageHead title="Wishlist">
        {!currentCustomer(s) && items.length > 0 && <p className="mt-2 text-sm text-ink-2"><Link to="/login?next=/wishlist" className="link">Sign in</Link> to keep these on your account.</p>}
      </PageHead>
      <div className="wrap py-8 lg:py-10">
        {items.length ? (
          <>
            {ready.length > 0 && <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{items.length} saved poster{items.length > 1 ? 's' : ''}</p><Button onClick={moveAll}><ShoppingBag size={16} />Move {ready.length} to cart</Button></div>}
            <ProductGrid products={items} />
          </>
        ) : <EmptyState icon={Heart} title="Nothing saved yet" sub="Tap the heart on a poster to keep it here." action={<Link to="/shop" className="link">Browse posters</Link>} />}
      </div>
    </>
  );
}

export function Track() {
  const s = useStore();
  const [params] = useSearchParams();
  const customer = currentCustomer(s);
  const [number, setNumber] = useState(params.get('order') || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [found, setFound] = useState(() => (s.recentOrderIds.includes(params.get('order')) ? params.get('order') : null));
  const [error, setError] = useState('');
  const order = s.orders.find((o) => o.id === found);

  const submit = (e) => {
    e.preventDefault();
    const q = number.trim().toLowerCase();
    const match = s.orders.find((o) => (o.id.toLowerCase() === q || o.shipping?.tracking?.toLowerCase() === q) && o.contact.email === email.trim().toLowerCase());
    setFound(match?.id || null);
    setError(match ? '' : 'We couldn’t find an order with that number and email.');
  };

  return (
    <div className="wrap max-w-4xl py-8 lg:py-12">
      <h1 className="h-title">Track your order</h1>
      <p className="mt-2 text-ink-2">Enter your order or tracking number and the email you used at checkout.</p>
      <form onSubmit={submit} className="panel mt-6 grid items-end gap-3 p-5 sm:grid-cols-[1fr_1.3fr_auto]" noValidate>
        <Field label="Order or tracking number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="OV-10201" />
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Button type="submit" size="lg" className="!h-11">Track</Button>
      </form>
      {error && <p className="mt-3 text-sm font-medium text-danger" role="alert">{error}</p>}
      {order && <div className="mt-8"><OrderView order={order} /></div>}
    </div>
  );
}

export function Help() {
  const s = useStore();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);
  const set = s.settings;
  const section = (id, title, children) => (
    <section id={id} className="scroll-mt-28 border-t border-line py-7"><h2 className="t-section mb-3">{title}</h2><div className="space-y-2 text-ink-2">{children}</div></section>
  );
  return (
    <div className="wrap max-w-3xl py-8 lg:py-12">
      <h1 className="h-title mb-6">Help</h1>
      {section('shipping', 'Shipping', <><p>We print within {set.dispatchDays} working days. Delivery takes about {set.localDays} days locally and {set.nationalDays} days elsewhere in India.</p><p>Delivery is {inr(set.deliveryFee)}, and free on orders of {inr(set.freeAt)} or more.</p><p><Link to="/shipping-policy" className="link">Full shipping policy</Link></p></>)}
      {section('returns', 'Returns and replacements', <><p>If a poster arrives damaged or misprinted, request a return from your order page within 7 days of delivery.</p><p>Custom posters are made for you, so they can only be replaced for print faults. <Link to="/refund-policy" className="link">Refund policy</Link></p></>)}
      {section('sizes', 'Sizes and paper', <>
        <ul>{SIZES.map((x) => <li key={x.id}><strong>{x.id}</strong>: {x.dims}</li>)}</ul>
        <ul>{MATERIALS.map((x) => <li key={x.id}><strong>{x.label}</strong>: {x.note}</li>)}</ul>
        <p>Frames shown in photos are for illustration and are not included.</p>
      </>)}
      <p className="border-t border-line pt-7 text-ink-2">More questions? Read the <Link to="/faq" className="link">FAQ</Link> or <Link to="/contact" className="link">contact us</Link>.</p>
    </div>
  );
}
