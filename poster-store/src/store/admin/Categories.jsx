/** Categories, plus the room and mood collections shown on the homepage and in shop filters. */
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { deleteCategory, saveCategory, saveCollection, useStore } from '../lib/db';
import { ART_KEYS } from '../data/art';
import { Field, Poster, toast } from '../components/ui';
import { AdminHead } from './AdminApp';
import { Table, Tabs } from './kit';

function CategoryForm({ initial, onDone }) {
  const [form, setForm] = useState({ name: '', blurb: '', art: 'horizon', ...initial });
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const r = saveCategory({ ...form, blurb: form.blurb.trim() });
    if (!r.ok) { setError(r.error); return; }
    toast(initial.id ? 'Category saved' : 'Category added');
    onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-[120px_1fr]">
      <div className="w-28"><Poster item={{ art: form.art, name: form.name }} /></div>
      <div className="space-y-4">
        <Field label="Name" value={form.name} error={error} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(''); }} />
        <Field label="Short description (shown on the category page)" value={form.blurb} onChange={(e) => setForm({ ...form, blurb: e.target.value })} />
        <Field as="select" label="Cover artwork" value={form.art} onChange={(e) => setForm({ ...form, art: e.target.value })}>{ART_KEYS.map((k) => <option key={k}>{k}</option>)}</Field>
        <Button type="submit" size="lg" className="w-full">{initial.id ? 'Save category' : 'Add category'}</Button>
      </div>
    </form>
  );
}

function CollectionEditor({ kind, collection, onDone }) {
  const s = useStore();
  const [ids, setIds] = useState(collection.productIds);
  const items = s.products.filter((p) => !p.hidden);
  const toggle = (id) => setIds((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  return (
    <div>
      <p className="mb-3 text-sm text-muted">{ids.length} posters selected. They appear on the homepage and under “{collection.name}” in the shop filters.</p>
      <div className="scroll-thin grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
        {items.map((p) => (
          <button type="button" key={p.id} aria-pressed={ids.includes(p.id)} onClick={() => toggle(p.id)} className={`cursor-pointer rounded-[6px] p-1.5 text-left ${ids.includes(p.id) ? 'bg-primary-soft ring-2 ring-primary' : 'hover:bg-elevated'}`}>
            <Poster item={p} /><span className="mt-1 block truncate text-[0.72rem] font-medium">{p.name}</span>
          </button>
        ))}
      </div>
      <Button size="lg" className="mt-4 w-full" onClick={() => { saveCollection(kind, collection.id, ids); toast('Collection saved'); onDone(); }}>Save collection</Button>
    </div>
  );
}

export default function Categories() {
  const s = useStore();
  const [tab, setTab] = useState('categories');
  const [editing, setEditing] = useState(null);
  const [collection, setCollection] = useState(null);
  const count = (id) => s.products.filter((p) => p.category === id && !p.hidden).length;

  return (
    <>
      <AdminHead title="Categories and collections" sub="Organise posters by type, room and mood">
        {tab === 'categories' && <Button onClick={() => setEditing({})}><Plus size={16} />Add category</Button>}
      </AdminHead>
      <Tabs value={tab} onChange={setTab} tabs={[['categories', 'Categories'], ['rooms', 'Rooms'], ['moods', 'Moods']]} />
      {tab === 'categories' ? (
        <Table head={['Category', 'Posters', 'Description', '']} rows={s.categories.map((c) => ({
          key: c.id,
          cells: [
            <span className="flex items-center gap-3"><span className="w-9 shrink-0"><Poster item={{ art: c.art, name: c.name }} /></span><strong className="text-ink">{c.name}</strong></span>,
            <span className="tnum">{count(c.id)}</span>,
            <span className="text-muted">{c.blurb}</span>,
            <span className="ml-auto flex justify-end">
              <button type="button" className="icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil size={16} /></button>
              <button type="button" className="icon-btn hover:!text-danger" onClick={() => { const r = deleteCategory(c.id); toast(r.ok ? 'Category deleted' : r.error, r.ok ? 'success' : 'info'); }} aria-label={`Delete ${c.name}`}><Trash2 size={16} /></button>
            </span>,
          ],
        }))} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {s.collections[tab].map((c) => {
            const posters = c.productIds.map((id) => s.products.find((p) => p.id === id)).filter(Boolean);
            return (
              <article key={c.id} className="panel p-5">
                <div className="flex items-start justify-between gap-3"><div><h2 className="t-card">{c.name}</h2><p className="text-sm text-muted">{posters.length} posters</p></div><Button size="sm" variant="outline" onClick={() => setCollection(c)}>Edit</Button></div>
                <div className="mt-4 flex gap-1.5">{posters.slice(0, 6).map((p) => <span key={p.id} className="w-1/6"><Poster item={p} /></span>)}</div>
              </article>
            );
          })}
        </div>
      )}
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit category' : 'Add category'}>
        {editing && <CategoryForm key={editing.id || 'new'} initial={editing} onDone={() => setEditing(null)} />}
      </Dialog>
      <Dialog open={!!collection} onClose={() => setCollection(null)} title={collection ? `${collection.name} collection` : ''} size="xl">
        {collection && <CollectionEditor key={collection.id} kind={tab} collection={collection} onDone={() => setCollection(null)} />}
      </Dialog>
    </>
  );
}
