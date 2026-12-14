/** Delivery charges, serviceable PIN codes and delivery estimates. The shop reads these live. */
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { formatDate } from '../../lib/utils';
import { saveSettings, serviceable, useStore } from '../lib/db';
import { COURIERS } from '../lib/orders';
import { Field, toast } from '../components/ui';
import { AdminHead } from './AdminApp';

const KEYS = ['deliveryFee', 'freeAt', 'dispatchDays', 'localDays', 'nationalDays'];

export default function Shipping() {
  const s = useStore();
  const [form, setForm] = useState(() => Object.fromEntries([...KEYS, 'pinPrefixes', 'localPrefix'].map((k) => [k, String(s.settings[k])])));
  const [errors, setErrors] = useState({});
  const [pin, setPin] = useState('');
  const field = (key, label, hint) => <Field label={label} hint={hint} type={KEYS.includes(key) ? 'number' : 'text'} min="0" value={form[key]} error={errors[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />;
  const submit = (e) => {
    e.preventDefault();
    const next = {};
    KEYS.forEach((k) => { if (!(Number(form[k]) >= 0) || form[k] === '') next[k] = 'Enter 0 or more'; });
    if (!/^\d+(\s*,\s*\d+)*$/.test(form.pinPrefixes.trim())) next.pinPrefixes = 'Comma-separated digits, e.g. 1,2,3 or 39,40';
    if (!/^\d+$/.test(form.localPrefix.trim())) next.localPrefix = 'Digits only';
    setErrors(next);
    if (Object.keys(next).length) return;
    saveSettings({ ...Object.fromEntries(KEYS.map((k) => [k, Math.round(Number(form[k]))])), pinPrefixes: form.pinPrefixes.trim(), localPrefix: form.localPrefix.trim() }, 'Shipping settings');
    toast('Shipping settings saved');
  };
  const set = s.settings;
  const ok = /^[1-9]\d{5}$/.test(pin) && serviceable(set, pin);
  const days = set.dispatchDays + (pin.startsWith(set.localPrefix) ? set.localDays : set.nationalDays);
  return (
    <>
      <AdminHead title="Shipping" sub="Changes apply to the shop’s cart, product pages and checkout straight away." />
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <form onSubmit={submit} noValidate className="panel space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">{field('deliveryFee', 'Delivery charge (₹)')}{field('freeAt', 'Free delivery from (₹)', 'Order value after discounts')}</div>
          <div className="grid gap-4 sm:grid-cols-3">{field('dispatchDays', 'Days to print and pack')}{field('localDays', 'Local delivery days')}{field('nationalDays', 'Other areas, days')}</div>
          <div className="grid gap-4 sm:grid-cols-2">{field('pinPrefixes', 'Serviceable PIN codes start with', 'Comma-separated')}{field('localPrefix', 'Local PIN codes start with', 'e.g. 39 for Surat')}</div>
          <Button type="submit" size="lg">Save shipping settings</Button>
        </form>
        <div className="space-y-4">
          <section className="panel p-5">
            <h2 className="t-section">Check a PIN code</h2>
            <input className="field mt-3" inputMode="numeric" maxLength={6} placeholder="395007" aria-label="PIN code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            {pin.length === 6 && <p className={`mt-2 text-sm font-medium ${ok ? 'text-success' : 'text-danger'}`}>{ok ? `Serviceable. Arrives in about ${days} days (${formatDate(new Date(Date.now() + days * 864e5).toISOString(), { weekday: 'short' })}).` : 'Not serviceable with these settings.'}</p>}
          </section>
          <section className="panel p-5 text-sm">
            <h2 className="t-section">Couriers</h2>
            <ul className="mt-2 space-y-1 text-ink-2">{COURIERS.map((c) => <li key={c}>{c}</li>)}</ul>
            <p className="t-caption mt-2 text-muted">Demo names. Connecting a real courier account needs a backend and is not part of this demo.</p>
          </section>
        </div>
      </div>
    </>
  );
}
