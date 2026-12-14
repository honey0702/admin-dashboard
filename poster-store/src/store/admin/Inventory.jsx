/** Stock per size, manual adjustments, movement history and stock reports. */
import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { cn, formatDateTime, inr } from '../../lib/utils';
import { adjustStock, useStore } from '../lib/db';
import { SIZES } from '../lib/pricing';
import { Field, Poster, toast } from '../components/ui';
import { AdminHead } from './AdminApp';
import { ExportButtons, Stat, Table, Tabs } from './kit';

const LOW = 5;
const tone = (n) => (n === 0 ? 'font-semibold text-danger' : n <= 2 ? 'font-semibold text-warning' : '');

function Adjust({ product, onDone }) {
  const [size, setSize] = useState(product.sizes?.[0] || 'A4');
  const [mode, setMode] = useState('add');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('Restock');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const n = Number(qty);
    const r = adjustStock(product.id, size, mode === 'add' ? n : -n, reason.trim());
    if (!r.ok) { setError(r.error); return; }
    toast('Stock updated');
    onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid grid-cols-4 gap-2">
        {SIZES.map((x) => (
          <button type="button" key={x.id} className="option !px-2 text-center" aria-pressed={size === x.id} role="radio" aria-checked={size === x.id} onClick={() => setSize(x.id)}>
            <span className="font-semibold">{x.id}</span><span className="t-caption text-muted">{product.sizeStock[x.id] ?? 0} now</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[['add', 'Add stock'], ['remove', 'Remove stock']].map(([id, label]) => <button type="button" key={id} className={cn('chip cursor-pointer justify-center', mode === id && 'chip-active')} aria-pressed={mode === id} onClick={() => { setMode(id); setReason(id === 'add' ? 'Restock' : 'Damaged'); }}>{label}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Quantity" type="number" min="1" inputMode="numeric" value={qty} error={error} onChange={(e) => { setQty(e.target.value); setError(''); }} />
        <Field label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <Button type="submit" size="lg" className="w-full">Save adjustment</Button>
    </form>
  );
}

export default function Inventory() {
  const s = useStore();
  const [tab, setTab] = useState('stock');
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState(false);
  const [adjusting, setAdjusting] = useState(null);
  const products = s.products.filter((p) => !p.hidden);
  const list = products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()) && (!only || SIZES.some((x) => (p.sizes || []).includes(x.id) && (p.sizeStock[x.id] ?? 0) <= 2)));
  const units = products.reduce((a, p) => a + p.stock, 0);
  const value = products.reduce((a, p) => a + p.stock * p.price, 0);
  const out = products.filter((p) => p.stock === 0).length;
  const low = products.filter((p) => p.stock > 0 && p.stock <= LOW).length;

  const stockRows = list.map((p) => [p.name, ...SIZES.map((x) => p.sizeStock[x.id] ?? 0), p.stock, p.sold]);
  const moveRows = s.stockMoves.map((m) => [new Date(m.at).toLocaleString('en-IN'), m.name, m.size, m.delta, m.reason]);

  return (
    <>
      <AdminHead title="Inventory" sub="Stock is tracked per size. Orders reduce it, cancellations and approved returns put it back." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Units in stock" value={units} />
        <Stat label="Stock value (A4 price)" value={inr(value)} />
        <Stat label="Low stock" value={low} note={`${LOW} or fewer units`} />
        <Stat label="Sold out" value={out} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[['stock', 'Stock by size'], ['moves', 'Movement history']]} />
      {tab === 'stock' ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 grow"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" /><input type="search" className="field !pl-9" placeholder="Search posters" aria-label="Search posters" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
            <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={only} onChange={(e) => setOnly(e.target.checked)} />Only sizes with 2 or fewer</label>
            <ExportButtons name="stock" title="Stock report" headers={['Poster', ...SIZES.map((x) => x.id), 'Total', 'Sold']} rows={stockRows} />
          </div>
          <Table head={['Poster', ...SIZES.map((x) => x.id), 'Total', '']} empty="No posters match" rows={list.map((p) => ({
            key: p.id,
            cells: [
              <span className="flex items-center gap-3"><span className="w-9 shrink-0"><Poster item={p} /></span><strong className="text-ink">{p.name}</strong></span>,
              ...SIZES.map((x) => ((p.sizes || []).includes(x.id) ? <span className={cn('tnum', tone(p.sizeStock[x.id] ?? 0))}>{p.sizeStock[x.id] ?? 0}</span> : <span className="text-faint">not sold</span>)),
              <strong className="tnum text-ink">{p.stock}</strong>,
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => setAdjusting(p)}>Adjust</Button>,
            ],
          }))} />
        </>
      ) : (
        <>
          <div className="mb-4 flex justify-end gap-2"><ExportButtons name="stock-movements" title="Stock movements" headers={['Date', 'Poster', 'Size', 'Change', 'Reason']} rows={moveRows} /></div>
          <Table head={['Date', 'Poster', 'Size', 'Change', 'Reason']} empty="No stock movements yet. Orders and adjustments appear here." rows={s.stockMoves.slice(0, 150).map((m) => ({
            key: m.id,
            cells: [formatDateTime(m.at), m.name, m.size, <strong className={cn('tnum', m.delta > 0 ? 'text-success' : 'text-danger')}>{m.delta > 0 ? `+${m.delta}` : m.delta}</strong>, m.reason],
          }))} />
        </>
      )}
      <Dialog open={!!adjusting} onClose={() => setAdjusting(null)} title={adjusting ? `Adjust stock: ${adjusting.name}` : ''}>
        {adjusting && <Adjust key={adjusting.id} product={adjusting} onDone={() => setAdjusting(null)} />}
      </Dialog>
    </>
  );
}
