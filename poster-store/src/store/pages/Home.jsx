import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Camera, Copy, Layers, LayoutGrid, Printer, RotateCcw, ShieldCheck, Sofa, Sparkles, Truck } from 'lucide-react';
import { EASE } from '../../lib/motion';
import { cn, inr } from '../../lib/utils';
import { setCoupon, subscribeNewsletter, useStore } from '../lib/db';
import { SIZES, offerStatus, variantPrice } from '../lib/pricing';
import { listed, recommend, viewedProducts } from '../lib/catalog';
import { SampleTag } from '../components/design';
import { ProductCard, ProductGrid } from '../components/shop';
import { Poster, Reveal, isEmail, toast } from '../components/ui';
import { Ledge, Stagger } from '../components/fx';
import { Countdown, expiryText, headline } from './Offers';

const SectionHead = ({ title, to, cta = 'View all', children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 lg:mb-8">
    <h2 className="h-title">{title}</h2>
    {children}
    {to && <Link to={to} className="arrow-link">{cta}</Link>}
  </div>
);

/** Looks a poster up by artwork, so a renamed or removed product never breaks the layout. */
const useArt = () => {
  const s = useStore();
  return (art) => listed(s).find((p) => p.art === art) || { art, name: 'Poster' };
};
const linkFor = (p) => (p.id ? `/product/${p.id}` : '/shop');

/* ---------- hero ---------- */

function Hero() {
  const art = useArt();
  const reduce = useReducedMotion();
  const rise = (delay) => ({ initial: reduce ? { opacity: 0 } : { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE, delay } });
  return (
    <section className="wrap grid items-stretch gap-8 pt-8 lg:grid-cols-[5fr_7fr] lg:gap-12 lg:pt-10">
      <motion.div className="flex flex-col justify-center lg:py-6" {...rise(0)}>
        <h1 className="h-hero">Make your walls speak.</h1>
        <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-2">Original posters on heavyweight art paper, printed to order in Surat and delivered across India.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/shop" className="btn-x btn-red">Shop posters</Link>
          <Link to="/offers" className="btn-x btn-line">View offers</Link>
        </div>
      </motion.div>
      <motion.div className="ledge-wall min-h-[17rem] lg:min-h-[29rem]" {...rise(0.1)}>
        <Ledge items={['himalaya', 'walls', 'arches'].map(art)} link={linkFor} />
      </motion.div>
    </section>
  );
}

function Promises() {
  const s = useStore();
  const items = [[Truck, `Free delivery over ${inr(s.settings.freeAt)}`], [Printer, 'Printed to order in Surat'], [RotateCcw, '7-day damage replacement'], [ShieldCheck, 'Cash on delivery available']];
  return (
    <div className="wrap pt-6">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-4 border-b border-line pb-6 text-sm font-medium text-ink-2 lg:grid-cols-4">
        {items.map(([Icon, text]) => <li key={text} className="flex items-center gap-2.5 lg:justify-center"><Icon size={19} strokeWidth={1.6} className="shrink-0 text-primary" />{text}</li>)}
      </ul>
    </div>
  );
}

/* ---------- collections ---------- */

const TINTS = ['bg-[#E9DFD0]', 'bg-[#EBD5C8]', 'bg-[#DCDDCB]', 'bg-[#D9DEE2]', 'bg-[#E6DCCB]'];

/** Rooms and moods come from the admin's collections, so the team can change them without code. */
function Collections({ kind, title, sub }) {
  const s = useStore();
  const items = listed(s);
  const list = s.collections[kind].map((c) => ({ ...c, posters: c.productIds.map((id) => items.find((p) => p.id === id)).filter(Boolean) })).filter((c) => c.posters.length);
  if (!list.length) return null;
  return (
    <section className="wrap section">
      <Reveal><SectionHead title={title}><p className="w-full text-ink-2 sm:order-last">{sub}</p></SectionHead></Reveal>
      <Stagger className={cn('grid gap-5', kind === 'rooms' ? 'sm:grid-cols-2 lg:grid-cols-5' : 'grid-cols-2 lg:grid-cols-4')}>
        {list.map((c, n) => (
          <Link key={c.id} to={`/shop?collection=${c.id}`} className="collection">
            <span className={cn('collection-art', TINTS[n % TINTS.length])}>
              {c.posters.slice(0, 3).map((p) => <span key={p.id}><Poster item={p} /></span>)}
            </span>
            <span className="block">
              <span className="collection-title">{c.name}</span>
              <span className="mt-0.5 block text-sm text-muted">{c.posters.length} posters</span>
            </span>
          </Link>
        ))}
      </Stagger>
    </section>
  );
}

/* ---------- banner and tools ---------- */

function Banner() {
  const s = useStore();
  const b = s.banners.find((x) => x.active);
  if (!b) return null;
  return (
    <div className="wrap pt-6">
      <Link to={b.to || '/shop'} className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-primary-soft px-5 py-4 transition-colors hover:bg-[var(--wall)] sm:px-7">
        <span><span className="block font-semibold">{b.title}</span><span className="text-sm text-ink-2">{b.text}</span></span>
        <span className="arrow-link">{b.cta || 'Shop now'}</span>
      </Link>
    </div>
  );
}

const TOOLS = [
  [Sparkles, 'Design your own', 'Upload a photo and add your words.', '/create'],
  [Sofa, 'See it in your room', 'Try posters on a bedroom or café wall.', '/room'],
  [LayoutGrid, 'Gallery wall builder', 'Pick a layout and fill each frame.', '/wall'],
  [Layers, 'Combo deals', '5% off two, 10% off three, 15% off five.', '/bundle'],
];

function Tools() {
  return (
    <section className="wrap section !pb-0">
      <Reveal><SectionHead title="Plan your wall" /></Reveal>
      <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map(([Icon, title, sub, to]) => (
          <Link key={to} to={to} className="group flex flex-col gap-3 rounded-[10px] border border-line bg-card p-5 transition-colors hover:border-ink">
            <Icon size={22} strokeWidth={1.6} className="text-primary" />
            <span><span className="block font-semibold">{title}</span><span className="text-sm text-muted">{sub}</span></span>
            <span className="arrow-link mt-auto text-sm">Open</span>
          </Link>
        ))}
      </Stagger>
    </section>
  );
}

/* ---------- personal rows ---------- */

function ForYou() {
  const s = useStore();
  const viewed = viewedProducts(s).slice(0, 4);
  const picks = recommend(s, viewed.length ? viewed.map((p) => p.id) : s.cart.map((l) => l.productId), 4);
  return (
    <>
      {viewed.length > 0 && (
        <section className="wrap section !pb-0">
          <Reveal><SectionHead title="Recently viewed" /></Reveal>
          <ProductGrid products={viewed} />
        </section>
      )}
      {viewed.length > 0 && picks.length > 0 && (
        <section className="wrap section !pb-0">
          <Reveal><SectionHead title="Picked for you" to="/shop" /></Reveal>
          <ProductGrid products={picks} />
        </section>
      )}
    </>
  );
}

/* ---------- customer walls ---------- */

const WALLS = [['himalaya', '#C9CDB8'], ['chai', '#D8BFAE'], ['moon', '#3A3631'], ['coast', '#DCCFBB'], ['slow', '#EDE6D9'], ['forest', '#C9CDB8']];

function CustomerWalls() {
  const art = useArt();
  return (
    <section className="wrap section">
      <Reveal>
        <SectionHead title="On your walls">
          <p className="flex w-full items-center gap-2 text-sm text-muted sm:order-last"><Camera size={15} />Tag your wall to be featured. <SampleTag /></p>
        </SectionHead>
      </Reveal>
      <Stagger className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
        {WALLS.map(([key, wall]) => {
          const p = art(key);
          return (
            <Link key={key} to={linkFor(p)} className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-[6px]" style={{ background: wall }} aria-label={`${p.name} on a customer wall (sample photo)`}>
              <span className="w-[42%] transition-transform duration-500 group-hover:scale-105"><Poster item={p} className="framed !border-[3px]" /></span>
              <span className="absolute inset-x-0 bottom-0 h-[14%] bg-black/10" />
            </Link>
          );
        })}
      </Stagger>
    </section>
  );
}

/* ---------- categories ---------- */

function Categories() {
  const s = useStore();
  return (
    <section className="bg-[var(--soft)]">
      <Reveal className="wrap section">
        <SectionHead title="Popular categories" to="/shop" cta="All posters" />
        <Stagger className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-8 lg:gap-x-3">
          {s.categories.filter((c) => listed(s).some((p) => p.category === c.id)).map((c) => (
            <Link key={c.id} to={`/shop?category=${c.id}`} className="cat-tile">
              <span className="cat-tile-art"><Poster item={{ art: c.art, name: c.name }} /></span>
              <span className="cat-tile-name mt-2.5 block text-sm font-semibold leading-tight">{c.name}</span>
              <span className="t-caption text-muted">{listed(s).filter((p) => p.category === c.id).length} posters</span>
            </Link>
          ))}
        </Stagger>
      </Reveal>
    </section>
  );
}

/* ---------- trending, best sellers ---------- */

function Trending({ products }) {
  const rail = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const onScroll = () => {
    const el = rail.current;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  const move = (dir) => rail.current.scrollBy({ left: dir * rail.current.clientWidth * 0.85, behavior: 'smooth' });
  return (
    <section className="wrap section">
      <Reveal>
        <SectionHead title="Trending posters">
          <div className="flex items-center gap-2">
            <Link to="/shop?sort=popular" className="arrow-link mr-3">View all</Link>
            <button type="button" className="round-btn" onClick={() => move(-1)} disabled={edge.start} aria-label="Scroll back"><ArrowLeft size={18} /></button>
            <button type="button" className="round-btn" onClick={() => move(1)} disabled={edge.end} aria-label="Scroll forward"><ArrowRight size={18} /></button>
          </div>
        </SectionHead>
      </Reveal>
      <Stagger className="rail" innerRef={rail} onScroll={onScroll}>
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </Stagger>
    </section>
  );
}

function BestSellers({ products }) {
  return (
    <section className="wrap section !pt-0">
      <Reveal><SectionHead title="Best sellers" to="/shop?sort=popular" /></Reveal>
      <ProductGrid products={products} />
    </section>
  );
}

/* ---------- offers ---------- */

function OffersBlock() {
  const s = useStore();
  const live = s.offers.filter((o) => offerStatus(o) === 'live');
  if (!live.length) return null;
  const urgent = [...live].sort((a, b) => a.end.localeCompare(b.end))[0];
  const coupons = live.filter((o) => o.code && o.id !== urgent.id).slice(0, 3);
  const apply = async (code) => {
    setCoupon(code);
    try { await navigator.clipboard.writeText(code); toast(`${code} copied and added to your cart`); }
    catch { toast(`${code} added to your cart`); }
  };
  return (
    <section className="wrap">
      <Reveal className="offer-block grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:p-14">
        <div>
          <p className="font-medium text-[#E7DCC4]">{urgent.title}</p>
          <p className="mt-2 text-5xl font-medium tracking-[-0.035em] sm:text-6xl">{headline(urgent)}</p>
          <p className="mt-4 max-w-md text-lg opacity-90">{urgent.description}{urgent.code && <> Use code <strong>{urgent.code}</strong>.</>}</p>
          <div className="mt-6"><Countdown offer={urgent} /></div>
          <Link to="/offers" className="btn-x btn-cream mt-7">See all offers</Link>
        </div>
        {coupons.length > 0 && (
          <div>
            {coupons.map((o) => (
              <button type="button" key={o.id} className="ticket w-full" onClick={() => apply(o.code)} aria-label={`Copy and apply code ${o.code}`}>
                <span className="min-w-0">
                  <span className="block text-xl font-semibold tracking-[-0.015em]">{headline(o)}</span>
                  <span className="t-caption mt-0.5 block opacity-75">{o.description} {expiryText(o)}.</span>
                </span>
                <span className="ticket-code">{o.code}<Copy size={14} /></span>
              </button>
            ))}
          </div>
        )}
      </Reveal>
    </section>
  );
}

/* ---------- promo banners ---------- */

function Promos() {
  const art = useArt();
  const custom = art('starmap');
  const base = custom.id ? custom : art('walls');
  const heights = { A4: '14%', A3: '18%', A2: '23%', A1: '29%' };
  return (
    <section className="wrap section">
      <Stagger className="grid gap-5 lg:grid-cols-2">
        <div className="grid items-center overflow-hidden rounded-[10px] bg-[var(--wall)] sm:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col items-start gap-4 p-7 sm:p-9">
            <h2 className="h-title">Custom star map posters</h2>
            <p className="text-ink-2">Add names, a place and a date. We email a proof before printing.</p>
            <Link to="/shop?category=custom" className="btn-x btn-ink">Personalise yours</Link>
          </div>
          <div className="flex justify-center p-8 pt-0 sm:pl-0 sm:pt-8">
            <div className="w-[62%] sm:w-full"><Poster item={custom} className="framed" /></div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-6 rounded-[10px] border border-line bg-card p-7 sm:p-9">
          <div>
            <h2 className="h-title">Size guide</h2>
            <p className="mt-2 text-ink-2">{base.name} from {inr(base.price)} in A4, {inr(variantPrice({ price: base.price, mrp: base.mrp }, 'A1').price)} in A1.</p>
          </div>
          <div className="scale">
            {SIZES.map((x) => (
              <div key={x.id} style={{ width: heights[x.id] || '20%' }}>
                <div className="scale-sheet" />
                <p className="mt-2 text-sm font-bold">{x.id}</p>
                <p className="text-[0.65rem] text-muted">{x.dims}</p>
              </div>
            ))}
          </div>
          <Link to="/help#sizes" className="arrow-link self-start">Sizes and paper</Link>
        </div>
      </Stagger>
    </section>
  );
}

/* ---------- testimonials ---------- */

const REVIEWS = [
  ['The matte paper is the real thing. No glare under my study lamp, and the colour is dense and even.', 'Sneha K.', 'Pune', 'himalaya'],
  ['We put six of these in our café. People photograph the chai one more than the food.', 'Arjun N.', 'Bengaluru', 'chai'],
  ['Ordered the night sky for our anniversary. The proof came the next morning and the print was flawless.', 'Fatima S.', 'Mumbai', 'starmap'],
];

function Testimonials() {
  const art = useArt();
  return (
    <section>
      <Reveal className="wrap section">
        <SectionHead title="What customers say"><SampleTag className="sm:order-last" /></SectionHead>
        <div className="grid gap-8 md:grid-cols-3">
          {REVIEWS.map(([quote, name, city, key]) => (
            <figure key={name} className="flex flex-col gap-5 border-t border-ink pt-5">
              <blockquote className="grow text-lg leading-relaxed">{quote}</blockquote>
              <figcaption className="flex items-center gap-3">
                <span className="w-11 shrink-0"><Poster item={art(key)} /></span>
                <span className="text-sm"><span className="block font-bold">{name}</span><span className="text-muted">{city}</span></span>
              </figcaption>
            </figure>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

/* ---------- newsletter ---------- */

function Newsletter() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    if (!isEmail(email)) { setMessage({ error: true, text: 'Enter a valid email address.' }); return; }
    const result = subscribeNewsletter(email);
    setMessage(result.ok ? { text: 'You’re on the list. Use WELCOME10 on your next order.' } : { error: true, text: result.error });
    if (result.ok) setEmail('');
  };
  return (
    <section className="border-t border-line bg-[var(--wall)]">
      <div className="wrap grid items-center gap-8 py-12 lg:grid-cols-2 lg:py-16">
        <div>
          <h2 className="h-title">Get new prints by email</h2>
          <p className="mt-2 max-w-md text-ink-2">One email a month with new posters and offers. Unsubscribe any time.</p>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input type="email" className="field !h-[3rem] grow" placeholder="you@example.com" aria-label="Email address" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setMessage(null); }} aria-invalid={message?.error || undefined} />
            <button type="submit" className="btn-x btn-ink">Subscribe</button>
          </div>
          <p className="mt-2 min-h-5 text-sm font-medium" role="status">{message?.text}</p>
        </form>
      </div>
    </section>
  );
}

function NewArrivals({ products }) {
  return (
    <section className="bg-[var(--soft)]">
      <div className="wrap section grid gap-8 lg:grid-cols-[1fr_3.2fr] lg:gap-12">
        <Reveal className="flex flex-col items-start lg:justify-center">
          <h2 className="h-title">New arrivals</h2>
          <p className="mt-3 max-w-xs text-ink-2">The latest prints from the studio, ready in four sizes and on four papers.</p>
          <Link to="/shop?sort=newest" className="btn-x btn-line mt-5">See what’s new</Link>
        </Reveal>
        <Stagger className="grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 md:gap-x-5">
          {products.map((p, i) => <div key={p.id} className={cn('flex min-w-0 flex-col', i === 3 && 'md:hidden')}><ProductCard product={p} /></div>)}
        </Stagger>
      </div>
    </section>
  );
}

export default function Home() {
  const s = useStore();
  const items = listed(s).filter((p) => p.id !== 'studio');
  const best = [...items].sort((a, b) => b.sold - a.sold).slice(0, 4);
  // Best sellers have their own row further down, so the rail shows other posters.
  const trending = items.filter((p) => (p.trending || p.featured) && !best.includes(p)).sort((a, b) => b.trending - a.trending || b.sold - a.sold).slice(0, 8);
  const latest = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);

  return (
    <>
      <Hero />
      <Promises />
      <Banner />
      <Collections kind="rooms" title="Shop by room" sub="Posters picked for the walls you actually have." />
      <Categories />
      <Trending products={trending} />
      <ForYou />
      <Tools />
      <Collections kind="moods" title="Shop by mood" sub="Calm, bold, green or quietly aesthetic." />
      <OffersBlock />
      <Promos />
      <BestSellers products={best} />
      <NewArrivals products={latest} />
      <CustomerWalls />
      <Testimonials />
      <Newsletter />
    </>
  );
}
