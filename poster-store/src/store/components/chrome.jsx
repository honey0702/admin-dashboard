/** Storefront header (search suggestions, menus, notifications), footer and site-wide helpers. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bell, ChevronDown, Heart, Mail, MapPin, Menu, MessageCircle, Phone, Search, ShoppingBag, User, X } from 'lucide-react';
import { BrandMark } from '../../components/Brand';
import { EASE, overlayVariants } from '../../lib/motion';
import { useScrollLock } from '../../lib/scrollLock';
import { formatDateTime } from '../../lib/utils';
import { currentCustomer, logout, markNoticesSeen, useStore, wishlistOf } from '../lib/db';
import { cartIsStale, listed, noticesFor } from '../lib/catalog';
import { usePricedCart, useShop } from './shop';
import { Poster, toast } from './ui';

/** The store admin is a second page; the single-file client preview doesn't carry it. */
const HAS_ADMIN = import.meta.env.MODE !== 'client-preview';

export const TOOLS = [
  ['/create', 'Poster creator', 'Upload a photo and add your words'],
  ['/room', 'Room preview', 'See posters on a wall before you buy'],
  ['/wall', 'Gallery wall builder', 'Arrange a set and save up to 15%'],
  ['/bundle', 'Combo builder', 'Pick 2, 3 or 5 posters for a set price'],
  ['/gift-cards', 'Gift cards', 'From ₹500, delivered by email'],
];

export function Logo() {
  const { settings } = useStore();
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={`${settings.storeName} home`}>
      {settings.logo ? <img src={settings.logo} alt="" className="h-[30px] w-[30px] rounded-[6px] object-cover" /> : <BrandMark size={30} />}
      <span className="text-[1.3rem] font-bold leading-none tracking-[-0.04em]">{settings.storeName}</span>
    </Link>
  );
}

/** Search box with suggestions for posters, categories and collections. */
function SearchForm({ onDone, className, autoFocus }) {
  const s = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const words = q.trim().toLowerCase();
  const suggestions = useMemo(() => {
    if (words.length < 2) return [];
    const products = listed(s).filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(words)).slice(0, 5)
      .map((p) => ({ key: p.id, label: p.name, note: s.categories.find((c) => c.id === p.category)?.name, to: `/product/${p.id}`, item: p }));
    const cats = s.categories.filter((c) => c.name.toLowerCase().includes(words)).slice(0, 2).map((c) => ({ key: c.id, label: c.name, note: 'Category', to: `/shop?category=${c.id}` }));
    const rooms = [...s.collections.rooms, ...s.collections.moods].filter((c) => c.name.toLowerCase().includes(words)).slice(0, 2)
      .map((c) => ({ key: `col-${c.id}`, label: c.name, note: 'Collection', to: `/shop?collection=${c.id}` }));
    return [...products, ...cats, ...rooms];
  }, [s, words]);
  const go = (to) => { navigate(to); setQ(''); setOpen(false); setActive(-1); onDone?.(); };
  const submit = (e) => {
    e.preventDefault();
    if (active >= 0 && suggestions[active]) go(suggestions[active].to);
    else go(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop');
  };
  const onKey = (e) => {
    if (!suggestions.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % suggestions.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1)); }
    if (e.key === 'Escape') setOpen(false);
  };
  const show = open && words.length >= 2;
  return (
    <form role="search" className={className} onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
        <input type="search" className="field !pl-10" placeholder="Search posters" aria-label="Search posters" value={q} autoFocus={autoFocus} role="combobox" aria-expanded={show} aria-controls="search-suggest" aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `sg-${active}` : undefined} onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
        {show && (
          <ul id="search-suggest" role="listbox" className="absolute inset-x-0 top-full z-[65] mt-1.5 overflow-hidden rounded-[10px] border border-line bg-card p-1.5 shadow-pop">
            {suggestions.length ? suggestions.map((x, i) => (
              <li key={x.key} id={`sg-${i}`} role="option" aria-selected={i === active}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(x.to)} className={`flex w-full cursor-pointer items-center gap-3 rounded-[6px] px-2 py-1.5 text-left text-sm ${i === active ? 'bg-elevated' : 'hover:bg-elevated'}`}>
                  {x.item ? <span className="w-7 shrink-0"><Poster item={x.item} /></span> : <Search size={14} className="mx-1.5 shrink-0 text-faint" />}
                  <span className="min-w-0 grow truncate font-medium">{x.label}</span><span className="shrink-0 text-xs text-faint">{x.note}</span>
                </button>
              </li>
            )) : <li className="px-3 py-2 text-sm text-muted">No matches. Press Enter to search all posters.</li>}
          </ul>
        )}
      </div>
    </form>
  );
}

function Announcement() {
  const s = useStore();
  const list = s.announcements.filter((a) => a.active);
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce || list.length < 2) return undefined;
    const t = setInterval(() => setI((n) => n + 1), 4500);
    return () => clearInterval(t);
  }, [reduce, list.length]);
  if (!list.length) return null;
  const { text, to, id } = list[i % list.length];
  return (
    <div className="announce">
      <div className="wrap flex h-8 items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: EASE }} className="truncate">
            {to ? <Link to={to} className="hover:underline">{text}</Link> : text}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Hover menu that closes after a choice even though the pointer is still over it. */
function HoverMenu({ label, children, wide }) {
  const { search, pathname } = useLocation();
  const [closed, setClosed] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    setClosed(true);
    if (root.current?.contains(document.activeElement)) document.activeElement.blur();
  }, [search, pathname]);
  return (
    <div ref={root} className={`menu-root flex h-full items-center ${wide ? '' : 'relative'} ${closed ? 'menu-closed' : ''}`} onMouseLeave={() => setClosed(false)} onFocus={() => setClosed(false)}>
      <button type="button" className="nav-link cursor-pointer" aria-haspopup="true" onClick={() => setClosed(false)}>{label} <ChevronDown size={14} /></button>
      {children}
    </div>
  );
}

function Notifications() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const list = noticesFor(s).slice(0, 12);
  const unread = list.filter((n) => n.at > s.seenAt).length;
  const ref = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away); window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [open]);
  const toggle = () => { setOpen((v) => !v); if (!open && unread) markNoticesSeen(); };
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="icon-btn" onClick={toggle} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}>
        <Bell size={20} />{unread > 0 && <span className="count">{unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.18 }}
            className="absolute right-0 top-full z-[66] mt-1 w-[min(92vw,22rem)] rounded-[10px] border border-line bg-card shadow-pop">
            <p className="flex items-center justify-between border-b border-line px-4 py-3 text-sm font-semibold">Notifications<span className="text-xs font-normal text-faint">Demo, not sent</span></p>
            {list.length ? (
              <ul className="scroll-thin max-h-80 overflow-y-auto">
                {list.map((n) => {
                  const body = <><span className="block text-sm font-semibold">{n.title}</span><span className="block text-sm text-ink-2">{n.body}</span><span className="t-caption text-faint">{formatDateTime(n.at)}</span></>;
                  return <li key={n.id} className="border-b border-line last:border-0">{n.to ? <Link to={n.to} className="block px-4 py-3 hover:bg-elevated">{body}</Link> : <div className="px-4 py-3">{body}</div>}</li>;
                })}
              </ul>
            ) : <p className="px-4 py-6 text-center text-sm text-muted">Nothing new yet.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Header() {
  const s = useStore();
  const customer = currentCustomer(s);
  const saved = wishlistOf(s).length;
  const { count } = usePricedCart();
  const { openCart, bump } = useShop();
  const [menu, setMenu] = useState(false);
  const [finding, setFinding] = useState(false);
  const [stuck, setStuck] = useState(false);
  const { pathname, search } = useLocation();
  useEffect(() => { setMenu(false); setFinding(false); }, [pathname, search]);
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <Announcement />
      <header className={`site-header ${stuck ? 'is-stuck' : ''}`}>
        <div className="wrap flex h-[63px] items-center gap-1 lg:gap-8">
          <button type="button" className="icon-btn -ml-2 lg:!hidden" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu}><Menu size={21} /></button>
          <Logo />
          <nav className="hidden h-full items-center gap-6 lg:flex" aria-label="Main">
            <NavLink to="/shop" className="nav-link">Shop all</NavLink>
            <HoverMenu label="Categories" wide>
              <div className="menu mega">
                <div className="wrap grid grid-cols-[3fr_1fr] gap-8">
                  <div className="grid grid-cols-3 gap-2">
                    {s.categories.map((c) => (
                      <Link key={c.id} to={`/shop?category=${c.id}`} className="mega-item">
                        <span className="w-11 shrink-0">{c.image ? <span className="sheet"><img src={c.image} alt="" /></span> : <Poster item={{ art: c.art, name: c.name }} />}</span>
                        <span className="min-w-0"><span className="block text-sm font-semibold leading-tight">{c.name}</span><span className="t-caption text-muted">{c.blurb}</span></span>
                      </Link>
                    ))}
                  </div>
                  <div className="border-l border-line pl-6 text-sm">
                    <p className="mb-2 font-semibold">Shop by room</p>
                    {s.collections.rooms.map((r) => <Link key={r.id} to={`/shop?collection=${r.id}`} className="block py-1 text-ink-2 hover:text-primary">{r.name}</Link>)}
                  </div>
                </div>
              </div>
            </HoverMenu>
            <HoverMenu label="Create">
              <div className="menu left-0 w-72">
                {TOOLS.map(([to, label, note]) => <Link key={to} to={to} className="menu-item !whitespace-normal"><span className="block font-semibold">{label}</span><span className="t-caption text-muted">{note}</span></Link>)}
              </div>
            </HoverMenu>
            <NavLink to="/offers" className="nav-link">Offers</NavLink>
            <NavLink to="/track" className="nav-link">Track order</NavLink>
          </nav>
          <SearchForm className="header-search ml-auto hidden w-full max-w-60 md:block" />
          <div className="ml-auto flex items-center md:ml-0">
            <button type="button" className="icon-btn md:!hidden" onClick={() => setFinding((v) => !v)} aria-label="Search" aria-expanded={finding}>{finding ? <X size={20} /> : <Search size={20} />}</button>
            <Notifications />
            <div className="menu-root relative hidden sm:block">
              <Link to={customer ? '/account' : '/login'} className="icon-btn" aria-label={customer ? 'Your account' : 'Sign in'}><User size={20} /></Link>
              <div className="menu right-0 w-52">
                {customer ? (
                  <>
                    <p className="px-3 pb-1 pt-2 text-xs text-faint">Signed in as {customer.name.split(' ')[0]}</p>
                    <Link to="/account" className="menu-item">My orders</Link>
                    <Link to="/account/profile" className="menu-item">Profile</Link>
                    <Link to="/account/rewards" className="menu-item">Rewards</Link>
                    <button type="button" className="menu-item" onClick={() => { logout(); toast('You are signed out'); }}>Sign out</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="menu-item">Sign in</Link>
                    <Link to="/register" className="menu-item">Create account</Link>
                    <Link to="/track" className="menu-item">Track an order</Link>
                  </>
                )}
              </div>
            </div>
            <Link to="/wishlist" className="icon-btn hidden sm:inline-flex" aria-label={`Wishlist, ${saved} items`}>
              <Heart size={20} />{saved > 0 && <span className="count">{saved}</span>}
            </Link>
            <button type="button" className="icon-btn -mr-2" onClick={openCart} aria-label={`Cart, ${count} items`}>
              <motion.span key={bump} initial={bump ? { scale: 1.25 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} className="flex"><ShoppingBag size={20} /></motion.span>
              {count > 0 && <span className="count">{count}</span>}
            </button>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {finding && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: EASE }} className="md:hidden">
              <SearchForm className="wrap header-search pb-3 pt-1" autoFocus onDone={() => setFinding(false)} />
            </motion.div>
          )}
        </AnimatePresence>
        <MobileMenu open={menu} onClose={() => setMenu(false)} />
      </header>
      <CartReminder />
    </>
  );
}

function MobileMenu({ open, onClose }) {
  const s = useStore();
  const customer = currentCustomer(s);
  const reduce = useReducedMotion();
  useScrollLock(open);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  const row = 'flex min-h-12 items-center justify-between border-b border-line text-xl font-semibold tracking-[-0.02em]';
  const links = [['/shop', 'Shop all'], ['/offers', 'Offers'], ['/wishlist', 'Wishlist'], ['/track', 'Track order'], [customer ? '/account' : '/login', customer ? 'My account' : 'Sign in or register']];
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] lg:hidden">
          <motion.div variants={overlayVariants} initial="initial" animate="animate" exit="exit" className="overlay-backdrop absolute inset-0" onClick={onClose} />
          <motion.nav aria-label="Mobile" initial={reduce ? { opacity: 0 } : { x: '-100%' }} animate={{ x: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { x: '-100%' }} transition={{ duration: 0.34, ease: EASE }}
            className="sheet-scroll sheet-safe-bottom absolute inset-y-0 left-0 w-[min(92vw,380px)] overflow-y-auto bg-paper px-5 pt-3">
            <div className="flex items-center justify-between"><Logo /><button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close menu" autoFocus><X size={21} /></button></div>
            <SearchForm className="header-search my-4" onDone={onClose} />
            {links.map(([to, label]) => <Link key={label} to={to} className={row} onClick={onClose}>{label}<ArrowRight size={18} className="text-faint" /></Link>)}
            <p className="eyebrow mb-2 mt-6">Create</p>
            {TOOLS.map(([to, label]) => <Link key={to} to={to} className="flex min-h-11 items-center border-b border-line text-[0.95rem] font-medium" onClick={onClose}>{label}</Link>)}
            <p className="eyebrow mb-3 mt-6">Categories</p>
            <div className="grid grid-cols-2 gap-2">
              {s.categories.map((c) => (
                <Link key={c.id} to={`/shop?category=${c.id}`} className="flex min-h-14 items-center gap-2.5 rounded-[6px] border border-line-2 bg-card p-2" onClick={onClose}>
                  <span className="w-7 shrink-0"><Poster item={{ art: c.art, name: c.name }} /></span>
                  <span className="text-[0.8rem] font-semibold leading-tight">{c.name}</span>
                </Link>
              ))}
            </div>
          </motion.nav>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Abandoned-cart reminder: shown once per visit when the cart has sat untouched. */
function CartReminder() {
  const s = useStore();
  const { openCart } = useShop();
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(false);
  const stale = cartIsStale(s) && !dismissed && !['/cart', '/checkout'].includes(pathname);
  const units = s.cart.reduce((a, l) => a + l.qty, 0);
  return (
    <AnimatePresence>
      {stale && (
        <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-b border-line bg-[var(--wall)]">
          <div className="wrap flex flex-wrap items-center gap-3 py-2.5 text-sm">
            <ShoppingBag size={16} className="text-primary" />
            <span className="grow">You left {units} poster{units > 1 ? 's' : ''} in your cart. They’re saved for you.</span>
            <button type="button" className="link cursor-pointer" onClick={() => { openCart(); setDismissed(true); }}>View cart</button>
            <button type="button" className="icon-btn !h-8 !w-8" onClick={() => setDismissed(true)} aria-label="Dismiss reminder"><X size={15} /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function WhatsAppButton() {
  const { settings } = useStore();
  const { pathname } = useLocation();
  if (pathname === '/login' || pathname === '/register') return null;
  const text = encodeURIComponent(`Hi ${settings.storeName}, I have a question about a poster.`);
  return (
    <a href={`https://wa.me/${settings.whatsapp}?text=${text}`} target="_blank" rel="noreferrer" title="Opens WhatsApp with the store's demo number"
      className="fixed bottom-4 right-4 z-[55] flex h-12 items-center gap-2 rounded-full bg-[#2F5D46] pl-3.5 pr-4 text-sm font-semibold text-white shadow-lift transition-transform hover:-translate-y-0.5">
      <MessageCircle size={19} /><span className="hidden sm:inline">Chat with us</span>
    </a>
  );
}

export function Footer() {
  const { settings } = useStore();
  const col = (title, links) => (
    <div>
      <p className="mb-4 font-semibold">{title}</p>
      <ul className="space-y-2.5 text-sm text-[#CFC6B7]">
        {links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}
      </ul>
    </div>
  );
  return (
    <footer className="site-footer mt-auto">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-14 md:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_1.4fr] lg:py-16">
        <div className="col-span-2 md:col-span-3 lg:col-span-1">
          <div className="flex items-center gap-2">{settings.logo ? <img src={settings.logo} alt="" className="h-[30px] w-[30px] rounded-[6px] object-cover" /> : <BrandMark size={30} />}<span className="text-xl font-bold tracking-[-0.04em]">{settings.storeName}</span></div>
          <p className="mt-4 max-w-xs text-sm text-[#CFC6B7]">{settings.tagline}</p>
        </div>
        {col('Shop', [['All posters', '/shop'], ['New arrivals', '/shop?sort=newest'], ['Offers', '/offers'], ['Gift cards', '/gift-cards'], ['Compare', '/compare']])}
        {col('Create', TOOLS.slice(0, 4).map(([to, label]) => [label, to]))}
        {col('Help', [['Contact us', '/contact'], ['FAQ', '/faq'], ['Track order', '/track'], ['Sizes and paper', '/help#sizes']])}
        {col('Policies', [['Shipping', '/shipping-policy'], ['Cancellation and refunds', '/refund-policy'], ['Privacy', '/privacy'], ['Terms', '/terms']])}
        <div className="text-sm text-[#CFC6B7]">
          <p className="mb-4 font-semibold text-white">Contact</p>
          <p className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0" />{settings.address}</p>
          <a href={`tel:${settings.phone.replace(/\s/g, '')}`} className="mt-3 flex items-center gap-2 hover:text-white"><Phone size={16} />{settings.phone}</a>
          <a href={`mailto:${settings.email}`} className="mt-3 flex items-center gap-2 break-all hover:text-white"><Mail size={16} className="shrink-0" />{settings.email}</a>
          <p className="mt-3">{settings.hours}</p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-[#A89F90]">
          <p>© {new Date().getFullYear()} {settings.storeName}. Demo store: payments, emails, SMS and WhatsApp are simulated, and reviews are sample content.</p>
          {HAS_ADMIN && <a href="./admin.html" className="hover:text-white">Store admin</a>}
        </div>
      </div>
    </footer>
  );
}
