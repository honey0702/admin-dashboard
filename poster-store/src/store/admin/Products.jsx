import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, ImagePlus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Select } from '../../components/ui/select';
import { Switch } from '../../components/ui/switch';
import { inr } from '../../lib/utils';
import { deleteProduct, saveProduct, useStore } from '../lib/db';
import { readImage } from '../lib/image';
import { MATERIALS, SIZES } from '../lib/pricing';
import { COLOURS } from '../data/extras';
import { ART_KEYS } from '../data/art';
import { Field, Poster, focusFirstError, toast } from '../components/ui';
import { AdminHead } from './AdminApp';

function ProductForm({ initial, onDone }) {
  const s = useStore();
  const [form, setForm] = useState(() => ({
    name: '', category: s.categories[0]?.id || '', description: '', mrp: '', price: '', stock: '', image: '', art: 'horizon',
    featured: false, trending: false, customisable: false, visible: true, isNew: true,
    sizes: SIZES.map((x) => x.id), papers: MATERIALS.map((x) => x.id), colours: ['neutral'], images: [], ...initial,
  }));
  const [errors, setErrors] = useState({});
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const field = (key) => ({ value: form[key], error: errors[key], onChange: (e) => set(key, e.target.value) });

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { set('image', await readImage(file, 700)); setErrors((x) => ({ ...x, image: '' })); }
    catch (error) { setErrors((x) => ({ ...x, image: error.message })); }
  };

  const addPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { const url = await readImage(file, 900); setForm((f) => ({ ...f, images: [...(f.images || []), url].slice(0, 4) })); }
    catch (error) { toast(error.message, 'info'); }
  };
  const toggleIn = (key, id) => setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));
  const checks = (legend, key, options) => (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, label]) => <label key={id} className={`chip cursor-pointer !min-h-9 ${form[key].includes(id) ? 'chip-active' : ''}`}><input type="checkbox" className="sr-only" checked={form[key].includes(id)} onChange={() => toggleIn(key, id)} />{label}</label>)}
      </div>
      {errors[key] && <p className="t-caption mt-1 text-danger">{errors[key]}</p>}
    </fieldset>
  );

  const submit = (e) => {
    e.preventDefault();
    const mrp = Number(form.mrp), price = Number(form.price), stock = Number(form.stock);
    const next = {
      ...(form.name.trim().length < 2 && { name: 'Enter a poster name' }),
      ...(!form.category && { category: 'Choose a category' }),
      ...(form.description.trim().length < 10 && { description: 'Describe the poster in at least 10 characters' }),
      ...(!(mrp > 0) && { mrp: 'Enter a price above 0' }),
      ...(!(price > 0) ? { price: 'Enter a price above 0' } : price > mrp && { price: 'Can’t be higher than the original price' }),
      ...((form.stock === '' || !Number.isInteger(stock) || stock < 0) && { stock: 'Enter a whole number, 0 or more' }),
      ...(!form.sizes.length && { sizes: 'Offer at least one size' }),
      ...(!form.papers.length && { papers: 'Offer at least one paper' }),
    };
    setErrors(next);
    if (Object.keys(next).length) { focusFirstError(e.currentTarget); return; }
    const result = saveProduct({ ...form, name: form.name.trim(), description: form.description.trim(), mrp: Math.round(mrp), price: Math.round(price), stock });
    if (!result.ok) { toast(result.error, 'info'); return; }
    toast(initial.id ? 'Poster updated' : 'Poster added to the shop');
    onDone();
  };

  const flag = (key, label) => (
    <div className="flex items-center justify-between gap-3 text-sm font-medium">{label}<Switch checked={form[key]} onChange={(v) => set(key, v)} label={label} /></div>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 sm:grid-cols-[170px_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="mx-auto w-40"><Poster item={form} title="Preview" /></div>
        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-line-2 text-sm font-semibold hover:bg-elevated focus-within:outline-2 focus-within:outline-primary">
          <ImagePlus size={16} />Upload image
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} />
        </label>
        {errors.image && <p className="t-caption text-danger" role="alert">{errors.image}</p>}
        {form.image
          ? <button type="button" className="link w-full cursor-pointer text-sm" onClick={() => set('image', '')}>Remove image</button>
          : <Field as="select" label="Or use studio artwork" value={form.art} onChange={(e) => set('art', e.target.value)}>{ART_KEYS.map((k) => <option key={k}>{k}</option>)}</Field>}
        <div>
          <p className="label">Extra photos ({(form.images || []).length}/4)</p>
          <div className="grid grid-cols-4 gap-1.5">
            {(form.images || []).map((src, n) => (
              <span key={n} className="relative aspect-square overflow-hidden rounded-[4px] bg-elevated">
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button type="button" className="absolute right-0.5 top-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-ink text-paper" onClick={() => set('images', form.images.filter((_, k) => k !== n))} aria-label={`Remove photo ${n + 1}`}><X size={11} /></button>
              </span>
            ))}
            {(form.images || []).length < 4 && <label className="flex aspect-square cursor-pointer items-center justify-center rounded-[4px] border border-dashed border-line-2 hover:bg-elevated"><Plus size={16} /><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={addPhoto} aria-label="Add a photo" /></label>}
          </div>
          <p className="t-caption mt-1 text-muted">Shown in the product gallery, e.g. room shots.</p>
        </div>
      </div>
      <div className="space-y-4">
        <Field label="Name" {...field('name')} />
        <Field as="select" label="Category" {...field('category')}>{s.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>
        <Field as="textarea" label="Description" rows={3} {...field('description')} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Original price (₹)" type="number" min="1" inputMode="numeric" {...field('mrp')} />
          <Field label="Selling price (₹)" type="number" min="1" inputMode="numeric" {...field('price')} />
          <Field label="Total stock" type="number" min="0" inputMode="numeric" {...field('stock')} hint={initial.id ? 'Per-size stock is on the Inventory page.' : 'Split across sizes; fine-tune in Inventory.'} />
        </div>
        <p className="t-caption text-muted">Prices are for A4 matte. Other sizes and papers scale from these.</p>
        {checks('Sizes offered', 'sizes', SIZES.map((x) => [x.id, x.id]))}
        {checks('Papers offered', 'papers', MATERIALS.map((x) => [x.id, x.label]))}
        {checks('Colours (for the shop filter)', 'colours', COLOURS.map(([id, label]) => [id, label]))}
        <div className="grid gap-3 rounded-[4px] bg-elevated p-4">
          {flag('visible', 'Visible in the shop')}
          {flag('isNew', 'Show “New” label')}
          {flag('featured', 'Featured on homepage')}
          {flag('trending', 'Trending')}
          {flag('customisable', 'Needs customer details')}
        </div>
        <Button type="submit" size="lg" className="w-full">{initial.id ? 'Save changes' : 'Add poster'}</Button>
      </div>
    </form>
  );
}

export default function Products() {
  const s = useStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [deleting, setDeleting] = useState(null);
  const [last, setLast] = useState(null);
  const open = (product) => { setEditing(product); setLast(product); setFormKey((k) => k + 1); };
  const draft = editing || last;
  const names = new Map(s.categories.map((c) => [c.id, c.name]));
  const list = s.products.filter((p) => !p.hidden && (!category || p.category === category) && p.name.toLowerCase().includes(query.trim().toLowerCase()));

  const toggle = (product, key) => saveProduct({ id: product.id, [key]: !product[key] });

  return (
    <>
      <AdminHead title="Products" sub={`${list.length} posters · ${s.products.filter((p) => !p.hidden && p.visible === false).length} hidden from the shop`}>
        <Link to="/admin/categories" className="inline-flex h-10 items-center rounded-[4px] border border-line-2 px-4 text-sm font-semibold hover:bg-elevated">Categories</Link>
        <Button onClick={() => open({})}><Plus size={16} />Add poster</Button>
      </AdminHead>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-52 grow">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input type="search" className="field !pl-9" placeholder="Search posters" aria-label="Search posters" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Select className="w-full sm:w-64" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {s.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </div>

      <div className="panel overflow-hidden">
        {list.length === 0 ? <EmptyState title="No posters found" sub="Change the search or add a new poster." /> : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full">
              <thead><tr>{['Poster', 'Price', 'Stock', 'Visible', 'Featured', 'Trending', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td className="td">
                      <span className="flex items-center gap-3 text-left">
                        <span className="w-10 shrink-0"><Poster item={p} /></span>
                        <span><span className="block font-semibold text-ink">{p.name}</span><span className="text-muted">{names.get(p.category)}</span></span>
                      </span>
                    </td>
                    <td className="td" data-label="Price"><span><strong className="tnum text-ink">{inr(p.price)}</strong>{p.mrp > p.price && <s className="ml-2 text-faint">{inr(p.mrp)}</s>}</span></td>
                    <td className="td" data-label="Stock"><span className={p.stock === 0 ? 'font-semibold text-danger' : p.stock <= 5 ? 'font-semibold text-warning' : ''}>{p.stock === 0 ? 'Sold out' : `${p.stock} in stock`}</span></td>
                    <td className="td" data-label="Visible"><span className="flex items-center gap-2"><Switch checked={p.visible !== false} onChange={() => saveProduct({ id: p.id, visible: p.visible === false })} label={`Show ${p.name} in the shop`} />{p.visible === false ? <EyeOff size={15} className="text-faint" /> : <Eye size={15} className="text-faint" />}</span></td>
                    <td className="td" data-label="Featured"><Switch checked={p.featured} onChange={() => toggle(p, 'featured')} label={`Feature ${p.name}`} /></td>
                    <td className="td" data-label="Trending"><Switch checked={p.trending} onChange={() => toggle(p, 'trending')} label={`Mark ${p.name} trending`} /></td>
                    <td className="td">
                      <span className="ml-auto flex justify-end">
                        <button type="button" className="icon-btn" onClick={() => open(p)} aria-label={`Edit ${p.name}`}><Pencil size={16} /></button>
                        <button type="button" className="icon-btn hover:!text-danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}><Trash2 size={16} /></button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={draft?.id ? 'Edit poster' : 'Add poster'} size="xl">
        {draft && <ProductForm key={formKey} initial={draft} onDone={() => setEditing(null)} />}
      </Dialog>
      <ConfirmDialog open={!!deleting} onCancel={() => setDeleting(null)} onConfirm={() => { deleteProduct(deleting.id); setDeleting(null); toast('Poster deleted'); }} title="Delete this poster?" message={deleting ? `“${deleting.name}” will be removed from the shop, carts and wishlists. Past orders keep their record.` : ''} confirmLabel="Delete" />
    </>
  );
}
