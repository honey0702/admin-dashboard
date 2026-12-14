import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Switch } from '../../components/ui/switch';
import { formatDate, inr } from '../../lib/utils';
import { deleteOffer, saveOffer, toggleOffer, useStore } from '../lib/db';
import { dayKey, offerStatus } from '../lib/pricing';
import { Field, focusFirstError, toast } from '../components/ui';
import { headline } from '../pages/Offers';
import { AdminHead } from './AdminApp';

const TYPES = { percent: 'Percentage off', flat: 'Flat amount off', shipping: 'Free delivery', b2g1: 'Buy 2, get 1 free', bundle: 'Combo set' };
const STATUS_TONE = { live: 'success', scheduled: 'primary', paused: 'muted', expired: 'danger' };
const needsCode = (type) => ['percent', 'flat', 'shipping'].includes(type);

function CheckList({ legend, options, selected, onChange, error }) {
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <fieldset aria-invalid={error ? 'true' : undefined} tabIndex={error ? -1 : undefined}>
      <legend className="label">{legend}</legend>
      <div className="sheet-scroll grid max-h-44 overflow-y-auto rounded-[4px] border border-line p-3 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.id} className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--studio-action)]" checked={selected.includes(o.id)} onChange={() => toggle(o.id)} />{o.name}</label>
        ))}
      </div>
      {error && <p className="t-caption mt-1 text-danger">{error}</p>}
    </fieldset>
  );
}

function OfferForm({ initial, onDone }) {
  const s = useStore();
  const [form, setForm] = useState(() => {
    const end = new Date(); end.setDate(end.getDate() + 14);
    return { type: 'percent', title: '', description: '', code: '', value: '', minSubtotal: 0, categories: [], productIds: [], start: dayKey(), end: dayKey(end), active: true, usageLimit: 0, maxDiscount: 0, ...initial };
  });
  const [errors, setErrors] = useState({});
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const field = (key) => ({ value: form[key], error: errors[key], onChange: (e) => set(key, e.target.value) });
  const { type } = form;
  const usesValue = ['percent', 'flat', 'bundle'].includes(type);

  const submit = (e) => {
    e.preventDefault();
    const value = Number(form.value), min = Number(form.minSubtotal), limit = Number(form.usageLimit), cap = Number(form.maxDiscount);
    const next = {
      ...(form.title.trim().length < 3 && { title: 'Enter a title' }),
      ...(form.description.trim().length < 5 && { description: 'Add a short description' }),
      ...(needsCode(type) && !/^[A-Za-z0-9]{3,15}$/.test(form.code.trim()) && { code: '3 to 15 letters and numbers' }),
      ...(usesValue && !(value > 0 && (type === 'flat' || value <= 90)) && { value: type === 'flat' ? 'Enter an amount above 0' : 'Enter 1 to 90 percent' }),
      ...(!(min >= 0) && { minSubtotal: 'Enter 0 or more' }),
      ...(!(Number.isInteger(limit) && limit >= 0) && { usageLimit: 'Enter a whole number, 0 for no limit' }),
      ...(!(cap >= 0) && { maxDiscount: 'Enter 0 or more' }),
      ...(!form.start && { start: 'Choose a start date' }),
      ...(!form.end ? { end: 'Choose an expiry date' } : form.end < form.start && { end: 'Must be on or after the start date' }),
      ...(type === 'bundle' && (form.productIds.length < 2 || form.productIds.length > 4) && { productIds: 'Choose 2 to 4 posters' }),
    };
    setErrors(next);
    if (Object.keys(next).length) { focusFirstError(e.currentTarget); return; }
    const result = saveOffer({
      ...form,
      title: form.title.trim(), description: form.description.trim(),
      code: needsCode(type) ? form.code : '',
      value: usesValue ? value : 0,
      minSubtotal: needsCode(type) ? min : 0,
      usageLimit: needsCode(type) ? limit : 0,
      maxDiscount: type === 'percent' ? Math.round(cap) : 0,
      categories: type === 'bundle' ? [] : form.categories,
      productIds: type === 'bundle' ? form.productIds : [],
    });
    if (!result.ok) { setErrors({ code: result.error }); return; }
    toast(initial.id ? 'Offer updated' : 'Offer created');
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field as="select" label="Offer type" {...field('type')}>{Object.entries(TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Field>
      <Field label="Title" {...field('title')} />
      <Field label="Description" {...field('description')} />
      {(needsCode(type) || usesValue) && (
        <div className="grid gap-3 sm:grid-cols-3">
          {needsCode(type) && <Field label="Coupon code" {...field('code')} onChange={(e) => set('code', e.target.value.toUpperCase())} maxLength={15} />}
          {usesValue && <Field label={type === 'flat' ? 'Amount off (₹)' : 'Discount (%)'} type="number" min="1" {...field('value')} />}
          {needsCode(type) && <Field label="Minimum order (₹)" type="number" min="0" {...field('minSubtotal')} />}
        </div>
      )}
      {needsCode(type) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Usage limit (0 = unlimited)" type="number" min="0" {...field('usageLimit')} hint={initial.used ? `Used ${initial.used} times so far` : undefined} />
          {type === 'percent' && <Field label="Maximum discount (₹, 0 = no cap)" type="number" min="0" {...field('maxDiscount')} />}
        </div>
      )}
      {type === 'bundle'
        ? <CheckList legend="Posters in the set" options={s.products.filter((p) => !p.hidden)} selected={form.productIds} onChange={(v) => set('productIds', v)} error={errors.productIds} />
        : type !== 'shipping' && <CheckList legend="Limit to categories (none selected means all)" options={s.categories} selected={form.categories} onChange={(v) => set('categories', v)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Starts" type="date" {...field('start')} />
        <Field label="Expires" type="date" {...field('end')} />
      </div>
      <div className="flex items-center justify-between text-sm font-medium">Active<Switch checked={form.active} onChange={(v) => set('active', v)} label="Active" /></div>
      <Button type="submit" size="lg" className="w-full">{initial.id ? 'Save changes' : 'Create offer'}</Button>
    </form>
  );
}

export default function Offers() {
  const s = useStore();
  const [editing, setEditing] = useState(null);
  const [last, setLast] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [deleting, setDeleting] = useState(null);
  const open = (offer) => { setEditing(offer); setLast(offer); setFormKey((k) => k + 1); };
  const draft = editing || last;

  return (
    <>
      <AdminHead title="Offers" sub="Discounts, coupon codes and combo deals">
        <Button onClick={() => open({})}><Plus size={16} />Create offer</Button>
      </AdminHead>
      {!s.offers.length && <div className="panel"><EmptyState title="No offers yet" sub="Create one to show it in the shop." /></div>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {s.offers.map((o) => {
          const status = offerStatus(o);
          return (
            <article key={o.id} className="panel flex flex-col gap-3 p-5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="t-card">{o.title}</h2><p className="mt-0.5 text-muted">{TYPES[o.type]}</p></div>
                <Badge tone={STATUS_TONE[status]}>{status[0].toUpperCase() + status.slice(1)}</Badge>
              </div>
              <p className="text-2xl font-bold">{headline(o)}</p>
              <p className="text-ink-2">
                {o.code ? <>Code <strong className="tracking-wider">{o.code}</strong></> : 'Applies automatically'}
                {o.minSubtotal > 0 && ` · min. ${inr(o.minSubtotal)}`}
                {o.maxDiscount > 0 && ` · max. ${inr(o.maxDiscount)} off`}
              </p>
              {o.code && <p className="text-muted">Used {o.used || 0}{o.usageLimit ? ` of ${o.usageLimit}` : ' times'}</p>}
              <p className="text-muted">{formatDate(o.start, { year: 'numeric' })} to {formatDate(o.end, { year: 'numeric' })}</p>
              <div className="mt-auto flex items-center gap-2 border-t border-line pt-3">
                <Switch checked={o.active} onChange={() => { toggleOffer(o.id); toast(o.active ? 'Offer deactivated' : 'Offer activated'); }} label={`Activate ${o.title}`} />
                <span className="grow text-muted">{o.active ? 'Active' : 'Inactive'}</span>
                <button type="button" className="icon-btn" onClick={() => open(o)} aria-label={`Edit ${o.title}`}><Pencil size={16} /></button>
                <button type="button" className="icon-btn hover:!text-danger" onClick={() => setDeleting(o)} aria-label={`Delete ${o.title}`}><Trash2 size={16} /></button>
              </div>
            </article>
          );
        })}
      </div>
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={draft?.id ? 'Edit offer' : 'Create offer'} size="lg">
        {draft && <OfferForm key={formKey} initial={draft} onDone={() => setEditing(null)} />}
      </Dialog>
      <ConfirmDialog open={!!deleting} onCancel={() => setDeleting(null)} onConfirm={() => { deleteOffer(deleting.id); setDeleting(null); toast('Offer deleted'); }} title="Delete this offer?" message={deleting ? `“${deleting.title}” will stop applying immediately.` : ''} confirmLabel="Delete" />
    </>
  );
}
