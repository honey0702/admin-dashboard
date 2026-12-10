import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, Minus, X, Trash2, Banknote, Smartphone, CreditCard, ReceiptText, Sparkles, CircleCheck,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn, inr, num } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { inventoryView, posterOffer, configuredDiscountOffer, discountRuleOffer, POSTER_PROMOTIONS } from '../lib/finance';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { EmptyState } from '../components/ui/empty-state';
import { Tabs } from '../components/ui/tabs';
import { EASE } from '../lib/motion';
import { CsvImport } from '../components/CsvImport';
import { useScrollLock } from '../lib/scrollLock';
import { useMediaQuery, COMPACT_QUERY } from '../hooks/useMediaQuery';
import './NewSale.css';

const PAYMENTS = [
  { id: 'Cash', icon: Banknote },
  { id: 'UPI', icon: Smartphone },
  { id: 'Other', icon: CreditCard },
];

/** Designs rendered per chunk on compact screens (300+ cards at once is slow on phones). */
const CHUNK = 24;

export default function NewSale() {
  const { state, addSale, pushToast } = useApp();
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState([]); // { designId, design snapshot fields, qty }
  const cartRef = useRef(cart);
  const [selectedPromotionCode, setSelectedPromotionCode] = useState(null);
  const [dismissedPromotionQty, setDismissedPromotionQty] = useState(null);
  const [payment, setPayment] = useState(() => (state.settings.defaultPayment || 'UPI'));
  const [note, setNote] = useState('');
  const [justSaved, setJustSaved] = useState(null);
  const searchRef = useRef(null);
  const isCompact = useMediaQuery(COMPACT_QUERY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [chunk, setChunk] = useState({ key: '', count: CHUNK });
  const sheetOpenNow = sheetOpen && isCompact;
  useScrollLock(sheetOpenNow);

  useEffect(() => {
    if (!sheetOpenNow) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSheetOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpenNow]);

  const inv =useMemo(() => inventoryView(state.designs, state.sales), [state.designs, state.sales]);
  const stockById = useMemo(() => new Map(inv.map((d) => [d.id, d])), [inv]);

  // Ctrl/Cmd + K focuses the design search
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        // let the global palette win; only plain typing focuses search
        return;
      }
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedFilter = selectedOnly && isCompact && cart.length > 0;
  const cartIds = useMemo(() => new Set(cart.map((l) => l.designId)), [cart]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inv.filter((d) => {
      if (d.archived) return false;
      if (selectedFilter && !cartIds.has(d.id)) return false;
      if (category !== 'All' && d.category !== category) return false;
      if (!q) return true;
      return [d.id, d.name, d.category].join(' ').toLowerCase().includes(q);
    });
  }, [inv, query, category, selectedFilter, cartIds]);

  // A fresh chunk whenever the filters change (derived: the stored count only applies to its filter key).
  const filterKey = `${query}\u0000${category}\u0000${selectedFilter}`;
  const visibleCount = chunk.key === filterKey ? chunk.count : CHUNK;
  const loadMore = () => setChunk({ key: filterKey, count: visibleCount + CHUNK });
  const shown = isCompact ? filtered.slice(0, visibleCount) : filtered;

  const categories = useMemo(() => ['All', ...state.categories], [state.categories]);

  const paidPosters = cart.reduce((a, l) => a + l.qty, 0);
  const paidGross = cart.reduce((a, l) => a + l.qty * l.unitPrice, 0);
  const offer = posterOffer(cart.map((line) => ({
    ...line,
    remaining: stockById.get(line.designId)?.remaining ?? 0,
  })));
  const ruleLines = cart.map((line) => ({ ...line, remaining: stockById.get(line.designId)?.remaining ?? 0 }));
  const configuredOffer = configuredDiscountOffer(ruleLines, state.rules);
  useEffect(() => {
    const matchingPromotion = POSTER_PROMOTIONS.find((promotion) => promotion.quantity === paidPosters);
    const defaultPromotion = matchingPromotion && offer.available
      ? matchingPromotion.id
      : configuredOffer.rule?.id || null;
    setSelectedPromotionCode(defaultPromotion);
    setDismissedPromotionQty(null);
  }, [paidPosters, state.rules, offer.rule?.id, offer.available, configuredOffer.rule?.id]);

  const discountSelected = Boolean(offer.rule && offer.available && selectedPromotionCode === offer.rule.id
    && dismissedPromotionQty !== paidPosters);
  const selectedCustomRule = state.rules.find((rule) => rule.id === selectedPromotionCode);
  const selectedCustomOffer = selectedCustomRule ? discountRuleOffer(ruleLines, selectedCustomRule) : null;
  const customDiscountSelected = Boolean(selectedCustomOffer?.eligible && selectedCustomOffer.available);
  const appliedOffer = discountSelected ? offer : customDiscountSelected ? selectedCustomOffer : { freeQty: 0, discount: 0, freeLines: [] };
  const posters = paidPosters + appliedOffer.freeQty;
  const effectiveDiscount = appliedOffer.discount;
  const gross = paidGross + (appliedOffer.freeQty > 0 ? appliedOffer.discount : 0);
  const net = gross - effectiveDiscount;
  const inventoryCost = cart.reduce((sum, line) => {
    const freeQty = appliedOffer.freeLines.find((free) => free.designId === line.designId)?.qty || 0;
    return sum + (line.qty + freeQty) * Number(line.unitCost || 0);
  }, 0);
  const grossProfit = net - inventoryCost;

  // Short offer hint for the mobile summary bar (display only; the offer logic above is unchanged).
  const eligiblePromotion = offer.available ? POSTER_PROMOTIONS.find((p) => p.id === offer.rule?.id) : null;
  const nextPromotion = POSTER_PROMOTIONS.filter((p) => p.quantity > paidPosters).sort((a, b) => a.quantity - b.quantity)[0];
  const offerHint = effectiveDiscount > 0
    ? `Offer applied · −${inr(effectiveDiscount)}`
    : eligiblePromotion
      ? `Buy ${eligiblePromotion.buy} Get ${eligiblePromotion.free} Free available`
      : nextPromotion
        ? `Add ${nextPromotion.quantity - paidPosters} more to unlock Buy ${nextPromotion.buy} Get ${nextPromotion.free} Free`
        : null;

  const commitCart = (nextCart) => {
    cartRef.current = nextCart;
    setCart(nextCart);
  };

  const notifyStockLimit = (designId, stock) => {
    if (stock <= 0) {
      pushToast('error', 'Out of stock', `${designId} has no available copies.`);
      return;
    }
    pushToast('error', `Only ${stock} of ${designId} left`, 'The full stock is already in this bill.');
  };

  const addToCart = (design) => {
    const stock = stockById.get(design.id)?.remaining ?? 0;
    if (stock <= 0) {
      notifyStockLimit(design.id, stock);
      return;
    }
    const currentCart = cartRef.current;
    const current = currentCart.find((l) => l.designId === design.id)?.qty || 0;
    if (current >= stock) {
      notifyStockLimit(design.id, stock);
      return;
    }
    const line = currentCart.find((l) => l.designId === design.id);
    const nextCart = line
      ? currentCart.map((l) => (l.designId === design.id ? { ...l, qty: Math.min(l.qty + 1, stock) } : l))
      : [...currentCart, { designId: design.id, name: design.name, category: design.category, unitPrice: design.price, unitCost: stockById.get(design.id)?.unitCost || 0, qty: 1 }];
    commitCart(nextCart);
  };

  const setQty = (designId, qty) => {
    const stock = stockById.get(designId)?.remaining ?? 0;
    const currentCart = cartRef.current;
    const currentQty = currentCart.find((line) => line.designId === designId)?.qty || 0;
    if (qty > currentQty && qty > stock) {
      notifyStockLimit(designId, stock);
      return;
    }
    const clamped = Math.max(0, Math.min(stock, qty));
    const nextCart = clamped === 0
      ? currentCart.filter((l) => l.designId !== designId)
      : currentCart.map((l) => (l.designId === designId ? { ...l, qty: clamped } : l));
    commitCart(nextCart);
  };

  const removeLine = (designId) => commitCart(cartRef.current.filter((l) => l.designId !== designId));
  const clearCart = () => { commitCart([]); setNote(''); };

  const importSaleLines = async (rows) => {
    const next = new Map(cartRef.current.map((line) => [line.designId, { ...line }]));
    for (const row of rows) {
      const existing = next.get(row.designId);
      const design = stockById.get(row.designId);
      if (!design) { pushToast('warning', 'Design unavailable', `${row.designId} is not in the active catalogue.`); return false; }
      const qty = (existing?.qty || 0) + row.qty;
      if (qty > design.remaining) { pushToast('warning', 'Not enough stock', `${row.designId} has ${design.remaining} copies in stock; the bill would need ${qty}.`); return false; }
      next.set(row.designId, existing ? { ...existing, qty } : {
        designId: design.id, name: design.name, category: design.category,
        unitPrice: design.price, unitCost: design.unitCost || 0, qty,
      });
    }
    const nextCart = [...next.values()];
    commitCart(nextCart);
    pushToast('success', 'Bill filled from CSV', `${rows.length} design rows added to the current sale.`);
    return true;
  };

  const completeSale = async () => {
    if (!cart.length || savingRef.current) return;
    savingRef.current = true; setSaving(true);
    let sale;
    try {
      sale = await addSale({ lines: cart, payment, note: note.trim(), promotionCode: discountSelected ? offer.rule.id : customDiscountSelected ? selectedCustomRule.id : null });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    if (!sale) return;
    setJustSaved(sale.id);
    clearCart();
    setSheetOpen(false);
    setSelectedOnly(false);
    pushToast('success', `Sale ${sale.id} recorded`, `${posters} poster${posters === 1 ? '' : 's'} · ${inr(net)} · ${payment}`);
    window.setTimeout(() => setJustSaved(null), 3500);
  };

  return (
    <div className={cn('new-sale-page grid grid-cols-1 items-start gap-6 pb-4 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:gap-8', posters > 0 && 'has-sale-bar')}>
      <section className="min-w-0" aria-label="Poster catalogue">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <p className="label mb-1">Point of sale</p>
            <h2 className="font-display text-[1.55rem] font-medium leading-tight tracking-tight text-ink">Poster catalogue</h2>
            <p className="mt-1 text-[0.78rem] text-muted">Select a design to add it to the customer&apos;s bill.</p>
          </div>
          <CsvImport
            title="Fill sale from CSV"
            description="Import design quantities into the current bill. Review the cart and use Complete Sale to apply eligible poster offers."
            templateName="poster-sale-lines-template.csv"
            headers={['Design ID', 'Quantity']}
            example={['D001', 2]}
            normalizeRow={(row) => {
              const designId = String(row.designid || row.designcode || row.code || '').trim().toUpperCase();
              const qty = Number(row.quantity || row.qty);
              if (!designId) throw new Error('Design ID is required.');
              if (!Number.isInteger(qty) || qty < 1) throw new Error('Quantity must be a whole number greater than zero.');
              if (!stockById.has(designId) || stockById.get(designId).archived) throw new Error(`Unknown active design ${designId}.`);
              return { designId, qty };
            }}
            onImport={importSaleLines}
          />
        </div>

        <div className="new-sale-toolbar card mb-5 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search size={16} strokeWidth={1.8} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search designs by name or ID"
                className="field new-sale-search h-12 pl-11 pr-10 text-[0.9rem]"
                aria-label="Search designs"
                autoFocus
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ink" aria-label="Clear search">
                  <X size={16} />
                </button>
              )}
            </div>
            {isCompact ? (
              <div className="flex min-w-0 shrink-0 items-center justify-between gap-2">
                <span className="text-[0.72rem] text-muted"><span className="tnum font-semibold text-ink">{filtered.length}</span> designs</span>
                <button
                  type="button"
                  className={cn('chip', selectedFilter && 'chip-active')}
                  aria-pressed={selectedFilter}
                  disabled={cart.length === 0}
                  onClick={() => setSelectedOnly((v) => !v)}
                >
                  Selected ({cart.length})
                </button>
              </div>
            ) : (
              <span className="shrink-0 text-[0.72rem] text-muted"><span className="tnum font-semibold text-ink">{filtered.length}</span> designs</span>
            )}
          </div>
          <Tabs id="sale-category" aria-label="Filter by category" className="new-sale-categories mt-4" value={category} onChange={setCategory} tabs={categories.map((c) => ({ id: c, label: c }))} />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 2xl:grid-cols-4">
          {shown.map((d, cardIndex) => {
            const inCart = cart.find((l) => l.designId === d.id)?.qty || 0;
            const soldOut = d.remaining === 0;
            const low = !soldOut && d.remaining <= state.settings.lowStockThreshold;
            return (
              <motion.div
                key={d.id}
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: EASE, delay: Math.min(cardIndex, 12) * 0.03 }}
                role="group"
                className={cn(
                  'poster-card group relative flex min-h-[250px] min-w-0 flex-col rounded-xl border p-3 text-left transition-all duration-150 sm:min-h-[276px] sm:p-4',
                  soldOut ? 'is-sold-out cursor-not-allowed border-line bg-elevated' : 'border-line bg-card',
                )}
              >
                <span className="poster-art" aria-hidden="true"><span className="poster-art-mark">R</span>{soldOut && <span className="poster-sold-badge">Sold out</span>}</span>
                <span className="mt-4 font-mono text-[0.65rem] font-medium tracking-[0.12em] text-muted">{d.id}</span>
                <span className="mt-1 line-clamp-2 min-h-[2.3rem] text-[0.88rem] font-semibold leading-snug text-ink">{d.name}</span>
                <span className="poster-card-foot mt-auto flex w-full flex-wrap items-end justify-between gap-2 pt-3">
                  <span className="min-w-0">
                    <span className="block font-display text-[1.55rem] font-medium leading-none text-ink">{inr(d.price)}</span>
                    <span className={cn('mt-2 flex items-center gap-1.5 text-[0.66rem] font-medium', soldOut ? 'text-danger' : low ? 'text-warning' : 'text-success')}>
                      <span className={cn('h-1.5 w-1.5 rounded-full', soldOut ? 'bg-danger' : low ? 'bg-warning' : 'bg-success')} />
                      {soldOut ? 'Sold out' : low && d.remaining === 1 ? 'Only 1 left' : `${num(d.remaining)} in stock`}
                    </span>
                  </span>
                  {!soldOut && (inCart > 0 ? (
                    <span className="poster-stepper" role="group" aria-label={`${d.name} quantity`}>
                      <button type="button" onClick={() => setQty(d.id, inCart - 1)} aria-label={`Decrease ${d.name}`}><Minus size={14} /></button>
                      <span className="tnum">{inCart}</span>
                      <button type="button" onClick={() => addToCart(d)} aria-label={`Increase ${d.name}`}><Plus size={14} /></button>
                    </span>
                  ) : <button type="button" onClick={() => addToCart(d)} className="poster-add" aria-label={`Add ${d.name} to sale`}><Plus size={19} strokeWidth={2} /></button>)}
                </span>
              </motion.div>
            );
          })}
        </div>
        {shown.length < filtered.length && (
          <button type="button" onClick={loadMore} className="chip mx-auto mt-5 flex min-h-11 px-6">
            Load more <span className="tnum text-faint">({num(filtered.length - shown.length)} left)</span>
          </button>
        )}
        {filtered.length === 0 &&<div className="card mt-3"><EmptyState icon={Search} title="No designs found" sub={`Nothing matches “${query}”. Try another name, ID, or category.`} /></div>}
      </section>

      {(() => {
        // One checkout panel, two hosts: the sticky right column on desktop (xl+), a bottom sheet below xl.
        // `contents` wrappers keep the desktop DOM layout identical to before.
        const checkoutCard = (
        <div className="card flex max-h-none min-h-0 flex-col overflow-hidden border-ink xl:h-full">
          <div className="flex shrink-0 items-center justify-between gap-3 bg-ink px-4 py-3.5 text-paper sm:px-5">
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-paper/65">Checkout</p>
              <h2 className="mt-0.5 flex items-center gap-2 text-[1.05rem] font-bold tracking-[-0.02em]"><ReceiptText size={16} strokeWidth={1.7} /> Current sale</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-right text-[0.69rem] leading-tight text-paper/75"><span className="block tnum text-[0.86rem] font-semibold text-paper">{num(paidPosters)}</span>selected</span>
              {cart.length > 0 && <button type="button" onClick={clearCart} className="rounded-md px-2 py-1.5 text-[0.7rem] font-medium text-paper/75 transition-colors hover:bg-paper/10 hover:text-paper">Clear</button>}
              {isCompact && (
                <button type="button" onClick={() => setSheetOpen(false)} className="-mr-1 flex h-10 w-10 items-center justify-center rounded-full text-paper/80 hover:bg-paper/10 hover:text-paper" aria-label="Close cart">
                  <X size={18} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>

          <div className={isCompact ? 'ns-sheet-body scroll-thin sheet-scroll min-h-0 flex-1 overflow-y-auto' : 'contents'}>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 sm:px-5">
            {cart.length === 0 ? (
              <div className="flex h-full min-h-[150px] flex-col items-center justify-center py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-md border border-dashed border-line-2 text-faint"><ReceiptText size={18} strokeWidth={1.6} /></span>
                <p className="mt-3 text-[0.8rem] font-medium text-ink">Your bill is empty</p>
                <p className="mt-1 max-w-[220px] text-[0.68rem] leading-relaxed text-muted">Select posters from the catalogue to start this sale.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                <AnimatePresence initial={false}>
                  {cart.map((line) => {
                    const freeQty = appliedOffer.freeLines.find((free) => free.designId === line.designId)?.qty || 0;
                    return (
                      <motion.li
                        key={line.designId}
                        layout={!reduce}
                        initial={reduce ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.12 }}
                        className="flex items-center gap-2.5 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.78rem] font-semibold text-ink">{line.name}</p>
                          <p className="mt-0.5 font-mono text-[0.64rem] text-muted">{line.designId} <span className="font-sans">· {inr(line.unitPrice)} each</span></p>
                          {freeQty > 0 && <p className="mt-1 text-[0.64rem] font-semibold text-success">{freeQty} free included</p>}
                        </div>
                        <div className="flex shrink-0 items-center rounded-md border border-line-2 bg-paper">
                          <button type="button" onClick={() => setQty(line.designId, line.qty - 1)} className="flex h-8 w-8 items-center justify-center text-muted hover:text-ink" aria-label={`Decrease ${line.name}`}><Minus size={12} strokeWidth={2} /></button>
                          <span className="w-7 text-center text-[0.78rem] font-semibold tnum">{line.qty}</span>
                          <button type="button" onClick={() => setQty(line.designId, line.qty + 1)} className="flex h-8 w-8 items-center justify-center text-muted hover:text-ink" aria-label={`Increase ${line.name}`}><Plus size={12} strokeWidth={2} /></button>
                        </div>
                        <div className="w-[4.3rem] shrink-0 text-right">
                          <span className="block text-[0.78rem] font-semibold text-ink tnum">{inr(line.qty * line.unitPrice)}</span>
                          <button type="button" onClick={() => removeLine(line.designId)} className="mt-1 inline-flex items-center gap-1 text-[0.64rem] text-muted hover:text-danger" aria-label={`Remove ${line.name}`}><Trash2 size={12} /> Remove</button>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>

          <section className="min-h-0 border-t border-line px-4 py-3 sm:px-5 xl:flex-1" aria-label="Poster offers">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[0.66rem] font-semibold uppercase tracking-[0.09em] text-muted">Poster offers</p>
              <span className="text-[0.64rem] text-faint">Exact quantity</span>
            </div>
            <div className="space-y-1.5">
              {POSTER_PROMOTIONS.map((promotion) => {
                const isEligible = offer.rule?.id === promotion.id && offer.available;
                const isSelected = isEligible && discountSelected;
                const offerLeft = Math.max(0, promotion.quantity - paidPosters);
                const offerProgress = Math.min(100, (paidPosters / promotion.quantity) * 100);
                return (
                  <div key={promotion.id} className={cn('offer-card rounded-lg border px-3 py-2.5', isSelected ? 'is-unlocked border-primary bg-paper' : 'border-line bg-card')}>
                    <span className="min-w-0 flex-1 text-[0.69rem] font-medium text-ink">Buy {promotion.buy}, get {promotion.free} free <span className="text-muted">· {promotion.quantity} selected</span></span>
                    <span className={cn('shrink-0 text-[0.62rem] font-semibold', isSelected ? 'text-brass' : isEligible ? 'text-success' : 'text-faint')}>
                      {isSelected ? <span className="inline-flex items-center gap-1"><CircleCheck size={13} /> Selected</span> : isEligible ? 'Eligible' : 'Locked'}
                    </span>
                    {isEligible && (
                      <button type="button" className="shrink-0 text-[0.63rem] font-semibold text-ink underline-offset-2 hover:text-brass hover:underline" onClick={() => {
                        if (isSelected) {
                          setSelectedPromotionCode(null);
                          setDismissedPromotionQty(paidPosters);
                        } else {
                          setSelectedPromotionCode(promotion.id);
                          setDismissedPromotionQty(null);
                        }
                      }}>
                        {isSelected ? 'Remove' : 'Apply'}
                      </button>
                    )}
                    {!isEligible && offer.rule?.id === promotion.id && !offer.available && <span className="sr-only">Not enough stock for free posters</span>}
                    <p className="mt-1 text-[0.64rem] text-muted">{offerLeft > 0 ? `Add ${offerLeft} more to unlock Buy ${promotion.buy} Get ${promotion.free} Free` : `${num(paidPosters)} selected`}</p>
                    <div className="offer-progress mt-2" aria-hidden="true"><span style={{ width: `${offerProgress}%` }} /></div>
                  </div>
                );
              })}
            </div>
            {offer.rule && !offer.available && <p className="mt-1.5 text-[0.65rem] text-danger">Not enough stock to include the free copies.</p>}
            {state.rules.length > 0 && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="mb-2 text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-muted">Saved discount rules</p>
                <div className="space-y-1.5">
                  {state.rules.map((rule) => {
                    const ruleOffer = discountRuleOffer(ruleLines, rule);
                    const required = ruleOffer.requiredQty;
                    const isEligible = ruleOffer.eligible && ruleOffer.available;
                    const isSelected = isEligible && selectedPromotionCode === rule.id;
                    const remaining = Math.max(0, required - paidPosters);
                    const progress = Math.min(100, (paidPosters / required) * 100);
                    return (
                      <div key={rule.id} className={cn('offer-card rounded-lg border px-3 py-2.5', isSelected ? 'is-unlocked border-primary bg-paper' : 'border-line bg-card')}>
                        <span className="min-w-0 text-[0.69rem] font-medium text-ink">{rule.type === 'free' ? `Buy ${rule.qty}, get ${rule.freeQty} free` : `Select exactly ${required}, save ${inr(rule.save)}`}</span>
                        <span className={cn('shrink-0 text-[0.62rem] font-semibold', isSelected ? 'text-primary' : isEligible ? 'text-success' : 'text-faint')}>
                          {isSelected ? <span className="inline-flex items-center gap-1"><CircleCheck size={13} /> Selected</span> : !rule.enabled ? 'Paused' : isEligible ? 'Available' : 'Locked'}
                        </span>
                        {isEligible && <button type="button" className="text-[0.63rem] font-semibold text-ink hover:text-primary" onClick={() => {
                          setSelectedPromotionCode(isSelected ? null : rule.id);
                          setDismissedPromotionQty(isSelected ? paidPosters : null);
                        }}>{isSelected ? 'Remove' : 'Apply'}</button>}
                        <p className="mt-1 text-[0.64rem] text-muted">{!rule.enabled ? 'This rule is paused in Settings' : paidPosters > required ? `Requires exactly ${required} selected posters` : remaining > 0 ? `Add ${remaining} more to unlock this offer` : !ruleOffer.available ? 'Not enough stock for the free posters' : rule.type === 'free' ? `Save ${inr(ruleOffer.discount)} with the free posters` : `Save ${inr(ruleOffer.discount)} on this bill`}</p>
                        <div className="offer-progress mt-2" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section className={cn('shrink-0 border-t border-line bg-paper px-4 sm:px-5', isCompact ? 'py-3' : 'pt-3')} aria-label="Sale totals">
            <div className="space-y-1.5 text-[0.72rem]">
              <div className="flex justify-between text-muted"><span>Selected posters</span><span className="tnum">{num(paidPosters)}</span></div>
              <div className="flex justify-between text-muted"><span>Free posters</span><span className="tnum">{num(appliedOffer.freeQty)}</span></div>
              <div className="flex justify-between text-muted"><span>Original sale amount</span><span className="tnum">{inr(gross)}</span></div>
              <div className="flex justify-between text-muted"><span>Discount</span><span className={cn('tnum', effectiveDiscount > 0 && 'font-semibold text-success')}>−{inr(effectiveDiscount)}</span></div>
            </div>
            <details className="profit-details mt-2"><summary>Profit details</summary><div className="mt-2 space-y-1.5 text-[0.72rem] text-muted"><div className="flex justify-between"><span>Inventory cost</span><span className="tnum">{inr(inventoryCost)}</span></div><div className="flex justify-between"><span>Gross profit</span><span className={cn('tnum', grossProfit < 0 && 'text-danger')}>{inr(grossProfit)}</span></div></div></details>
          </section>
          </div>

          <div className={isCompact ? 'ns-sheet-footer shrink-0' : 'contents'}>
          <div className={cn('shrink-0 bg-paper px-4 sm:px-5', isCompact ? 'border-t border-line py-2.5' : 'pb-3')}>
            <div className={cn('flex items-end justify-between', !isCompact && 'mt-2.5 border-t border-line pt-2')}>
              <span className="text-[0.67rem] font-semibold uppercase tracking-[0.08em] text-muted">Customer pays</span>
              <span className="font-display text-[1.75rem] font-medium leading-none text-ink tnum">{inr(net)}</span>
            </div>
          </div>

          <section className={cn('shrink-0 border-t border-line px-4 py-3 sm:px-5', isCompact && 'ns-sheet-safe')}>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Payment method">
              {PAYMENTS.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPayment(id)}
                  aria-pressed={payment === id}
                  className={cn('flex h-9 items-center justify-center gap-1.5 rounded-md border text-[0.74rem] font-medium transition-colors duration-150', payment === id ? 'border-ink bg-ink text-paper' : 'border-line-2 bg-card text-muted hover:border-brass hover:text-ink')}
                >
                  <Icon size={14} strokeWidth={1.7} /> {id}
                </button>
              ))}
            </div>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" className="field mt-2 h-9 text-[0.78rem]" aria-label="Sale note" />
            <Button size="lg" className="sale-complete-button mt-2 h-11 w-full text-[0.88rem]" onClick={completeSale} disabled={cart.length === 0 || saving}>
              {justSaved ? <><CircleCheck size={17} /> Sale recorded</> : `Complete sale · ${inr(net)}`}
            </Button>
            <button type="button" onClick={() => navigate('/sales')} className="mt-2 w-full text-center text-[0.67rem] font-medium text-muted hover:text-ink">Open sales history</button>
          </section>
          </div>
        </div>
        );

        if (!isCompact) {
          return <aside className="new-sale-checkout min-w-0 xl:sticky xl:top-20 xl:h-[calc(100dvh-6rem)] xl:min-h-0">{checkoutCard}</aside>;
        }
        // Portalled to <body>: a fixed element inside the page's transformed (animated) wrapper
        // would be positioned against that wrapper instead of the screen.
        return createPortal(
          <AnimatePresence>
            {sheetOpenNow && (
              <motion.div
                key="sheet-backdrop"
                className="new-sale-portal overlay-backdrop fixed inset-0 z-[90]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSheetOpen(false)}
                aria-hidden="true"
              />
            )}
            {sheetOpenNow && (
              <motion.aside
                key="sheet"
                role="dialog"
                aria-modal="true"
                aria-label="Current sale"
                className="new-sale-portal new-sale-checkout ns-sheet fixed inset-x-0 bottom-0 z-[91]"
                initial={reduce ? { opacity: 0 } : { y: '100%' }}
                animate={reduce ? { opacity: 1 } : { y: 0 }}
                exit={reduce ? { opacity: 0 } : { y: '100%' }}
                transition={{ duration: 0.32, ease: EASE }}
              >
                {checkoutCard}
              </motion.aside>
            )}
          </AnimatePresence>,
          document.body,
        );
      })()}

      {isCompact && cart.length > 0 && !sheetOpenNow && createPortal(
        <div className="new-sale-portal new-sale-bar fixed inset-x-0 z-30 border-t border-line bg-card px-4 pt-2">
          <div className="mx-auto flex max-w-lg items-center gap-3">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-muted tnum">{posters} poster{posters === 1 ? '' : 's'}</p>
              <p className="font-display text-[1.1rem] font-medium text-ink tnum">{inr(net)}</p>
              {offerHint && <p className={cn('truncate text-[0.66rem] font-medium', effectiveDiscount > 0 || eligiblePromotion ? 'text-success' : 'text-muted')}>{offerHint}</p>}
            </div>
            <Button size="lg" className="sale-complete-button h-11 shrink-0 px-5 text-[0.88rem]" onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
              <ReceiptText size={16} strokeWidth={1.8} /> View cart
            </Button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
