import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Copy } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { cn, inr } from '../../lib/utils';
import { setCoupon, useStore } from '../lib/db';
import { offerStatus, variantPrice } from '../lib/pricing';
import { useShop } from '../components/shop';
import { Poster, Price, Reveal, toast } from '../components/ui';
import { PageHead } from '../components/fx';

const endOf = (offer) => new Date(`${offer.end}T23:59:59`);
export const expiryText = (offer) => `Ends ${endOf(offer).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
export const headline = (o) => ({ percent: `${o.value}% off`, flat: `${inr(o.value)} off`, shipping: 'Free delivery', b2g1: 'Buy 2, get 1', bundle: `Set ${o.value}% off` }[o.type]);

const shopLink = (offer) => `/shop?offer=${offer.id}`;

const TONES = ['bg-[var(--olive)] text-[#FFFCF7]', 'bg-[var(--studio-action)] text-[#FFFCF7]', 'bg-[var(--wall)] text-ink'];

export function OfferBanner({ offer, tone = 0 }) {
  return (
    <div className={cn('relative flex flex-col justify-between gap-6 overflow-hidden rounded-[6px] p-6 sm:p-8', TONES[tone % TONES.length])}>
      <div>
        <p className="font-medium opacity-80">{offer.title}</p>
        <p className="mt-2 text-4xl font-medium tracking-[-0.03em] sm:text-5xl" style={{ fontFamily: 'var(--studio-font-display)' }}>{headline(offer)}</p>
        <p className="mt-3 max-w-md opacity-85">{offer.description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm opacity-80"><Clock size={15} />{expiryText(offer)}</p>
        <Link to={offer.type === 'bundle' ? '/offers#sets' : shopLink(offer)} className="btn-x btn-cream !min-h-11">
          {offer.code ? `Shop with ${offer.code}` : 'Shop the offer'}
        </Link>
      </div>
    </div>
  );
}

export function Countdown({ offer }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  let left = Math.max(0, Math.floor((endOf(offer) - now) / 1000));
  const parts = [['days', 86400], ['hrs', 3600], ['min', 60], ['sec', 1]].map(([label, size]) => {
    const value = Math.floor(left / size); left -= value * size; return [label, value];
  });
  return (
    <div className="flex gap-2" role="timer" aria-label={expiryText(offer)}>
      {parts.map(([label, value]) => (
        <div key={label} className="w-14 rounded-[4px] bg-card py-2 text-center text-ink">
          <p className="tnum text-xl font-bold leading-none">{String(value).padStart(2, '0')}</p>
          <p className="mt-1 text-[0.7rem] text-muted">{label}</p>
        </div>
      ))}
    </div>
  );
}

function BundleCard({ offer }) {
  const s = useStore();
  const { add, openCart } = useShop();
  const items = offer.productIds.map((id) => s.products.find((p) => p.id === id)).filter((p) => p && p.visible !== false && !p.hidden);
  const full = items.reduce((sum, p) => sum + variantPrice(p).price, 0);
  const soldOut = items.some((p) => p.stock <= 0);
  const addSet = () => {
    const added = items.map((p) => add({ productId: p.id }, { open: false }));
    if (added.every(Boolean)) openCart();
  };
  return (
    <div className="panel grid gap-6 p-5 sm:p-8 md:grid-cols-[3fr_2fr] md:items-center">
      <div className="grid grid-cols-3 gap-3 rounded-[4px] bg-[var(--wall)] p-5">
        {items.map((p) => <Link key={p.id} to={`/product/${p.id}`} aria-label={p.name}><Poster item={p} /></Link>)}
      </div>
      <div>
        <h3 className="t-section">{offer.title}</h3>
        <p className="mt-2 text-ink-2">{offer.description}</p>
        <ul className="mt-3 text-sm text-muted">{items.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
        <Price price={Math.round(full * (1 - offer.value / 100))} mrp={full} size="lg" className="mt-4" />
        <Button size="lg" className="mt-4 w-full" onClick={addSet} disabled={soldOut || items.length < 2}>{soldOut ? 'Sold out' : 'Add the set to cart'}</Button>
        <p className="t-caption mt-2 text-faint">A4 matte shown. {expiryText(offer)}.</p>
      </div>
    </div>
  );
}

export default function Offers() {
  const s = useStore();
  const live = s.offers.filter((o) => offerStatus(o) === 'live');
  const expired = s.offers.filter((o) => offerStatus(o) === 'expired');
  const upcoming = s.offers.filter((o) => offerStatus(o) === 'scheduled');
  const urgent = [...live].sort((a, b) => a.end.localeCompare(b.end))[0];
  const banners = live.filter((o) => o.type === 'b2g1' || (o.type === 'percent' && o !== urgent)).slice(0, 2);
  const bundles = live.filter((o) => o.type === 'bundle');
  const coupons = live.filter((o) => o.code);

  const copy = async (code) => {
    setCoupon(code);
    try { await navigator.clipboard.writeText(code); toast(`${code} copied and added to your cart`); }
    catch { toast(`${code} added to your cart`); }
  };

  return (
    <>
    <PageHead title="Offers and discounts" sub="Automatic offers apply in your cart. Use one coupon code per order on top." />
    <div className="wrap pb-14">

      {!live.length && <EmptyState title="No offers running right now" sub="New offers appear here as soon as they start." />}

      {urgent && (
        <section className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-[10px] bg-[var(--wall)] p-5 sm:p-7">
          <div>
            <p className="text-sm font-semibold text-primary">Limited time</p>
            <p className="t-section mt-1">{headline(urgent)}: {urgent.title}</p>
            <p className="mt-1 text-sm text-ink-2">{urgent.description} {urgent.code && <>Code <strong>{urgent.code}</strong>.</>}</p>
          </div>
          <Countdown offer={urgent} />
        </section>
      )}

      {banners.length > 0 && <div className="mt-4 grid gap-4 lg:grid-cols-2">{banners.map((o, i) => <OfferBanner key={o.id} offer={o} tone={i + 1} />)}</div>}

      {bundles.length > 0 && (
        <Reveal as="section" className="pt-14">
          <h2 className="h-title mb-6" id="sets">Combo sets</h2>
          <div className="space-y-4">{bundles.map((o) => <BundleCard key={o.id} offer={o} />)}</div>
        </Reveal>
      )}

      {coupons.length > 0 && (
        <Reveal as="section" className="pt-14">
          <h2 className="h-title mb-6">Coupon codes</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((o) => (
              <div key={o.id} className="panel flex flex-col gap-3 p-5">
                <div>
                  <p className="text-2xl font-bold">{headline(o)}</p>
                  <p className="mt-1 text-sm text-ink-2">{o.description}</p>
                </div>
                <button type="button" onClick={() => copy(o.code)} className="mt-auto flex min-h-11 cursor-pointer items-center justify-between rounded-[4px] border border-dashed border-ink px-4 font-semibold tracking-wider hover:bg-elevated" aria-label={`Copy and apply code ${o.code}`}>
                  {o.code}<Copy size={16} />
                </button>
                <p className="t-caption flex items-center gap-1.5 text-muted"><Clock size={13} />{expiryText(o)}{o.minSubtotal > 0 && ` · Min. ${inr(o.minSubtotal)}`}</p>
              </div>
            ))}
          </div>
        </Reveal>
      )}

      {(upcoming.length > 0 || expired.length > 0) && (
        <section className="pt-14">
          <h2 className="t-section mb-3 text-muted">Coming up and recently ended</h2>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {[...upcoming, ...expired].map((o) => (
              <li key={o.id} className="flex flex-wrap justify-between gap-2 py-3 text-muted">
                <span>{o.title} ({headline(o)})</span>
                <span>{offerStatus(o) === 'expired' ? `Expired ${endOf(o).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : `Starts ${new Date(`${o.start}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
    </>
  );
}
