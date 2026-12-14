/** Interactive tools: poster creator, room preview, gallery wall builder, combo builder, gift cards and compare. */
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Columns3, Copy, Gift, ImagePlus, Minus, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { cn, inr } from '../../lib/utils';
import { buyGiftCard, currentCustomer, toggleCompare, useStore } from '../lib/db';
import { COMBO_TIERS, MATERIALS, SIZES, comboPct, materialOf, stockFor, variantPrice } from '../lib/pricing';
import { inStockSizes, listed, ratingOf } from '../lib/catalog';
import { readImage } from '../lib/image';
import { useShop } from '../components/shop';
import { BACKGROUNDS, DesignArt, FONTS, Stars, TEXT_COLOURS, blankDesign } from '../components/design';
import { PageHead } from '../components/fx';
import { Field, Poster, isEmail, toast } from '../components/ui';

const newId = () => Math.random().toString(36).slice(2, 9);

const Swatch = ({ colour, on, onClick, label }) => (
  <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} title={label}
    className={cn('h-9 w-9 cursor-pointer rounded-full border-2 transition-transform hover:scale-105', on ? 'border-ink' : 'border-card')} style={{ background: colour, boxShadow: '0 0 0 1px var(--studio-border-strong)' }} />
);

const Slider = ({ label, value, onChange, min = 0, max = 100, step = 1, suffix = '%' }) => (
  <label className="block">
    <span className="label flex justify-between">{label}<span className="tnum text-faint">{value}{suffix}</span></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--studio-action)]" />
  </label>
);

function Choice({ options, value, onChange, label, cols = 4 }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('grid gap-2', cols === 4 ? 'grid-cols-4' : 'grid-cols-2')}>
      {options.map(([id, text, note]) => (
        <button type="button" key={id} role="radio" aria-checked={value === id} className="option !px-3" onClick={() => onChange(id)}>
          <span className="text-sm font-semibold">{text}</span>{note && <span className="t-caption text-muted">{note}</span>}
        </button>
      ))}
    </div>
  );
}

/* ============ poster creator ============ */

export function Create() {
  const s = useStore();
  const { add } = useShop();
  const base = s.products.find((p) => p.id === 'studio');
  const [design, setDesign] = useState(blankDesign);
  const [size, setSize] = useState('A3');
  const [paper, setPaper] = useState('matte');
  const [framed, setFramed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stage = useRef(null);
  const drag = useRef(false);
  const set = (patch) => setDesign((d) => ({ ...d, ...patch }));
  const { price, mrp } = variantPrice(base, size, paper);

  const upload = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { set({ image: await readImage(file, 900) }); setError(''); } catch (err) { setError(err.message); }
    setBusy(false);
  };
  const place = (e) => {
    const r = stage.current.getBoundingClientRect();
    set({ x: Math.round(Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100))), y: Math.round(Math.min(97, Math.max(8, ((e.clientY - r.top) / r.height) * 100))) });
  };
  const submit = () => {
    if (!design.text.trim() && !design.image) { setError('Add a photo or some text first.'); return; }
    add({ productId: 'studio', size, material: paper, design: { ...design, id: newId() } });
  };

  return (
    <>
      <PageHead title="Poster creator" sub="Upload a photo, add your words and see the price before you order. We send a proof before printing (simulated in this demo)." />
      <div className="wrap grid items-start gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:py-12">
        <div className="lg:sticky lg:top-24">
          <div className="flex justify-center rounded-[10px] bg-[var(--wall)] px-6 py-10 sm:py-14">
            <div ref={stage} className={cn('relative w-full max-w-[360px] touch-none select-none', framed && 'framed framed-oak !p-[5%]')}
              onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); place(e); }} onPointerMove={(e) => drag.current && place(e)} onPointerUp={() => { drag.current = false; }}>
              <span className="sheet !p-0 shadow-lift"><DesignArt design={design} /></span>
              <span className="pointer-events-none absolute left-2 top-2 rounded-[4px] bg-card/90 px-2 py-1 text-[0.7rem] font-medium">Drag on the poster to move the text</span>
            </div>
          </div>
          <p className="t-caption mt-3 text-center text-muted">Preview at {size} ({SIZES.find((x) => x.id === size).dims}). Colours on screen may differ slightly from print.</p>
        </div>

        <div className="space-y-6">
          <section>
            <h2 className="t-section mb-3">1. Photo</h2>
            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-x btn-line cursor-pointer"><ImagePlus size={17} />{busy ? 'Reading…' : design.image ? 'Change photo' : 'Upload photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} />
              </label>
              {design.image && <button type="button" className="link cursor-pointer text-sm" onClick={() => set({ image: '' })}>Remove photo</button>}
            </div>
            <p className="t-caption mt-2 text-muted">JPG, PNG or WebP up to 10 MB. It stays in this browser.</p>
            <div className="mt-3"><Slider label="Photo height" value={design.imageFit} min={30} max={95} onChange={(v) => set({ imageFit: v })} /></div>
          </section>

          <section className="space-y-3">
            <h2 className="t-section">2. Text</h2>
            <Field label="Main line" value={design.text} maxLength={28} onChange={(e) => set({ text: e.target.value })} />
            <Field label="Small line" value={design.sub} maxLength={36} onChange={(e) => set({ sub: e.target.value })} />
            <div>
              <p className="label">Font</p>
              <div className="grid grid-cols-2 gap-2">
                {FONTS.map(([id, label, family, weight]) => (
                  <button type="button" key={id} aria-pressed={design.font === id} onClick={() => set({ font: id })} className={cn('option !py-2.5 text-base', design.font === id && '!border-ink')} style={{ fontFamily: family, fontWeight: weight }}>{label}</button>
                ))}
              </div>
            </div>
            <div><p className="label">Text colour</p><div className="flex flex-wrap gap-2">{TEXT_COLOURS.map((c) => <Swatch key={c} colour={c} on={design.color === c} label={`Text colour ${c}`} onClick={() => set({ color: c })} />)}</div></div>
            <div><p className="label">Background</p><div className="flex flex-wrap gap-2">{BACKGROUNDS.map((c) => <Swatch key={c} colour={c} on={design.bg === c} label={`Background ${c}`} onClick={() => set({ bg: c })} />)}</div></div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Slider label="Left to right" value={design.x} min={5} max={95} onChange={(v) => set({ x: v })} />
              <Slider label="Top to bottom" value={design.y} min={8} max={97} onChange={(v) => set({ y: v })} />
              <Slider label="Text size" value={design.scale} min={50} max={180} onChange={(v) => set({ scale: v })} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="t-section">3. Size and paper</h2>
            <Choice label="Size" value={size} onChange={setSize} options={SIZES.map((x) => [x.id, x.id, x.dims])} />
            <Choice label="Paper" cols={2} value={paper} onChange={setPaper} options={MATERIALS.map((m) => [m.id, m.label, m.note])} />
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={framed} onChange={(e) => setFramed(e.target.checked)} />Preview in a frame (frames are not sold)</label>
          </section>

          <section className="rounded-[10px] border border-line bg-card p-5">
            <div className="flex items-baseline justify-between"><p className="text-sm text-muted">Estimated price</p><p><span className="tnum text-2xl font-semibold">{inr(price)}</span> <s className="tnum text-sm text-faint">{inr(mrp)}</s></p></div>
            <p className="t-caption mt-1 text-muted">{size} on {materialOf(paper).label.toLowerCase()}. Delivery calculated at checkout.</p>
            {error && <p className="mt-3 text-sm font-medium text-danger" role="alert">{error}</p>}
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
              <Button size="lg" onClick={submit}>Add my poster to cart</Button>
              <Button size="lg" variant="ghost" onClick={() => setDesign(blankDesign)}><RotateCcw size={16} />Start over</Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

/* ============ poster picker shared by the room, wall and combo tools ============ */

function Picker({ onPick, chosen = [], max, note }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const items = listed(s).filter((p) => !p.customisable && p.stock > 0 && (!cat || p.category === cat) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div>
      <div className="flex gap-2">
        <div className="relative grow"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" /><input type="search" className="field !h-10 !pl-9" placeholder="Find a poster" aria-label="Find a poster" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="field !h-10 !w-36" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All</option>{s.categories.filter((c) => c.id !== 'custom').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {note && <p className="t-caption mt-2 text-muted">{note}</p>}
      <div className="scroll-thin mt-3 grid max-h-[26rem] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
        {items.map((p) => {
          const n = chosen.filter((id) => id === p.id).length;
          const full = max && chosen.length >= max && !n;
          return (
            <button type="button" key={p.id} onClick={() => onPick(p)} disabled={full} aria-pressed={n > 0} className={cn('relative cursor-pointer rounded-[6px] p-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40', n ? 'bg-primary-soft ring-2 ring-primary' : 'hover:bg-elevated')}>
              <Poster item={p} />
              <span className="mt-1 block truncate text-[0.72rem] font-medium">{p.name}</span>
              <span className="tnum block text-[0.7rem] text-muted">{inr(p.price)}</span>
              {n > 0 && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white"><Check size={12} strokeWidth={3} /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============ room preview ============ */

const ROOMS = {
  bedroom: { label: 'Bedroom', floor: '#B9A387', furniture: [['bed', 18, 64, 64, 24, '#E9E1D3'], ['head', 22, 52, 56, 13, '#8B6A4E'], ['lamp', 8, 58, 7, 18, '#4F5339']] },
  living: { label: 'Living room', floor: '#A88E70', furniture: [['sofa', 16, 62, 68, 20, '#6B6A55'], ['arm', 14, 58, 8, 22, '#5C5B48'], ['arm2', 78, 58, 8, 22, '#5C5B48'], ['plant', 90, 50, 6, 32, '#3F5A3C']] },
  office: { label: 'Office', floor: '#9C8B76', furniture: [['desk', 24, 62, 52, 6, '#7A5C43'], ['leg', 27, 68, 3, 16, '#5E4633'], ['leg2', 70, 68, 3, 16, '#5E4633'], ['screen', 40, 48, 18, 13, '#25211D'], ['chair', 44, 66, 12, 18, '#3B3A36']] },
  cafe: { label: 'Café', floor: '#8E7559', furniture: [['counter', 8, 60, 50, 24, '#6E4F37'], ['top', 6, 58, 54, 3, '#D8C9B0'], ['table', 70, 66, 16, 4, '#7A5C43'], ['stem', 77, 70, 2, 14, '#3B3A36']] },
};
const WALLS = [['#EDE6D9', 'Ivory'], ['#DCCFBB', 'Sand'], ['#C9CDB8', 'Sage'], ['#D8BFAE', 'Clay'], ['#9AA3A8', 'Slate'], ['#3A3631', 'Charcoal']];
const WIDTH = { A4: 10, A3: 14, A2: 19, A1: 26 };

export function Room() {
  const s = useStore();
  const { addMany } = useShop();
  const [params] = useSearchParams();
  const first = s.products.find((p) => p.id === params.get('add'));
  const start = first ? [{ uid: newId(), productId: first.id, size: 'A3', x: 50, y: 32 }] : [];
  const [room, setRoom] = useState('living');
  const [wall, setWall] = useState(WALLS[0][0]);
  const [items, setItems] = useState(start);
  const [active, setActive] = useState(start[0]?.uid || null);
  const [picking, setPicking] = useState(false);
  const stage = useRef(null);
  const drag = useRef(null);
  const current = items.find((i) => i.uid === active);
  const patch = (uid, change) => setItems((list) => list.map((i) => (i.uid === uid ? { ...i, ...change } : i)));
  const add = (p) => {
    const item = { uid: newId(), productId: p.id, size: 'A3', x: 30 + ((items.length * 18) % 45), y: 30 };
    setItems((list) => [...list, item]); setActive(item.uid); setPicking(false);
  };
  const move = (e) => {
    if (!drag.current) return;
    const r = stage.current.getBoundingClientRect();
    patch(drag.current, { x: Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(50, Math.max(8, ((e.clientY - r.top) / r.height) * 100)) });
  };
  const total = items.reduce((a, i) => a + variantPrice(s.products.find((p) => p.id === i.productId), i.size).price, 0);
  const buy = () => addMany(items.map((i) => ({ productId: i.productId, size: i.size })), { message: `${items.length} poster${items.length > 1 ? 's' : ''} added from your room` });
  const scene = ROOMS[room];
  const dark = wall === '#3A3631';

  return (
    <>
      <PageHead title="Room preview" sub="Pick a room and wall colour, place posters, drag them into position and try different sizes." />
      <div className="wrap grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-12">
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            {Object.entries(ROOMS).map(([id, r]) => <button type="button" key={id} className={cn('chip cursor-pointer !min-h-9', room === id && 'chip-active')} aria-pressed={room === id} onClick={() => setRoom(id)}>{r.label}</button>)}
          </div>
          <div ref={stage} className="relative aspect-[16/10] touch-none select-none overflow-hidden rounded-[10px] transition-colors duration-500" style={{ background: wall }}
            onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}>
            <div className="absolute inset-x-0 bottom-0 h-[16%] transition-colors" style={{ background: scene.floor }} />
            <div className="absolute inset-x-0 bottom-[16%] h-[1.2%] bg-black/10" />
            {scene.furniture.map(([key, x, y, w, h, c]) => <div key={key} className="absolute rounded-[3px] transition-all duration-500" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, background: c }} />)}
            {items.map((i) => {
              const p = s.products.find((x) => x.id === i.productId);
              return (
                <button type="button" key={i.uid} aria-label={`${p.name}, ${i.size}. Drag to move.`} onPointerDown={(e) => { e.preventDefault(); setActive(i.uid); drag.current = i.uid; stage.current.setPointerCapture?.(e.pointerId); }}
                  className={cn('absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing', active === i.uid && 'outline outline-2 outline-offset-4 outline-primary')} style={{ left: `${i.x}%`, top: `${i.y}%`, width: `${WIDTH[i.size]}%`, transition: drag.current === i.uid ? 'none' : 'width 300ms ease' }}>
                  <Poster item={p} className="framed !border-[3px] sm:!border-[5px]" />
                </button>
              );
            })}
            {!items.length && <p className={cn('absolute inset-x-0 top-[30%] text-center text-sm', dark ? 'text-white/80' : 'text-ink-2')}>Add a poster to start your wall.</p>}
          </div>
          <div className="mt-4">
            <p className="label">Wall colour</p>
            <div className="flex flex-wrap gap-2">{WALLS.map(([c, label]) => <Swatch key={c} colour={c} label={label} on={wall === c} onClick={() => setWall(c)} />)}</div>
          </div>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="flex gap-2">
            <Button className="grow" onClick={() => setPicking(true)}><Plus size={16} />Add poster</Button>
            <Button variant="outline" onClick={() => { setItems([]); setActive(null); }} disabled={!items.length}><RotateCcw size={15} />Reset</Button>
          </div>
          {current ? (
            <div className="rounded-[10px] border border-line bg-card p-4">
              <p className="text-sm font-semibold">{s.products.find((p) => p.id === current.productId).name}</p>
              <p className="label mt-3">Size on the wall</p>
              <Choice label="Size" value={current.size} onChange={(size) => patch(current.uid, { size })} options={SIZES.map((x) => [x.id, x.id])} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Slider label="Across" value={Math.round(current.x)} min={5} max={95} onChange={(v) => patch(current.uid, { x: v })} />
                <Slider label="Height" value={Math.round(current.y)} min={8} max={50} onChange={(v) => patch(current.uid, { y: v })} />
              </div>
              <button type="button" className="mt-2 flex cursor-pointer items-center gap-1.5 text-sm text-danger" onClick={() => { setItems((l) => l.filter((x) => x.uid !== current.uid)); setActive(null); }}><Trash2 size={14} />Remove from wall</button>
            </div>
          ) : <p className="text-sm text-muted">Select a poster on the wall to change its size or position.</p>}
          {items.length > 0 && (
            <div className="rounded-[10px] bg-[var(--wall)] p-4">
              <ul className="space-y-1.5 text-sm">
                {items.map((i) => { const p = s.products.find((x) => x.id === i.productId); return <li key={i.uid} className="flex justify-between gap-2"><button type="button" className="cursor-pointer truncate text-left hover:text-primary" onClick={() => setActive(i.uid)}>{p.name} · {i.size}</button><span className="tnum">{inr(variantPrice(p, i.size).price)}</span></li>; })}
              </ul>
              <p className="mt-3 flex justify-between border-t border-line-2 pt-3 font-semibold"><span>Total, matte paper</span><span className="tnum">{inr(total)}</span></p>
              <Button size="lg" className="mt-3 w-full" onClick={buy}>Add all {items.length} to cart</Button>
            </div>
          )}
        </aside>
      </div>
      <Dialog open={picking} onClose={() => setPicking(false)} title="Choose a poster" size="lg"><Picker onPick={add} /></Dialog>
    </>
  );
}

/* ============ gallery wall builder ============ */

// Each slot: [left %, top %, width %, size]
const LAYOUTS = {
  trio: { label: 'Row of three', slots: [[22, 50, 22, 'A3'], [50, 50, 22, 'A3'], [78, 50, 22, 'A3']] },
  grid: { label: 'Grid of four', slots: [[37, 30, 18, 'A4'], [63, 30, 18, 'A4'], [37, 72, 18, 'A4'], [63, 72, 18, 'A4']] },
  salon: { label: 'Salon of five', slots: [[50, 48, 26, 'A2'], [21, 32, 15, 'A4'], [21, 72, 15, 'A4'], [79, 32, 15, 'A4'], [79, 72, 15, 'A4']] },
  stairs: { label: 'Staircase', slots: [[25, 62, 20, 'A3'], [50, 48, 20, 'A3'], [75, 34, 20, 'A3']] },
};

function comboLine(s, slots) {
  const full = slots.reduce((a, x) => a + variantPrice(s.products.find((p) => p.id === x.productId), x.size).price, 0);
  const pct = comboPct(slots.length);
  return { full, pct, saved: Math.round(full * (pct / 100)), final: full - Math.round(full * (pct / 100)) };
}

export function Wall() {
  const s = useStore();
  const { addMany } = useShop();
  const [layout, setLayout] = useState('salon');
  const [picks, setPicks] = useState({});
  const [slot, setSlot] = useState(null);
  const [wall, setWall] = useState(WALLS[1][0]);
  const [scale, setScale] = useState(0);
  const sizes = ['A4', 'A3', 'A2', 'A1'];
  const sized = (base) => sizes[Math.min(3, Math.max(0, sizes.indexOf(base) + scale))];
  const slots = LAYOUTS[layout].slots;
  const filled = slots.map((x, i) => ({ i, productId: picks[`${layout}-${i}`], size: sized(x[3]) })).filter((x) => x.productId);
  const price = comboLine(s, filled);
  const lowStock = filled.find((x) => stockFor(s.products.find((p) => p.id === x.productId), x.size) < 1);
  const buy = () => addMany(filled.map((x) => ({ productId: x.productId, size: x.size, combo: `wall-${layout}` })), { message: `Gallery wall added with ${price.pct}% off` });
  const autofill = () => {
    const pool = listed(s).filter((p) => !p.customisable && p.featured && p.stock > 0);
    setPicks((now) => ({ ...now, ...Object.fromEntries(slots.map((_, i) => [`${layout}-${i}`, pool[(i * 3) % pool.length].id])) }));
  };

  return (
    <>
      <PageHead title="Gallery wall builder" sub={`Choose a layout, fill each frame and get a set discount: ${COMBO_TIERS.map((t) => `${t.pct}% off ${t.min}+`).reverse().join(', ')}.`} />
      <div className="wrap grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-12">
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            {Object.entries(LAYOUTS).map(([id, l]) => <button type="button" key={id} className={cn('chip cursor-pointer !min-h-9', layout === id && 'chip-active')} aria-pressed={layout === id} onClick={() => setLayout(id)}>{l.label}</button>)}
          </div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-[10px] transition-colors duration-500" style={{ background: wall }}>
            <AnimatePresence mode="popLayout">
              {slots.map(([x, y, w, base], i) => {
                const p = s.products.find((q) => q.id === picks[`${layout}-${i}`]);
                const scaleW = w * [0.8, 1, 1.2, 1.4][scale + 1 > 3 ? 3 : scale + 1];
                return (
                  <motion.button type="button" key={`${layout}-${i}`} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, delay: i * 0.04 }}
                    onClick={() => setSlot(i)} aria-label={p ? `Frame ${i + 1}: ${p.name}. Change` : `Frame ${i + 1}: choose a poster`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer" style={{ left: `${x}%`, top: `${y}%`, width: `${scaleW}%` }}>
                    {p ? <Poster item={p} className="framed !border-[3px] sm:!border-[5px]" />
                      : <span className="flex aspect-[300/420] items-center justify-center border-2 border-dashed border-ink/30 bg-white/30 text-ink-2"><Plus size={20} /></span>}
                    <span className="mt-1 block text-center text-[0.65rem] font-semibold text-ink/70">{sized(base)}</span>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-6">
            <div><p className="label">Wall colour</p><div className="flex flex-wrap gap-2">{WALLS.slice(0, 5).map(([c, label]) => <Swatch key={c} colour={c} label={label} on={wall === c} onClick={() => setWall(c)} />)}</div></div>
            <div><p className="label">Overall size</p>
              <div className="flex items-center gap-2">
                <button type="button" className="icon-btn border border-line-2" onClick={() => setScale((v) => Math.max(-1, v - 1))} disabled={scale <= -1} aria-label="Smaller"><Minus size={15} /></button>
                <span className="w-20 text-center text-sm font-medium">{['Compact', 'Standard', 'Large', 'Statement'][scale + 1]}</span>
                <button type="button" className="icon-btn border border-line-2" onClick={() => setScale((v) => Math.min(2, v + 1))} disabled={scale >= 2} aria-label="Larger"><Plus size={15} /></button>
              </div>
            </div>
            <button type="button" className="link cursor-pointer text-sm" onClick={autofill}>Fill with our picks</button>
            <button type="button" className="link cursor-pointer text-sm" onClick={() => setPicks({})}>Clear frames</button>
          </div>
        </div>
        <aside className="rounded-[10px] border border-line bg-card p-5 lg:sticky lg:top-24">
          <h2 className="t-section">Your wall</h2>
          <p className="mt-1 text-sm text-muted">{filled.length} of {slots.length} frames filled. Click a frame to choose a poster.</p>
          <ul className="mt-4 space-y-2 text-sm">
            {filled.map((x) => { const p = s.products.find((q) => q.id === x.productId); return <li key={x.i} className="flex items-center gap-2"><span className="w-7 shrink-0"><Poster item={p} /></span><span className="grow truncate">{p.name} · {x.size}</span><span className="tnum">{inr(variantPrice(p, x.size).price)}</span></li>; })}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-2">Prints</dt><dd className="tnum">{inr(price.full)}</dd></div>
            <div className="flex justify-between text-success"><dt>Set discount {price.pct ? `(${price.pct}%)` : ''}</dt><dd className="tnum">{price.saved ? `− ${inr(price.saved)}` : '—'}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Set price</dt><dd className="tnum">{inr(price.final)}</dd></div>
          </dl>
          {lowStock && <p className="mt-3 text-sm text-danger">One poster isn’t available in {lowStock.size}. Choose another size or poster.</p>}
          <Button size="lg" className="mt-4 w-full" disabled={filled.length < 2 || !!lowStock} onClick={buy}>{filled.length < 2 ? 'Fill at least two frames' : 'Add the wall to cart'}</Button>
          <p className="t-caption mt-2 text-muted">Prints on matte paper. Frames are shown for illustration only.</p>
        </aside>
      </div>
      <Dialog open={slot !== null} onClose={() => setSlot(null)} title={`Frame ${(slot ?? 0) + 1}`} size="lg">
        <Picker onPick={(p) => { setPicks((now) => ({ ...now, [`${layout}-${slot}`]: p.id })); setSlot(null); }} chosen={[picks[`${layout}-${slot}`]].filter(Boolean)} />
      </Dialog>
    </>
  );
}

/* ============ combo builder ============ */

export function Bundle() {
  const s = useStore();
  const { addMany } = useShop();
  const [target, setTarget] = useState(3);
  const [chosen, setChosen] = useState([]);
  const [size, setSize] = useState('A4');
  const pick = (p) => setChosen((now) => (now.includes(p.id) ? now.filter((x) => x !== p.id) : now.length < target ? [...now, p.id] : now));
  const lines = chosen.map((productId) => ({ productId, size }));
  const price = comboLine(s, lines);
  const shortBy = target - chosen.length;
  const unavailable = chosen.find((id) => stockFor(s.products.find((p) => p.id === id), size) < 1);
  const buy = () => { if (addMany(lines.map((l) => ({ ...l, combo: `combo-${newId()}` })).map((l, _, all) => ({ ...l, combo: all[0].combo })), { message: `Combo of ${chosen.length} added with ${price.pct}% off` })) setChosen([]); };

  return (
    <>
      <PageHead title="Combo builder" sub="Choose how many posters you want, pick any designs and the set discount is applied automatically in your cart." />
      <div className="wrap grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-12">
        <div>
          <div className="mb-5 grid grid-cols-3 gap-2 sm:max-w-md" role="radiogroup" aria-label="Combo size">
            {[2, 3, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={target === n} className="option items-center text-center" onClick={() => { setTarget(n); setChosen((c) => c.slice(0, n)); }}>
                <span className="text-lg font-semibold">Buy {n}</span><span className="t-caption text-primary">{comboPct(n)}% off</span>
              </button>
            ))}
          </div>
          <Picker onPick={pick} chosen={chosen} max={target} note={shortBy > 0 ? `Pick ${shortBy} more poster${shortBy > 1 ? 's' : ''}.` : 'Your combo is full. Tap a poster again to swap it out.'} />
        </div>
        <aside className="rounded-[10px] border border-line bg-card p-5 lg:sticky lg:top-24">
          <h2 className="t-section">Your combo</h2>
          <div className="mt-3 flex gap-2">
            {Array.from({ length: target }, (_, i) => {
              const p = s.products.find((x) => x.id === chosen[i]);
              return <span key={i} className="relative w-1/5">{p ? <><Poster item={p} /><button type="button" className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-ink text-paper" onClick={() => pick(p)} aria-label={`Remove ${p.name}`}><X size={11} /></button></> : <span className="block aspect-[300/420] rounded-[2px] border border-dashed border-line-2" />}</span>;
            })}
          </div>
          <p className="label mt-5">Size for every poster</p>
          <Choice label="Size" value={size} onChange={setSize} options={SIZES.map((x) => [x.id, x.id])} />
          <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-2">Original price</dt><dd className="tnum"><s className="text-faint">{inr(price.full)}</s></dd></div>
            <div className="flex justify-between text-success"><dt>Combo discount ({comboPct(target)}%)</dt><dd className="tnum">{chosen.length === target ? `− ${inr(price.saved)}` : '—'}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Combo price</dt><dd className="tnum">{inr(chosen.length === target ? price.final : price.full)}</dd></div>
          </dl>
          {unavailable && <p className="mt-3 text-sm text-danger">One poster is sold out in {size}. Try another size.</p>}
          <Button size="lg" className="mt-4 w-full" disabled={shortBy > 0 || !!unavailable} onClick={buy}>{shortBy > 0 ? `Pick ${shortBy} more` : 'Add combo to cart'}</Button>
        </aside>
      </div>
    </>
  );
}

/* ============ gift cards ============ */

const AMOUNTS = [500, 1000, 2000, 5000];

export function GiftCards() {
  const s = useStore();
  const customer = currentCustomer(s);
  const [form, setForm] = useState({ amount: 1000, to: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [paying, setPaying] = useState(false);
  const [phase, setPhase] = useState('ready');
  const [code, setCode] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const next = { ...(form.to.trim().length < 2 && { to: 'Enter the recipient’s name' }), ...(!isEmail(form.email) && { email: 'Enter a valid email address' }) };
    setErrors(next);
    if (!Object.keys(next).length) setPaying(true);
  };
  const pay = () => {
    setPhase('working');
    setTimeout(() => {
      const r = buyGiftCard(form);
      setPhase('ready'); setPaying(false);
      if (r.ok) { setCode(r.code); toast('Gift card created (demo)'); } else toast(r.error, 'info');
    }, 900);
  };
  return (
    <>
      <PageHead title="Gift cards" sub="Let them choose their own wall. Cards never expire and work on any poster." />
      <div className="wrap grid items-start gap-10 py-8 lg:grid-cols-2 lg:py-12">
        <motion.div key={form.amount} initial={{ rotate: -1.5, opacity: 0.6 }} animate={{ rotate: 0, opacity: 1 }} transition={{ duration: 0.4 }} className="aspect-[1.6] max-w-lg rounded-[14px] bg-[var(--charcoal)] p-7 text-[#FFFCF7] shadow-lift sm:p-9">
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-start justify-between"><p className="text-lg font-semibold">{s.settings.storeName}</p><Gift size={22} /></div>
            <div><p className="text-5xl font-medium tracking-tight">{inr(form.amount)}</p><p className="mt-2 text-sm text-[#CFC6B7]">For {form.to || 'someone special'}{form.message && ` · “${form.message.slice(0, 50)}${form.message.length > 50 ? '…' : ''}”`}</p></div>
          </div>
        </motion.div>
        <div>
          {code ? (
            <div className="rounded-[10px] border border-line bg-card p-6">
              <p className="flex items-center gap-2 font-semibold text-success"><Check size={18} />Gift card ready</p>
              <p className="mt-3 text-sm text-ink-2">In a live store we’d email this to {form.email}. In this demo, copy the code and use it at checkout.</p>
              <button type="button" className="mt-4 flex w-full cursor-pointer items-center justify-between rounded-[6px] border border-dashed border-ink px-4 py-3 font-semibold tracking-wider" onClick={() => { navigator.clipboard?.writeText(code); toast('Code copied'); }}>{code}<Copy size={16} /></button>
              <div className="mt-4 flex gap-3"><Button onClick={() => { setCode(''); setForm({ ...form, to: '', email: '', message: '' }); }}>Buy another</Button>{customer && <Link to="/account/gift-cards" className="btn-x btn-line !min-h-10">See my cards</Link>}</div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <div><p className="label">Amount</p><Choice label="Amount" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} options={AMOUNTS.map((a) => [a, inr(a)])} /></div>
              <Field label="Recipient name" value={form.to} error={errors.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
              <Field label="Recipient email" type="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <Field as="textarea" rows={2} label="Message (optional)" maxLength={140} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              <Button type="submit" size="lg" className="w-full">Buy for {inr(form.amount)}</Button>
              <p className="t-caption text-muted">Demo purchase: no money moves and no email is sent.</p>
            </form>
          )}
        </div>
      </div>
      <Dialog open={paying} onClose={() => phase !== 'working' && setPaying(false)} title="Demo payment" subtitle="This is a simulation. No money moves." size="sm">
        <div className="rounded-[6px] bg-elevated p-4 text-center"><p className="t-caption text-muted">Gift card for {form.to}</p><p className="tnum mt-1 text-3xl font-semibold">{inr(form.amount)}</p></div>
        <Button size="lg" className="mt-4 w-full" loading={phase === 'working'} onClick={pay}>{phase === 'working' ? 'Confirming' : 'Approve demo payment'}</Button>
      </Dialog>
    </>
  );
}

/* ============ compare ============ */

export function Compare() {
  const s = useStore();
  const { add } = useShop();
  const items = s.compare.map((id) => s.products.find((p) => p.id === id)).filter(Boolean);
  const rows = useMemo(() => [
    ['Price (A4 matte)', (p) => <span className="tnum font-semibold">{inr(p.price)} <s className="font-normal text-faint">{inr(p.mrp)}</s></span>],
    ['Price range', (p) => <span className="tnum">{inr(variantPrice(p, 'A4').price)} to {inr(variantPrice(p, 'A1', 'canvas').price)}</span>],
    ['Rating', (p) => { const r = ratingOf(s, p.id); return r.count ? <span className="flex items-center gap-1.5"><Stars value={r.avg} size={13} />{r.avg} ({r.count})</span> : 'No reviews'; }],
    ['Category', (p) => s.categories.find((c) => c.id === p.category)?.name],
    ['Sizes in stock', (p) => inStockSizes(p).join(', ') || 'Sold out'],
    ['Papers', (p) => (p.papers || []).map((m) => materialOf(m).label).join(', ')],
    ['Availability', (p) => (p.stock > 0 ? `${p.stock} in stock` : 'Sold out')],
  ], [s]);
  if (!items.length) {
    return <div className="wrap section"><EmptyState icon={Columns3} title="Nothing to compare yet" sub="Tap “Compare” on up to three posters to see them side by side." action={<Link to="/shop" className="btn-x btn-red">Browse posters</Link>} /></div>;
  }
  return (
    <>
      <PageHead title="Compare posters" sub="Up to three posters side by side." />
      <div className="wrap overflow-x-auto py-8 lg:py-12">
        <table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-40" />
              {items.map((p) => (
                <th key={p.id} className="px-3 pb-4 text-left align-top font-normal">
                  <Link to={`/product/${p.id}`} className="tile block"><Poster item={p} /></Link>
                  <div className="mt-3 flex items-start justify-between gap-2"><Link to={`/product/${p.id}`} className="text-base font-semibold hover:text-primary">{p.name}</Link><button type="button" className="icon-btn !h-8 !w-8 shrink-0" onClick={() => toggleCompare(p.id)} aria-label={`Remove ${p.name}`}><X size={15} /></button></div>
                </th>
              ))}
              {Array.from({ length: 3 - items.length }, (_, i) => <th key={i} className="px-3 align-top"><Link to="/shop" className="flex aspect-[3/4] items-center justify-center rounded-[6px] border border-dashed border-line-2 text-sm text-muted hover:border-ink">Add a poster</Link></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, get]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="py-3 pr-3 text-left font-medium text-muted">{label}</th>
                {items.map((p) => <td key={p.id} className="px-3 py-3 align-top">{get(p)}</td>)}
                {Array.from({ length: 3 - items.length }, (_, i) => <td key={i} />)}
              </tr>
            ))}
            <tr className="border-t border-line">
              <th />
              {items.map((p) => <td key={p.id} className="px-3 py-4">{p.customisable ? <Link to={`/product/${p.id}`} className="btn-x btn-ink w-full !min-h-10 text-sm">Personalise</Link> : <Button className="w-full" disabled={!p.stock} onClick={() => add({ productId: p.id, size: inStockSizes(p)[0] })}>Add to cart</Button>}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
