import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Select } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { cn } from '../../lib/utils';
import { useStore } from '../lib/db';
import { MATERIALS, SIZES, discountPct, offerStatus, stockFor } from '../lib/pricing';
import { listed, ratingOf } from '../lib/catalog';
import { COLOURS } from '../data/extras';
import { ProductCard, ProductGrid } from '../components/shop';
import { Stagger } from '../components/fx';

const PAGE = 12;
const PRICE_RANGES = [
  ['', 'Any price', () => true],
  ['under-300', 'Under ₹300', (p) => p < 300],
  ['300-399', '₹300 to ₹399', (p) => p >= 300 && p < 400],
  ['400-499', '₹400 to ₹499', (p) => p >= 400 && p < 500],
  ['500-plus', '₹500 and above', (p) => p >= 500],
];

function Filters({ params, set, s, products }) {
  const one = (key) => params.get(key) || '';
  const many = (key) => (params.get(key) || '').split(',').filter(Boolean);
  const flip = (key, value) => { const now = many(key); set(key, (now.includes(value) ? now.filter((x) => x !== value) : [...now, value]).join(',')); };
  const radio = (name, value, label, count) => (
    <label key={value || 'all'} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
      <input type="radio" name={name} className="h-4 w-4 accent-[var(--studio-action)]" checked={one(name) === value} onChange={() => set(name, value)} />
      <span className={one(name) === value ? 'grow font-semibold' : 'grow text-ink-2'}>{label}</span>
      {count !== undefined && <span className="tnum text-xs text-faint">{count}</span>}
    </label>
  );
  const box = (key, value, label) => (
    <label key={value} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={many(key).includes(value)} onChange={() => flip(key, value)} />{label}
    </label>
  );
  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="eyebrow mb-2">Category</legend>
        {radio('category', '', 'All posters', products.length)}
        {s.categories.map((c) => radio('category', c.id, c.name, products.filter((p) => p.category === c.id).length))}
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-2">Room and mood</legend>
        {radio('collection', '', 'Any')}
        {[...s.collections.rooms, ...s.collections.moods].map((c) => radio('collection', c.id, c.name))}
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-2">Price (A4)</legend>
        {PRICE_RANGES.map(([id, label]) => radio('price', id, label))}
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-2">Size in stock</legend>
        <div className="grid grid-cols-2">{SIZES.map((x) => box('size', x.id, x.id))}</div>
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-2">Paper</legend>
        {MATERIALS.map((m) => box('paper', m.id, m.label))}
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-2">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {COLOURS.map(([id, label, hex]) => {
            const on = many('colour').includes(id);
            return (
              <button type="button" key={id} onClick={() => flip('colour', id)} aria-pressed={on} aria-label={label} title={label}
                className={cn('h-8 w-8 cursor-pointer rounded-full border-2 transition-transform hover:scale-110', on ? 'border-ink' : 'border-card')} style={{ background: hex, boxShadow: '0 0 0 1px var(--studio-border-strong)' }} />
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-2">Availability</legend>
        {[['instock', 'In stock only'], ['deals', '25% off or more'], ['rated', '4 stars and up']].map(([key, label]) => (
          <label key={key} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={params.get(key) === '1'} onChange={(e) => set(key, e.target.checked ? '1' : '')} />{label}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

export default function Shop() {
  const s = useStore();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(false);
  const [loading, setLoading] = useState(true);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 280); return () => clearTimeout(t); }, []);
  useEffect(() => setShown(PAGE), [params]);

  const set = (key, value) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  const products = listed(s);
  const q = params.get('q') || '';
  const view = params.get('view') === 'list' ? 'list' : 'grid';
  const category = s.categories.find((c) => c.id === params.get('category'));
  const collection = [...s.collections.rooms, ...s.collections.moods].find((c) => c.id === params.get('collection'));
  const offer = s.offers.find((o) => o.id === params.get('offer') && offerStatus(o) === 'live');
  const SORTS = {
    popular: ['Most popular', (a, b) => b.sold - a.sold],
    newest: ['Newest first', (a, b) => b.createdAt.localeCompare(a.createdAt)],
    rating: ['Highest rated', (a, b) => ratingOf(s, b.id).avg - ratingOf(s, a.id).avg || b.sold - a.sold],
    'price-asc': ['Price: low to high', (a, b) => a.price - b.price],
    'price-desc': ['Price: high to low', (a, b) => b.price - a.price],
  };
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'popular';
  const list = (key) => (params.get(key) || '').split(',').filter(Boolean);

  const results = useMemo(() => {
    const names = new Map(s.categories.map((c) => [c.id, c.name]));
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const range = PRICE_RANGES.find(([id]) => id === (params.get('price') || ''))?.[2] || (() => true);
    const sizes = list('size'); const papers = list('paper'); const colours = list('colour');
    return products
      .filter((p) => {
        const text = `${p.name} ${names.get(p.category) || ''} ${p.description}`.toLowerCase();
        return words.every((w) => text.includes(w))
          && (!category || p.category === category.id)
          && (!collection || collection.productIds.includes(p.id))
          && (!offer || !offer.categories.length || offer.categories.includes(p.category))
          && range(p.price)
          && (!sizes.length || sizes.some((x) => stockFor(p, x) > 0))
          && (!papers.length || papers.every((x) => (p.papers || []).includes(x)))
          && (!colours.length || colours.some((x) => (p.colours || []).includes(x)))
          && (params.get('instock') !== '1' || p.stock > 0)
          && (params.get('deals') !== '1' || discountPct(p.price, p.mrp) >= 25)
          && (params.get('rated') !== '1' || ratingOf(s, p.id).avg >= 4);
      })
      .sort(SORTS[sort][1]);
  }, [s, params]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = (key, ids, all) => ids.map((id) => all.find((x) => x[0] === id || x.id === id)).filter(Boolean).map((x) => x[1] || x.label || x.id).join(', ');
  const chips = [
    q && ['q', `“${q}”`],
    category && ['category', category.name],
    collection && ['collection', collection.name],
    offer && ['offer', offer.title],
    params.get('price') && ['price', PRICE_RANGES.find(([id]) => id === params.get('price'))?.[1]],
    list('size').length && ['size', `Size ${list('size').join(', ')}`],
    list('paper').length && ['paper', label('paper', list('paper'), MATERIALS)],
    list('colour').length && ['colour', label('colour', list('colour'), COLOURS)],
    params.get('instock') && ['instock', 'In stock'],
    params.get('deals') && ['deals', '25% off or more'],
    params.get('rated') && ['rated', '4 stars and up'],
  ].filter(Boolean);
  const clear = () => setParams({ ...(sort !== 'popular' && { sort }), ...(view === 'list' && { view }) }, { replace: true });
  const filterProps = { params, set, s, products };
  const visible = results.slice(0, shown);
  const title = category ? category.name : collection ? collection.name : q ? 'Search results' : 'All posters';

  return (
    <>
      <div className="page-band">
        <div className="wrap pt-5 lg:pt-7">
          <nav className="flex items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
            <Link to="/" className="inline-flex items-center hover:text-ink">Home</Link><ChevronRight size={12} />
            <span className="text-ink" aria-current="page">{title}</span>
          </nav>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <h1 className="h-title">{title}</h1>
            <p className="text-sm text-ink-2">{category ? category.blurb : collection ? `Posters picked for ${collection.name.toLowerCase()} walls.` : 'Original prints in four sizes and four papers.'}</p>
          </div>
          <div className="chip-rail mt-4" role="group" aria-label="Categories">
            <button type="button" className="cat-chip" aria-pressed={!category} onClick={() => set('category', '')}>All</button>
            {s.categories.map((c) => <button type="button" key={c.id} className="cat-chip" aria-pressed={category?.id === c.id} onClick={() => set('category', c.id)}>{c.name}</button>)}
          </div>
        </div>
      </div>

      <div className="wrap pb-14 pt-3 lg:pb-16">
        <div className="grid gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
          <aside className="hidden lg:block" aria-label="Filters">
            <div className="filter-panel">
              <div className="mb-3 flex min-h-11 items-center justify-between border-b border-ink">
                <p className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal size={15} />Filters</p>
                {chips.length > 0 && <button type="button" className="link cursor-pointer text-xs" onClick={clear}>Clear all</button>}
              </div>
              <Filters {...filterProps} />
            </div>
          </aside>
          <div className="min-w-0">
            <div className="toolbar flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 grow basis-full sm:basis-52">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                <input type="search" className="field !pl-9" placeholder="Search by name or theme" aria-label="Search posters" value={q} onChange={(e) => set('q', e.target.value)} />
              </div>
              <Button variant="outline" className="!h-11 lg:!hidden" onClick={() => setSheet(true)}><SlidersHorizontal size={16} />Filters{chips.length > 0 && ` (${chips.length})`}</Button>
              <Select className="min-w-0 grow sm:w-48 sm:grow-0" value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort by">
                {Object.entries(SORTS).map(([id, [text]]) => <option key={id} value={id}>{text}</option>)}
              </Select>
              <div className="flex rounded-[var(--radius-control)] border border-line-2" role="group" aria-label="Layout">
                {[['grid', LayoutGrid, 'Grid view'], ['list', List, 'List view']].map(([id, Icon, text]) => (
                  <button type="button" key={id} className={cn('icon-btn !h-[2.625rem] !rounded-none first:!rounded-l-[var(--radius-control)] last:!rounded-r-[var(--radius-control)]', view === id && '!bg-ink text-paper')} aria-pressed={view === id} aria-label={text} onClick={() => set('view', id === 'grid' ? '' : id)}><Icon size={17} /></button>
                ))}
              </div>
            </div>

            <div className="my-3 flex min-h-8 flex-wrap items-center gap-2">
              <p className="mr-2 text-sm text-muted" role="status">{results.length} {results.length === 1 ? 'poster' : 'posters'}</p>
              {chips.map(([key, text]) => <button type="button" key={key} className="chip cursor-pointer" onClick={() => set(key, '')} aria-label={`Remove filter ${text}`}>{text}<X size={13} /></button>)}
              {chips.length > 0 && <button type="button" className="link cursor-pointer text-sm" onClick={clear}>Clear all</button>}
            </div>

            {loading ? (
              <div className="grid-products" role="status" aria-label="Loading posters">
                {Array.from({ length: 6 }, (_, i) => <div key={i}><Skeleton className="aspect-[3/4]" /><Skeleton className="mt-3 h-4 w-3/4" /><Skeleton className="mt-2 h-4 w-1/3" /></div>)}
              </div>
            ) : !results.length ? (
              <EmptyState title="No posters match" sub="Try a different word or remove a filter." action={<Button onClick={clear}>Clear filters</Button>} />
            ) : view === 'list' ? (
              <Stagger className="space-y-5">{visible.map((p) => <ProductCard key={p.id} product={p} layout="list" />)}</Stagger>
            ) : <ProductGrid products={visible} cols={3} />}

            {!loading && results.length > shown && (
              <div className="mt-10 flex flex-col items-center gap-3">
                <p className="text-sm text-muted">Showing {shown} of {results.length}</p>
                <div className="h-1 w-48 overflow-hidden rounded-full bg-elevated"><div className="h-full bg-primary" style={{ width: `${(shown / results.length) * 100}%` }} /></div>
                <Button variant="outline" size="lg" onClick={() => setShown((n) => n + PAGE)}>Load more posters</Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filters" footer={<Button className="w-full" size="lg" onClick={() => setSheet(false)}>Show {results.length} posters</Button>}>
        <Filters {...filterProps} />
      </Dialog>
    </>
  );
}
