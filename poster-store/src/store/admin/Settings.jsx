/** Store details, logo, tax, payment methods, admin password and the activity log. */
import { useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Switch } from '../../components/ui/switch';
import { formatDateTime } from '../../lib/utils';
import { saveSettings, useStore } from '../lib/db';
import { readImage } from '../lib/image';
import { PAYMENT_METHODS } from '../lib/orders';
import { Field, toast } from '../components/ui';
import { AdminHead } from './AdminApp';
import { ExportButtons, Table, Tabs } from './kit';

function Store() {
  const s = useStore();
  const keys = ['storeName', 'tagline', 'address', 'phone', 'email', 'hours', 'whatsapp'];
  const [form, setForm] = useState(() => Object.fromEntries(keys.map((k) => [k, s.settings[k]])));
  const [logo, setLogo] = useState(s.settings.logo);
  const [errors, setErrors] = useState({});
  const upload = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try { setLogo(await readImage(file, 320)); } catch (err) { toast(err.message, 'info'); }
  };
  const submit = (e) => {
    e.preventDefault();
    const next = {
      ...(form.storeName.trim().length < 2 && { storeName: 'Enter the store name' }),
      ...(!/^\d{10,13}$/.test(form.whatsapp.trim()) && { whatsapp: 'Digits only, with country code, e.g. 919876543210' }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    saveSettings({ ...Object.fromEntries(keys.map((k) => [k, form[k].trim()])), logo }, 'Store details');
    toast('Store details saved');
  };
  const f = (k, label, extra = {}) => <Field label={label} value={form[k]} error={errors[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...extra} />;
  return (
    <form onSubmit={submit} noValidate className="panel max-w-3xl space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-14 w-36 items-center justify-center rounded-[4px] border border-line bg-paper">{logo ? <img src={logo} alt="Store logo" className="max-h-12 max-w-32 object-contain" /> : <span className="font-semibold">{form.storeName}</span>}</span>
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] border border-line-2 px-4 text-sm font-semibold hover:bg-elevated"><ImagePlus size={16} />Upload logo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} /></label>
        {logo && <button type="button" className="link cursor-pointer text-sm" onClick={() => setLogo('')}>Use text logo</button>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{f('storeName', 'Store name')}{f('tagline', 'Tagline (used as the default meta description)')}</div>
      {f('address', 'Address')}
      <div className="grid gap-4 sm:grid-cols-3">{f('phone', 'Phone')}{f('email', 'Email', { type: 'email' })}{f('hours', 'Opening hours')}</div>
      {f('whatsapp', 'WhatsApp number', { hint: 'Used by the chat button in the shop', inputMode: 'numeric' })}
      <Button type="submit" size="lg">Save store details</Button>
    </form>
  );
}

function Payments() {
  const s = useStore();
  const [gst, setGst] = useState(String(s.settings.gstRate));
  const [gstNumber, setGstNumber] = useState(s.settings.gstNumber || '');
  const [minutes, setMinutes] = useState(String(s.settings.abandonedMinutes));
  const pay = s.settings.payments;
  const on = PAYMENT_METHODS.filter((m) => pay[m.id] !== false).length;
  return (
    <div className="grid max-w-4xl items-start gap-4 lg:grid-cols-2">
      <section className="panel p-5 sm:p-6">
        <h2 className="t-section">Payment methods</h2>
        <p className="t-caption mt-1 text-muted">All online payments are simulated in this demo. A real gateway needs a backend.</p>
        <ul className="mt-4 divide-y divide-line">
          {PAYMENT_METHODS.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span><span className="block font-semibold">{m.label}</span><span className="text-muted">{m.note}</span></span>
              <Switch checked={pay[m.id] !== false} label={m.label} onChange={(v) => { if (!v && on === 1) { toast('Keep at least one payment method on', 'info'); return; } saveSettings({ payments: { ...pay, [m.id]: v } }, 'Payment methods'); }} />
            </li>
          ))}
        </ul>
      </section>
      <form className="panel space-y-4 p-5 sm:p-6" noValidate onSubmit={(e) => {
        e.preventDefault();
        const g = Number(gst), m = Number(minutes);
        if (!(g >= 0 && g <= 28)) { toast('GST must be between 0 and 28%', 'info'); return; }
        if (!(m >= 1)) { toast('Reminder delay must be at least 1 minute', 'info'); return; }
        saveSettings({ gstRate: g, gstNumber: gstNumber.trim(), abandonedMinutes: Math.round(m) }, 'Tax settings');
        toast('Saved');
      }}>
        <h2 className="t-section">Tax and reminders</h2>
        <Field label="GST rate included in prices (%)" type="number" min="0" max="28" value={gst} onChange={(e) => setGst(e.target.value)} hint="Shown as a breakdown on invoices" />
        <Field label="GSTIN" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} />
        <Field label="Show abandoned-cart reminder after (minutes)" type="number" min="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        <Button type="submit">Save</Button>
      </form>
    </div>
  );
}

function Account() {
  const s = useStore();
  const [form, setForm] = useState({ current: '', next: '' });
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (form.current !== s.settings.adminPassword) { setError('Current password is incorrect'); return; }
    if (form.next.length < 6) { setError('New password needs at least 6 characters'); return; }
    saveSettings({ adminPassword: form.next }, 'Admin password');
    setForm({ current: '', next: '' }); setError('');
    toast('Admin password changed');
  };
  return (
    <form onSubmit={submit} noValidate className="panel max-w-md space-y-4 p-5 sm:p-6">
      <h2 className="t-section">Admin password</h2>
      <Field label="Current password" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
      <Field label="New password" type="password" autoComplete="new-password" value={form.next} error={error} onChange={(e) => setForm({ ...form, next: e.target.value })} />
      <Button type="submit">Change password</Button>
      <p className="t-caption text-muted">Demo only: the password is stored in this browser. A live store needs server-side sign-in.</p>
    </form>
  );
}

function Log() {
  const s = useStore();
  const rows = s.adminLog.map((l) => [new Date(l.at).toLocaleString('en-IN'), l.action]);
  return (
    <>
      <div className="mb-4 flex justify-end gap-2"><ExportButtons name="activity-log" title="Admin activity log" headers={['When', 'Action']} rows={rows} /></div>
      <Table head={['When', 'Action']} empty="No admin activity yet" rows={s.adminLog.slice(0, 150).map((l) => ({ key: l.id, cells: [formatDateTime(l.at), l.action] }))} />
    </>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('store');
  return (
    <>
      <AdminHead title="Settings" />
      <Tabs value={tab} onChange={setTab} tabs={[['store', 'Store'], ['payments', 'Payments and tax'], ['account', 'Account'], ['log', 'Activity log']]} />
      {{ store: <Store />, payments: <Payments />, account: <Account />, log: <Log /> }[tab]}
    </>
  );
}
