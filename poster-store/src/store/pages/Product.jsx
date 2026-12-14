import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, Camera, ChevronRight, MapPin, Share2, Tag, ThumbsUp, Truck, X, ZoomIn } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { cn, formatDate } from '../../lib/utils';
import { addReview, canVerify, currentCustomer, recordView, serviceable, useStore, voteReview } from '../lib/db';
import { MATERIALS, SIZES, offerStatus, stockFor, variantPrice } from '../lib/pricing';
import { listed, ratingOf, recommend, viewedProducts } from '../lib/catalog';
import { readImage } from '../lib/image';
import { CompareToggle, ProductGrid, WishButton, useShop } from '../components/shop';
import { SampleTag, StarInput, Stars } from '../components/design';
import { Field, Poster, Price, QtyStepper, Reveal, isPin, toast } from '../components/ui';

function View({ product, view }) {
  if (view.startsWith('img:')) return <img src={view.slice(4)} alt={product.name} className="h-full w-full bg-[var(--wall)] object-contain" />;
  if (view === 'wall') {
    return (
      <div className="relative h-full w-full bg-[#DCD3C3]">
        <div className="absolute left-1/2 top-[12%] w-[38%] -translate-x-1/2"><Poster item={product} className="framed !border-[6px]" /></div>
        <div className="absolute inset-x-0 bottom-0 h-[13%] bg-[#B7A68D]" />
        <div className="absolute bottom-[13%] left-[14%] h-[11%] w-[72%] rounded-t-[4px] bg-[#7A5C43]" />
        <div className="absolute bottom-[24%] left-[20%] h-[7%] w-[6%] rounded-b-full rounded-t-[30%] bg-[#4F5339]" />
        <div className="absolute bottom-[24%] right-[20%] h-[2.2%] w-[14%] bg-[#A24B2D]" />
      </div>
    );
  }
  if (view === 'detail') return <div className="h-full w-full overflow-hidden bg-[var(--wall)]"><div className="w-full origin-[38%_32%] scale-[2.1]"><Poster item={product} /></div></div>;
  if (view === 'framed') return <div className="flex h-full w-full items-center justify-center bg-[#EFE8DC]"><div className="w-[58%]"><Poster item={product} className="framed framed-oak" /></div></div>;
  return <div className="flex h-full w-full items-center justify-center bg-[var(--wall)]"><div className="w-[66%]"><Poster item={product} /></div></div>;
}

/** Main image that magnifies under the pointer; click opens a full-screen view. */
function Gallery({ product }) {
  const views = [['print', 'Print'], ['framed', 'Framed'], ['wall', 'On a wall'], ['detail', 'Detail'], ...(product.images || []).map((src, i) => [`img:${src}`, `Photo ${i + 1}`])];
  const [view, setView] = useState('print');
  const [zoom, setZoom] = useState(null);
  const [full, setFull] = useState(false);
  const box = useRef(null);
  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  return (
    <div className="min-w-0 lg:sticky lg:top-28">
      <div ref={box} className="relative aspect-[4/5] cursor-zoom-in overflow-hidden rounded-[10px] sm:aspect-square" onPointerMove={(e) => e.pointerType === 'mouse' && move(e)} onPointerLeave={() => setZoom(null)} onClick={() => setFull(true)}>
        <AnimatePresence initial={false}>
          <motion.div key={view} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="h-full w-full transition-transform duration-200 ease-out" style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}><View product={product} view={view} /></div>
          </motion.div>
        </AnimatePresence>
        <span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-[6px] bg-card/90 px-2.5 py-1.5 text-xs font-medium"><ZoomIn size={14} />Hover to zoom, click to enlarge</span>
      </div>
      <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
        {views.map(([id, label]) => (
          <button type="button" key={id} onClick={() => setView(id)} aria-pressed={view === id} className="w-[4.5rem] shrink-0 cursor-pointer text-center">
            <span className={cn('relative block aspect-square overflow-hidden rounded-[6px] border-2', view === id ? 'border-ink' : 'border-transparent')}><View product={product} view={id} /></span>
            <span className="t-caption text-muted">{label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {full && (
          <motion.div className="fixed inset-0 z-[90] flex items-center justify-center bg-[rgb(20_18_15/88%)] p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setFull(false)} role="dialog" aria-modal="true" aria-label={`${product.name}, enlarged`}>
            <button type="button" className="icon-btn absolute right-4 top-4 bg-card" onClick={() => setFull(false)} aria-label="Close" autoFocus><X size={18} /></button>
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="aspect-[300/420] h-[min(88vh,150vw)] max-w-full" onClick={(e) => e.stopPropagation()}>
              {view.startsWith('img:') ? <img src={view.slice(4)} alt={product.name} className="h-full w-full object-contain" /> : <Poster item={product} />}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DeliveryCheck() {
  const { settings } = useStore();
  const [pin, setPin] = useState(() => localStorage.getItem('ownvibe:pin') || '');
  const [result, setResult] = useState(null);
  const check = (e) => {
    e?.preventDefault();
    if (!isPin(pin)) { setResult({ error: 'Enter a 6-digit PIN code.' }); return; }
    if (!serviceable(settings, pin)) { setResult({ error: `Sorry, we don’t deliver to ${pin} yet.` }); return; }
    localStorage.setItem('ownvibe:pin', pin);
    const days = settings.dispatchDays + (pin.startsWith(settings.localPrefix) ? settings.localDays : settings.nationalDays);
    const by = new Date(Date.now() + days * 864e5).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    setResult({ ok: `Delivery to ${pin} by ${by}. Cash on delivery ${settings.payments.cod ? 'available' : 'not available'}.` });
  };
  useEffect(() => { if (pin.length === 6) check(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form onSubmit={check} className="mt-6" noValidate>
      <label htmlFor="pin-check" className="label flex items-center gap-1.5"><MapPin size={14} />Check delivery</label>
      <div className="flex max-w-sm gap-2">
        <input id="pin-check" className="field" inputMode="numeric" maxLength={6} placeholder="PIN code, e.g. 395007" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setResult(null); }} />
        <Button type="submit" variant="outline" className="!h-11">Check</Button>
      </div>
      {result && <p className={cn('t-caption mt-2', result.error ? 'text-danger' : 'text-success')} role="status">{result.error || result.ok}</p>}
    </form>
  );
}

function ReviewForm({ product, onDone }) {
  const s = useStore();
  const customer = currentCustomer(s);
  const [form, setForm] = useState({ name: customer?.name || '', rating: 0, title: '', text: '', photo: '' });
  const [errors, setErrors] = useState({});
  const upload = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    try { const photo = await readImage(file, 600); setForm((f) => ({ ...f, photo })); setErrors((x) => ({ ...x, photo: '' })); }
    catch (err) { setErrors((x) => ({ ...x, photo: err.message })); }
  };
  const submit = (e) => {
    e.preventDefault();
    const next = {
      ...(form.name.trim().length < 2 && { name: 'Enter your name' }),
      ...(!form.rating && { rating: 'Choose a star rating' }),
      ...(form.title.trim().length < 3 && { title: 'Add a short title' }),
      ...(form.text.trim().length < 10 && { text: 'Write at least 10 characters' }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    const r = addReview({ productId: product.id, ...form });
    if (!r.ok) { toast(r.error, 'info'); return; }
    toast('Thanks! Your review will appear once the store approves it.');
    onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div><p className="label">Your rating</p><StarInput value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />{errors.rating && <p className="t-caption text-danger">{errors.rating}</p>}</div>
      <Field label="Name shown with the review" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Field label="Title" value={form.title} error={errors.title} maxLength={60} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <Field as="textarea" rows={3} label="Review" value={form.text} error={errors.text} maxLength={500} onChange={(e) => setForm({ ...form, text: e.target.value })} />
      <div>
        <p className="label">Photo (optional, stays in this browser)</p>
        <div className="flex items-center gap-3">
          {form.photo && <img src={form.photo} alt="Your upload" className="h-16 w-16 rounded-[6px] object-cover" />}
          <label className="btn-x btn-line !min-h-10 cursor-pointer text-sm"><Camera size={15} />{form.photo ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} /></label>
          {form.photo && <button type="button" className="link cursor-pointer text-sm" onClick={() => setForm({ ...form, photo: '' })}>Remove</button>}
        </div>
        {errors.photo && <p className="t-caption mt-1 text-danger">{errors.photo}</p>}
      </div>
      <p className="t-caption text-muted">{canVerify(s, product.id) ? 'You bought this poster, so your review gets a “Verified purchase” label.' : 'Reviews from delivered orders get a “Verified purchase” label.'}</p>
      <Button type="submit" size="lg" className="w-full">Submit review</Button>
    </form>
  );
}

function Reviews({ product }) {
  const s = useStore();
  const [filter, setFilter] = useState(0);
  const [sort, setSort] = useState('helpful');
  const [writing, setWriting] = useState(false);
  const [photo, setPhoto] = useState(null);
  const all = s.reviews.filter((r) => r.productId === product.id && r.status === 'approved');
  const mine = s.reviews.filter((r) => r.productId === product.id && r.status === 'pending' && r.customerId && r.customerId === s.sessionId);
  const { avg, count } = ratingOf(s, product.id);
  const shown = all.filter((r) => !filter || (filter === 'photo' ? r.photo : r.rating === filter))
    .sort(sort === 'helpful' ? (a, b) => b.helpful - a.helpful : sort === 'newest' ? (a, b) => b.createdAt.localeCompare(a.createdAt) : (a, b) => b.rating - a.rating);
  const who = s.sessionId || 'guest';
  return (
    <Reveal as="section" className="border-t border-line pt-12">
      <div className="grid gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div>
          <h2 className="h-title">Reviews</h2>
          {count ? (
            <>
              <p className="mt-3 flex items-center gap-3"><span className="text-4xl font-semibold tracking-tight">{avg}</span><span><Stars value={avg} size={16} /><span className="block text-sm text-muted">{count} reviews</span></span></p>
              <div className="mt-4 space-y-1.5">
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = all.filter((r) => r.rating === n).length;
                  return (
                    <button type="button" key={n} onClick={() => setFilter(filter === n ? 0 : n)} aria-pressed={filter === n} className={cn('flex w-full cursor-pointer items-center gap-2 text-sm', filter === n && 'font-semibold')}>
                      <span className="w-8">{n} ★</span><span className="h-1.5 grow overflow-hidden rounded-full bg-elevated"><span className="block h-full bg-[#B7862F]" style={{ width: `${count ? (c / count) * 100 : 0}%` }} /></span><span className="tnum w-6 text-right text-muted">{c}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : <p className="mt-3 text-ink-2">No reviews yet. Be the first.</p>}
          <Button className="mt-5 w-full" variant="outline" onClick={() => setWriting(true)}>Write a review</Button>
          <p className="t-caption mt-3 text-muted">Reviews marked “Sample” are demo content written for this preview.</p>
        </div>
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {[[0, 'All'], ['photo', 'With photos'], [5, '5 stars'], [4, '4 stars'], [3, '3 stars']].map(([id, label]) => (
              <button type="button" key={label} className={cn('chip cursor-pointer', filter === id && 'chip-active')} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
            ))}
            <select className="field ml-auto !h-9 !w-auto text-sm" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort reviews">
              <option value="helpful">Most helpful</option><option value="newest">Newest</option><option value="rating">Highest rating</option>
            </select>
          </div>
          {mine.map((r) => <p key={r.id} className="mb-4 rounded-[6px] bg-elevated p-3 text-sm">Your review “{r.title}” is waiting for approval.</p>)}
          {shown.length ? (
            <ul className="divide-y divide-line">
              {shown.map((r) => (
                <li key={r.id} className="py-5 first:pt-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars value={r.rating} />
                    <p className="font-semibold">{r.title}</p>
                    {r.verified && <span className="flex items-center gap-1 text-xs font-medium text-success"><BadgeCheck size={14} />Verified purchase</span>}
                    {r.sample && <SampleTag />}
                  </div>
                  <p className="mt-2 text-ink-2">{r.text}</p>
                  {r.photo && <button type="button" className="mt-3 block cursor-zoom-in" onClick={() => setPhoto(r.photo)}><img src={r.photo} alt={`Photo from ${r.name}`} className="h-24 w-24 rounded-[6px] object-cover" /></button>}
                  {r.reply && <p className="mt-3 border-l-2 border-primary pl-3 text-sm"><span className="font-semibold">Reply from {s.settings.storeName}:</span> {r.reply}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted">
                    <span>{r.name} · {formatDate(r.createdAt, { year: 'numeric' })}</span>
                    <button type="button" onClick={() => voteReview(r.id)} aria-pressed={r.voters.includes(who)} className={cn('flex cursor-pointer items-center gap-1.5', r.voters.includes(who) ? 'font-semibold text-primary' : 'hover:text-ink')}><ThumbsUp size={14} />Helpful ({r.helpful})</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">No reviews match this filter.</p>}
        </div>
      </div>
      <Dialog open={writing} onClose={() => setWriting(false)} title={`Review ${product.name}`}>{writing && <ReviewForm product={product} onDone={() => setWriting(false)} />}</Dialog>
      <Dialog open={!!photo} onClose={() => setPhoto(null)} title="Customer photo" size="lg">{photo && <img src={photo} alt="Customer upload" className="mx-auto max-h-[70vh] rounded-[6px]" />}</Dialog>
    </Reveal>
  );
}

function ProductView({ product }) {
  const s = useStore();
  const { add } = useShop();
  const navigate = useNavigate();
  const sizes = SIZES.filter((x) => (product.sizes || []).includes(x.id));
  const papers = MATERIALS.filter((x) => (product.papers || []).includes(x.id));
  const [size, setSize] = useState(() => (sizes.find((x) => x.id === 'A3' && stockFor(product, 'A3')) || sizes.find((x) => stockFor(product, x.id)) || sizes[0])?.id || 'A4');
  const [material, setMaterial] = useState(papers[0]?.id || 'matte');
  const [qty, setQty] = useState(1);
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { recordView(product.id); }, [product.id]);

  const category = s.categories.find((c) => c.id === product.category);
  const { price, mrp } = variantPrice(product, size, material);
  const left = stockFor(product, size);
  const rating = ratingOf(s, product.id);
  const deals = s.offers.filter((o) => offerStatus(o) === 'live' && o.type !== 'shipping'
    && (o.type === 'bundle' ? o.productIds.includes(product.id) : !o.categories.length || o.categories.includes(product.category))).slice(0, 3);
  const related = listed(s).filter((p) => p.id !== product.id && p.category === product.category).slice(0, 4);
  const others = recommend(s, [product.id, ...related.map((p) => p.id)], 4);
  const viewed = viewedProducts(s, product.id).slice(0, 4);

  const submit = (buyNow) => {
    if (product.customisable && custom.trim().length < 3) { setError('Tell us the names, date or place to print.'); return; }
    const added = add({ productId: product.id, size, material, qty, custom: custom.trim() }, { open: !buyNow });
    if (added && buyNow) navigate('/checkout');
  };
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.name, text: `${product.name} on ${s.settings.storeName}`, url });
      else { await navigator.clipboard.writeText(url); toast('Link copied'); }
    } catch (e) { if (e?.name !== 'AbortError') toast('Couldn’t share. Copy the address bar link instead.', 'info'); }
  };

  return (
    <div className="wrap py-6 lg:py-10">
      <nav className="flex items-center gap-1.5 whitespace-nowrap text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/shop" className="hover:text-ink">Posters</Link><ChevronRight size={13} />
        {category && <><Link to={`/shop?category=${category.id}`} className="hover:text-ink">{category.name}</Link><ChevronRight size={13} /></>}
        <span className="min-w-0 truncate text-ink" aria-current="page">{product.name}</span>
      </nav>

      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <Gallery product={product} />
        <div>
          <div className="flex items-start justify-between gap-4">
            <h1 className="h-title">{product.name}</h1>
            <WishButton product={product} className="border border-line-2" />
          </div>
          {rating.count > 0 && <a href="#reviews" className="mt-2 flex items-center gap-2 text-sm text-muted hover:text-ink"><Stars value={rating.avg} />{rating.avg} · {rating.count} reviews</a>}
          <Price price={price} mrp={mrp} size="lg" className="mt-3" />
          <p className="t-caption mt-1 text-muted">Inclusive of GST. Price for {size}, {MATERIALS.find((m) => m.id === material)?.label.toLowerCase()}.</p>
          <p className="mt-4 leading-relaxed text-ink-2">{product.description}</p>

          <p className="label mt-7">Size</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Size">
            {sizes.map((x) => {
              const n = stockFor(product, x.id);
              return (
                <button type="button" key={x.id} role="radio" aria-checked={size === x.id} className={cn('option', !n && 'opacity-50')} onClick={() => { setSize(x.id); setQty(1); }}>
                  <span className="text-sm font-bold">{x.id}</span><span className="t-caption text-muted">{x.dims}</span>{!n && <span className="t-caption text-danger">Sold out</span>}
                </button>
              );
            })}
          </div>

          <p className="label mt-5">Paper</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Paper">
            {papers.map((x) => (
              <button type="button" key={x.id} role="radio" aria-checked={material === x.id} className="option" onClick={() => setMaterial(x.id)}>
                <span className="text-sm font-semibold">{x.label}</span><span className="t-caption text-muted">{x.note}</span>
              </button>
            ))}
          </div>

          {product.customisable && (
            <Field className="mt-5" as="textarea" label="Your details" maxLength={120} rows={2} placeholder="Names, date and place" value={custom} error={error} hint="We email a proof before printing (simulated in this demo)."
              onChange={(e) => { setCustom(e.target.value); setError(''); }} />
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QtyStepper value={qty} onChange={setQty} max={Math.max(1, left)} />
            <p className={cn('text-sm font-medium', !left ? 'text-danger' : left <= 5 ? 'text-warning' : 'text-success')}>
              {!left ? `Sold out in ${size}` : left <= 5 ? `Only ${left} left in ${size}` : `In stock in ${size}`}
            </p>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button variant="dark" size="lg" disabled={!left} onClick={() => submit(false)}>Add to cart</Button>
            <Button size="lg" disabled={!left} onClick={() => submit(true)}>Buy now</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
            <CompareToggle product={product} label className="!text-sm" />
            <button type="button" onClick={share} className="flex cursor-pointer items-center gap-1.5 text-muted hover:text-ink"><Share2 size={14} />Share</button>
            <Link to={`/room?add=${product.id}`} className="text-muted underline underline-offset-4 hover:text-ink">See it in a room</Link>
          </div>

          <DeliveryCheck />

          <ul className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
            {deals.map((o) => (
              <li key={o.id} className="flex gap-3"><Tag size={17} className="mt-0.5 shrink-0 text-primary" />
                <span><span className="font-semibold">{o.title}.</span> <span className="text-ink-2">{o.code ? `Use code ${o.code} at checkout.` : 'Applied automatically.'}</span></span>
              </li>
            ))}
            <li className="flex gap-3"><Truck size={17} className="mt-0.5 shrink-0" /><span className="text-ink-2">Printed and dispatched in {s.settings.dispatchDays} working days. Free delivery over ₹{s.settings.freeAt}.</span></li>
          </ul>
        </div>
      </div>

      <div className="mt-16 scroll-mt-28" id="reviews"><Reviews product={product} /></div>

      {related.length > 0 && (
        <Reveal as="section" className="pt-16">
          <h2 className="h-title mb-8">More from {category?.name}</h2>
          <ProductGrid products={related} />
        </Reveal>
      )}
      <Reveal as="section" className="pt-16">
        <h2 className="h-title mb-8">You may also like</h2>
        <ProductGrid products={others} />
      </Reveal>
      {viewed.length > 0 && (
        <Reveal as="section" className="pt-16">
          <h2 className="h-title mb-8">Recently viewed</h2>
          <ProductGrid products={viewed} />
        </Reveal>
      )}
    </div>
  );
}

export default function Product() {
  const { id } = useParams();
  const s = useStore();
  const product = s.products.find((p) => p.id === id && p.visible !== false && !p.hidden);
  if (!product) return <div className="wrap section"><EmptyState title="That poster isn’t here" sub="It may have been removed from the shop." action={<Link to="/shop" className="link">Browse all posters</Link>} /></div>;
  return <ProductView key={id} product={product} />;
}
