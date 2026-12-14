/** Shopping pieces: shared cart/quick-view UI state, product card, quick view, cart drawer, coupon, gift and compare. */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Columns3, Eye, Gift, Heart, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { EASE, overlayVariants } from '../../lib/motion';
import { useScrollLock } from '../../lib/scrollLock';
import { cn, inr } from '../../lib/utils';
import { addManyToCart, addToCart, applyGiftCard, maxQtyFor, priceState, removeLine, setCoupon, setGift, setLineQty, toggleCompare, toggleWishlist, useStore, wishlistOf } from '../lib/db';
import { SIZES, WRAPS, discountPct, materialOf, stockFor, variantPrice } from '../lib/pricing';
import { inStockSizes, ratingOf, recommend } from '../lib/catalog';
import { Poster, Price, QtyStepper, lineArt, toast, Totals, totalsOf } from './ui';
import { Stars } from './design';
import { Stagger } from './fx';

const ShopContext = createContext(null);
export const useShop = () => useContext(ShopContext);

export function usePricedCart() {
  const s = useStore();
  return useMemo(() => priceState(s), [s]);
}

export function ShopProvider({ children }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [quickId, setQuickId] = useState(null);
  const [bump, setBump] = useState(0);
  const { pathname } = useLocation();

  useEffect(() => { setCartOpen(false); setQuickId(null); }, [pathname]);

  const value = useMemo(() => {
    const done = (result, open, message) => {
      if (!result.ok) { toast(result.error, 'info'); return false; }
      setBump((n) => n + 1);
      setQuickId(null);
      if (result.limited) toast(`Only ${result.added} more in stock, so we added ${result.added}.`, 'info');
      else if (message) toast(message);
      if (open) setCartOpen(true);
      return true;
    };
    return {
      bump,
      openCart: () => setCartOpen(true),
      openQuickView: setQuickId,
      /** Adds and reports back; opens the drawer unless told not to. */
      add: (entry, { open = true } = {}) => done(addToCart(entry), open),
      addMany: (entries, { open = true, message } = {}) => done(addManyToCart(entries), open, message),
    };
  }, [bump]);

  return (
    <ShopContext.Provider value={value}>
      {children}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <QuickView id={quickId} onClose={() => setQuickId(null)} />
      <CompareBar />
    </ShopContext.Provider>
  );
}

export function WishButton({ product, className }) {
  const s = useStore();
  const saved = wishlistOf(s).includes(product.id);
  return (
    <button
      type="button"
      className={cn('icon-btn bg-card/95 hover:!bg-card', saved && 'text-primary', className)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      onClick={() => toast(toggleWishlist(product.id) ? 'Saved to your wishlist' : 'Removed from your wishlist')}
    >
      <motion.span key={String(saved)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="flex">
        <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
      </motion.span>
    </button>
  );
}

export function CompareToggle({ product, className, label = false }) {
  const s = useStore();
  const on = s.compare.includes(product.id);
  const flip = () => { const r = toggleCompare(product.id); if (!r.ok) toast(r.error, 'info'); };
  return (
    <button type="button" onClick={flip} aria-pressed={on} aria-label={on ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
      className={cn('inline-flex cursor-pointer items-center gap-1.5 text-[0.8rem] font-medium', on ? 'text-primary' : 'text-muted hover:text-ink', className)}>
      <Columns3 size={14} />{label && (on ? 'Comparing' : 'Compare')}
    </button>
  );
}

export function ProductCard({ product, layout = 'grid' }) {
  const s = useStore();
  const { add, openQuickView } = useShop();
  const category = s.categories.find((c) => c.id === product.category);
  const rating = ratingOf(s, product.id);
  const soldOut = product.stock <= 0;
  const off = discountPct(product.price, product.mrp);
  const url = `/product/${product.id}`;
  const size = inStockSizes(product)[0] || 'A4';
  const quickAdd = () => add({ productId: product.id, size });

  if (layout === 'list') {
    return (
      <article className="pcard grid grid-cols-[7rem_minmax(0,1fr)] gap-4 border-b border-line pb-5 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center">
        <Link to={url} className="tile !p-[12%]" aria-label={product.name}><Poster item={product} /></Link>
        <div className="min-w-0">
          <p className="text-[0.8rem] text-faint">{category?.name}</p>
          <h3 className="mt-0.5 text-lg font-medium leading-snug"><Link to={url} className="hover:text-primary">{product.name}</Link></h3>
          {rating.count > 0 && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Stars value={rating.avg} size={12} />{rating.avg} ({rating.count})</p>}
          <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{product.description}</p>
          <Price price={product.price} mrp={product.mrp} className="mt-2" />
          <div className="mt-2 flex items-center gap-4"><CompareToggle product={product} label /><span className={cn('text-xs font-medium', soldOut ? 'text-danger' : product.stock <= 5 ? 'text-warning' : 'text-success')}>{soldOut ? 'Sold out' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}</span></div>
        </div>
        <div className="col-span-2 flex gap-2 sm:col-span-1 sm:flex-col">
          {product.customisable
            ? <Link to={url} className="btn-x btn-ink grow !min-h-10 text-sm">Personalise</Link>
            : <button type="button" className="btn-x btn-ink grow !min-h-10 text-sm" disabled={soldOut} onClick={quickAdd}>{soldOut ? 'Sold out' : 'Add to cart'}</button>}
          <div className="flex gap-2">
            <WishButton product={product} className="border border-line-2" />
            <button type="button" className="icon-btn border border-line-2" onClick={() => openQuickView(product.id)} aria-label={`Quick view ${product.name}`}><Eye size={16} /></button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="pcard flex min-w-0 flex-col">
      <div className="relative">
        <Link to={url} className="tile" aria-label={product.name}>
          <Poster item={product} />
        </Link>
        {off > 0 && <span className="off-badge" aria-hidden="true">−{off}%</span>}
        {product.isNew && !off && <span className="off-badge" aria-hidden="true">New</span>}
        <WishButton product={product} className="absolute right-2 top-2 z-[2] !h-10 !w-10" />
        {(soldOut || product.stock <= 5) && <span className="stock-tag">{soldOut ? 'Sold out' : `Only ${product.stock} left`}</span>}
        <div className="pcard-actions">
          {product.customisable
            ? <Link to={url} className="btn-x btn-ink grow !min-h-11 text-sm">Personalise</Link>
            : <button type="button" className="btn-x btn-ink grow !min-h-11 text-sm" disabled={soldOut} onClick={quickAdd}>{soldOut ? 'Sold out' : 'Add to cart'}</button>}
          <button type="button" className="icon-btn bg-card hover:!bg-card" onClick={() => openQuickView(product.id)} aria-label={`Quick view ${product.name}`}><Eye size={17} /></button>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="truncate text-[0.8rem] text-faint">{category?.name}</p>
        <CompareToggle product={product} />
      </div>
      <h3 className="mt-0.5 text-base leading-snug !tracking-[-0.015em]"><Link to={url} className="hover:text-primary">{product.name}</Link></h3>
      {rating.count > 0 && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><Stars value={rating.avg} size={11} />{rating.avg}</p>}
      <Price price={product.price} mrp={product.mrp} className="mt-1" />
      {/* Touch screens have no hover, so the actions sit under the card. */}
      <div className="mt-auto hidden gap-2 pt-2.5 [@media(hover:none)]:flex">
        {product.customisable
          ? <Link to={url} className="flex grow items-center justify-center rounded-[6px] border border-ink text-sm font-semibold">Personalise</Link>
          : <Button variant="outline" size="sm" className="grow !border-ink !bg-transparent" disabled={soldOut} onClick={quickAdd}><ShoppingBag size={15} />{soldOut ? 'Sold out' : 'Add'}</Button>}
        <button type="button" className="icon-btn border border-line-2" onClick={() => openQuickView(product.id)} aria-label={`Quick view ${product.name}`}><Eye size={16} /></button>
      </div>
    </article>
  );
}

export const ProductGrid = ({ products, cols = 4 }) => (
  <Stagger className={cn('grid-products', cols === 4 && 'cols-4')}>{products.map((p) => <ProductCard key={p.id} product={p} />)}</Stagger>
);

function QuickView({ id, onClose }) {
  const s = useStore();
  const { add } = useShop();
  const product = s.products.find((p) => p.id === id);
  const [size, setSize] = useState('A4');
  const [last, setLast] = useState(null);
  // Keep showing the last product while the dialog animates out.
  useEffect(() => { if (product) { setLast(product); } }, [product]);
  useEffect(() => { if (product) setSize(inStockSizes(product)[0] || 'A4'); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = product || last;
  if (!p) return null;
  const { price, mrp } = variantPrice(p, size);
  const rating = ratingOf(s, p.id);
  const left = stockFor(p, size);
  return (
    <Dialog open={!!product} onClose={onClose} title={p.name} size="lg">
      <div className="grid gap-6 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="tile mx-auto w-full max-w-[260px]"><Poster item={p} /></div>
        <div className="flex flex-col gap-4">
          <Price price={price} mrp={mrp} size="lg" />
          {rating.count > 0 && <p className="flex items-center gap-2 text-sm text-muted"><Stars value={rating.avg} />{rating.avg} from {rating.count} reviews</p>}
          <p className="t-body text-ink-2">{p.description}</p>
          <div>
            <p className="label">Size</p>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Size">
              {SIZES.filter((x) => (p.sizes || []).includes(x.id)).map((x) => <button type="button" key={x.id} role="radio" aria-checked={size === x.id} disabled={!stockFor(p, x.id)} className="option items-center !px-2 text-sm font-semibold disabled:opacity-40" onClick={() => setSize(x.id)}>{x.id}</button>)}
            </div>
            <p className={cn('t-caption mt-2', left ? 'text-muted' : 'text-danger')}>{left ? `${left} in stock in ${size}` : `Sold out in ${size}`}</p>
          </div>
          {p.customisable
            ? <Link to={`/product/${p.id}`} onClick={onClose} className="btn-x btn-red">Add your details</Link>
            : <Button size="lg" disabled={!left} onClick={() => add({ productId: p.id, size })}>{left ? 'Add to cart' : 'Sold out'}</Button>}
          <div className="flex items-center justify-between">
            <Link to={`/product/${p.id}`} onClick={onClose} className="link text-sm">View full details</Link>
            <CompareToggle product={p} label />
          </div>
        </div>
      </div>
    </Dialog>
  );
}

export function CartLines({ items, compact }) {
  const s = useStore();
  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {items.map((i) => (
          <motion.li key={i.key} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ duration: 0.25, ease: EASE }} className="flex gap-4 py-4">
            <Link to={i.design ? '/create' : `/product/${i.productId}`} className={cn('shrink-0 self-start', compact ? 'w-16' : 'w-20 sm:w-24')}><Poster item={lineArt(s, i)} /></Link>
            <div className="min-w-0 grow">
              <div className="flex justify-between gap-3">
                <Link to={i.design ? '/create' : `/product/${i.productId}`} className="font-semibold leading-snug hover:text-primary">{i.product.name}</Link>
                <span className="tnum shrink-0 font-semibold">{inr(i.total)}</span>
              </div>
              <p className="t-caption mt-0.5 text-muted">{i.size} · {materialOf(i.material).label}{i.combo && ' · In your combo'}</p>
              {i.custom && <p className="t-caption text-muted">“{i.custom}”</p>}
              {i.design && <p className="t-caption text-muted">“{i.design.text}”</p>}
              <div className="mt-2 flex items-center justify-between gap-2">
                <QtyStepper value={i.qty} max={maxQtyFor(s, i)} onChange={(qty) => setLineQty(i.key, qty)} label={`Quantity of ${i.product.name}`} />
                <button type="button" className="icon-btn text-faint hover:!text-danger" onClick={() => removeLine(i.key)} aria-label={`Remove ${i.product.name}`}><Trash2 size={16} /></button>
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/** Not a <form>: this box also sits inside the checkout form. */
function CodeBox({ applied, error, onApply, onRemove, placeholder, hint }) {
  const [code, setCode] = useState('');
  const apply = () => { if (code.trim()) { onApply(code); setCode(''); } };
  return (
    <div>
      {applied ? (
        <div className={cn('flex items-center justify-between gap-3 rounded-[6px] border border-dashed px-3 py-1', error ? 'border-danger' : 'border-success')}>
          <p className="flex items-center gap-2 text-sm font-semibold"><Tag size={15} />{applied}{!error && <span className="font-medium text-success">applied</span>}</p>
          <button type="button" className="link min-h-10 cursor-pointer text-sm" onClick={onRemove}>Remove</button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input className="field uppercase placeholder:normal-case" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} placeholder={placeholder} aria-label={placeholder} />
          <Button variant="outline" size="lg" className="!h-11" type="button" onClick={apply}>Apply</Button>
        </div>
      )}
      {error && <p className="t-caption mt-1.5 text-danger" role="alert">{error}</p>}
      {!applied && hint}
    </div>
  );
}

export function CouponBox({ priced }) {
  const s = useStore();
  return <CodeBox applied={s.coupon} error={priced.couponError} onApply={setCoupon} onRemove={() => setCoupon('')} placeholder="Coupon code"
    hint={<p className="t-caption mt-1.5 text-faint">Try WELCOME10, or see all codes on <Link to="/offers" className="link">Offers</Link>.</p>} />;
}

export function GiftCardBox() {
  const s = useStore();
  const [error, setError] = useState('');
  const card = s.giftCards.find((g) => g.code === s.giftCardCode);
  return <CodeBox applied={card && `${card.code} · ${inr(card.balance)} left`} error={error} placeholder="Gift card code"
    onApply={(code) => { const r = applyGiftCard(code); setError(r.ok ? '' : r.error); }} onRemove={() => setGift({ giftCardCode: '' })}
    hint={<p className="t-caption mt-1.5 text-faint">Demo card: GIFT-DEMO-500. <Link to="/gift-cards" className="link">Buy a gift card</Link></p>} />;
}

export function GiftOptions() {
  const s = useStore();
  const [open, setOpen] = useState(!!(s.wrap || s.giftMessage));
  return (
    <div>
      <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={open} onChange={(e) => { setOpen(e.target.checked); if (!e.target.checked) setGift({ wrap: '', giftMessage: '' }); }} />
        <Gift size={16} />This is a gift
      </label>
      {open && (
        <div className="mt-3 space-y-3">
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Gift packaging">
            {WRAPS.map((w) => (
              <button type="button" key={w.id || 'none'} role="radio" aria-checked={s.wrap === w.id} className="option" onClick={() => setGift({ wrap: w.id })}>
                <span className="flex justify-between text-sm font-semibold">{w.label}<span className="tnum">{w.fee ? inr(w.fee) : 'Free'}</span></span><span className="t-caption text-muted">{w.note}</span>
              </button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="gift-msg">Gift message (printed on a card, no prices included)</label>
            <textarea id="gift-msg" className="field !h-auto py-2" rows={2} maxLength={160} value={s.giftMessage} onChange={(e) => setGift({ giftMessage: e.target.value })} placeholder="Happy housewarming! Love, Riya" />
            <p className="t-caption mt-1 text-right text-faint">{s.giftMessage.length}/160</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function DeliveryMeter({ priced }) {
  const net = priced.subtotal - priced.discount;
  const left = priced.freeAt - net;
  const free = priced.delivery === 0;
  return (
    <div>
      <p className="t-caption font-medium">{free ? 'Your delivery is free.' : `Add ${inr(left)} more for free delivery.`}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-elevated">
        <motion.div className="h-full origin-left bg-primary" initial={false} animate={{ scaleX: free ? 1 : Math.max(0.04, net / priced.freeAt) }} transition={{ duration: 0.5, ease: EASE }} />
      </div>
    </div>
  );
}

export function CartSuggestions({ priced, count = 3 }) {
  const s = useStore();
  const { add } = useShop();
  const picks = recommend(s, priced.items.map((i) => i.productId), count);
  if (!picks.length) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Goes well with your posters</p>
      <ul className="space-y-2">
        {picks.map((p) => (
          <li key={p.id} className="flex items-center gap-3 text-sm">
            <Link to={`/product/${p.id}`} className="w-10 shrink-0"><Poster item={p} /></Link>
            <span className="min-w-0 grow"><Link to={`/product/${p.id}`} className="block truncate font-medium hover:text-primary">{p.name}</Link><span className="tnum text-muted">{inr(p.price)}</span></span>
            {!p.customisable && <Button size="sm" variant="outline" onClick={() => add({ productId: p.id, size: inStockSizes(p)[0] }, { open: false }) && toast(`${p.name} added`)}>Add</Button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartDrawer({ open, onClose }) {
  const priced = usePricedCart();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  useScrollLock(open);
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.({ preventScroll: true }); };
  }, [open, onClose]);

  const go = (to) => { onClose(); navigate(to); };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div variants={overlayVariants} initial="initial" animate="animate" exit="exit" className="overlay-backdrop absolute inset-0" onClick={onClose} />
          <motion.aside
            role="dialog" aria-modal="true" aria-label="Shopping cart"
            initial={reduce ? { opacity: 0 } : { x: '100%' }} animate={{ x: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.34, ease: EASE }}
            className="absolute inset-y-0 right-0 flex w-full max-w-[420px] flex-col bg-card shadow-pop"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="t-section">Your cart <span className="text-faint">({priced.count})</span></h2>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close cart" autoFocus><X size={19} /></button>
            </div>
            {priced.items.length === 0 ? (
              <EmptyState icon={ShoppingBag} title="Your cart is empty" sub="Posters you add will appear here." action={<Button onClick={() => go('/shop')}>Browse posters</Button>} />
            ) : (
              <>
                <div className="sheet-scroll scroll-thin min-h-0 grow overflow-y-auto px-5">
                  <CartLines items={priced.items} compact />
                  <div className="border-t border-line py-4"><CartSuggestions priced={priced} count={2} /></div>
                </div>
                <div className="sheet-footer-safe space-y-3 border-t border-line bg-paper px-5 pt-4">
                  <DeliveryMeter priced={priced} />
                  <Totals {...totalsOf(priced)} />
                  <Button size="lg" className="w-full" onClick={() => go('/checkout')}>Checkout</Button>
                  <button type="button" className="link block w-full cursor-pointer py-1 text-center text-sm" onClick={() => go('/cart')}>View cart, gift options and coupons</button>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Floating tray listing posters picked for comparison. */
function CompareBar() {
  const s = useStore();
  const { pathname } = useLocation();
  const items = s.compare.map((id) => s.products.find((p) => p.id === id)).filter(Boolean);
  const show = items.length > 0 && pathname !== '/compare' && !pathname.startsWith('/login') && !pathname.startsWith('/register');
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}
          className="fixed bottom-4 left-1/2 z-[60] flex w-[min(94vw,460px)] -translate-x-1/2 items-center gap-3 rounded-[10px] bg-[var(--charcoal)] p-2.5 pl-3 text-[#FFFCF7] shadow-pop">
          <div className="flex gap-1.5">{items.map((p) => <span key={p.id} className="w-8"><Poster item={p} /></span>)}</div>
          <p className="grow text-sm">{items.length} of 3 to compare</p>
          <button type="button" className="cursor-pointer px-2 text-sm text-[#CFC6B7] hover:text-white" onClick={() => items.forEach((p) => toggleCompare(p.id))}>Clear</button>
          <Link to="/compare" className="btn-x btn-cream !min-h-9 !px-4 text-sm">Compare</Link>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
