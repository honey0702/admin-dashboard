/** Banners, announcement bar, subscribers, campaigns, notification history and contact messages. */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { Switch } from '../../components/ui/switch';
import { formatDateTime } from '../../lib/utils';
import { removeListItem, removeSubscriber, saveListItem, sendCampaign, sendCartReminder, useStore } from '../lib/db';
import { cartIsStale } from '../lib/catalog';
import { Field, toast } from '../components/ui';
import { AdminHead } from './AdminApp';
import { ExportButtons, Table, Tabs } from './kit';

const FORMS = {
  banners: { label: 'banner', fields: [['title', 'Headline'], ['text', 'Text'], ['cta', 'Button label'], ['to', 'Link (e.g. /bundle)']], blank: { title: '', text: '', cta: 'Shop now', to: '/shop', active: true } },
  announcements: { label: 'announcement', fields: [['text', 'Message'], ['to', 'Link (e.g. /offers)']], blank: { text: '', to: '/offers', active: true } },
  campaigns: { label: 'campaign', fields: [['name', 'Campaign name'], ['message', 'Message']], blank: { name: '', message: '', audience: 'all', status: 'draft' } },
};

function ItemForm({ list, initial, onDone }) {
  const spec = FORMS[list];
  const [form, setForm] = useState({ ...spec.blank, ...initial });
  const [errors, setErrors] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const next = Object.fromEntries(spec.fields.filter(([k]) => !String(form[k] || '').trim()).map(([k]) => [k, 'Required']));
    if (form.to && !form.to.startsWith('/')) next.to = 'Start with / (a page in the shop)';
    setErrors(next);
    if (Object.keys(next).length) return;
    saveListItem(list, form);
    toast(`${spec.label[0].toUpperCase()}${spec.label.slice(1)} saved`);
    onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {spec.fields.map(([k, label]) => <Field key={k} as={k === 'message' ? 'textarea' : 'input'} rows={3} label={label} value={form[k]} error={errors[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}
      {list === 'campaigns' && <Field as="select" label="Audience" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}><option value="all">All shoppers</option><option value="subscribers">Newsletter subscribers</option><option value="repeat">Repeat buyers</option></Field>}
      <Button type="submit" size="lg" className="w-full">Save</Button>
    </form>
  );
}

export default function Marketing() {
  const s = useStore();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'banners';
  const [editing, setEditing] = useState(null);
  const setTab = (t) => setParams({ tab: t }, { replace: true });
  const toggle = (list, item) => saveListItem(list, { ...item, active: !item.active });
  const actions = (list, item) => (
    <span className="ml-auto flex justify-end">
      <button type="button" className="icon-btn" onClick={() => setEditing({ list, item })} aria-label="Edit"><Pencil size={16} /></button>
      <button type="button" className="icon-btn hover:!text-danger" onClick={() => { removeListItem(list, item.id); toast('Deleted'); }} aria-label="Delete"><Trash2 size={16} /></button>
    </span>
  );

  const panels = {
    banners: <Table head={['Banner', 'Link', 'Live', '']} empty="No banners" rows={s.banners.map((b) => ({ key: b.id, cells: [<span><strong className="block text-ink">{b.title}</strong><span className="text-muted">{b.text}</span></span>, b.to, <Switch checked={b.active} onChange={() => toggle('banners', b)} label={`Show ${b.title}`} />, actions('banners', b)] }))} />,
    announcements: <Table head={['Message', 'Link', 'Live', '']} empty="No announcements" rows={s.announcements.map((a) => ({ key: a.id, cells: [a.text, a.to, <Switch checked={a.active} onChange={() => toggle('announcements', a)} label="Show announcement" />, actions('announcements', a)] }))} />,
    subscribers: (
      <>
        <div className="mb-4 flex justify-end gap-2"><ExportButtons name="subscribers" title="Newsletter subscribers" headers={['Email']} rows={s.subscribers.map((e) => [e])} /></div>
        <Table head={['Email', '']} empty="No subscribers yet. The homepage form adds them here." rows={s.subscribers.map((e) => ({ key: e, cells: [e, <button type="button" className="icon-btn ml-auto hover:!text-danger" onClick={() => { removeSubscriber(e); toast('Subscriber removed'); }} aria-label={`Remove ${e}`}><Trash2 size={16} /></button>] }))} />
      </>
    ),
    campaigns: (
      <>
        <p className="mb-3 text-sm text-muted">Sending is simulated: it posts the message to the shop’s notification bell. No emails or SMS are sent.</p>
        <Table head={['Campaign', 'Audience', 'Status', '']} empty="No campaigns" rows={s.campaigns.map((c) => ({
          key: c.id,
          cells: [<span><strong className="block text-ink">{c.name}</strong><span className="text-muted">{c.message}</span></span>, c.audience, c.status === 'sent' ? <Badge tone="success">Sent {formatDateTime(c.sentAt)}</Badge> : <Badge tone="muted">Draft</Badge>,
            <span className="ml-auto flex items-center justify-end gap-1">{c.status !== 'sent' && <Button size="sm" variant="outline" onClick={() => { sendCampaign(c.id); toast('Campaign sent (simulated)'); }}><Send size={14} />Send</Button>}{actions('campaigns', c)}</span>],
        }))} />
      </>
    ),
    notifications: (
      <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[6px] bg-elevated p-4 text-sm">
          <span><strong>Abandoned cart reminder.</strong> The shop shows a reminder after {s.settings.abandonedMinutes} minutes. {cartIsStale(s) ? 'The current shopper’s cart is stale.' : 'No stale cart right now.'}</span>
          <Button size="sm" variant="outline" disabled={!s.cart.length} onClick={() => { sendCartReminder(); toast('Reminder sent (simulated)'); }}>Send reminder now</Button>
        </div>
        <Table head={['When', 'Notification', 'For']} empty="No notifications yet" rows={s.notices.slice(0, 80).map((n) => ({ key: n.id, cells: [formatDateTime(n.at), <span><strong className="block text-ink">{n.title}</strong><span className="text-muted">{n.body}</span></span>, n.customerId ? s.customers.find((c) => c.id === n.customerId)?.name || 'Customer' : 'Everyone'] }))} />
      </>
    ),
    messages: <Table head={['When', 'From', 'Message', '']} empty="No messages. The shop’s contact form sends them here." rows={s.messages.map((m) => ({ key: m.id, cells: [formatDateTime(m.at), <span><strong className="block text-ink">{m.name}</strong><a className="link" href={`mailto:${m.email}`}>{m.email}</a></span>, <span><Badge tone="primary" withDot={false}>{m.topic}</Badge><span className="mt-1 block">{m.message}</span></span>, <button type="button" className="icon-btn ml-auto hover:!text-danger" onClick={() => removeListItem('messages', m.id)} aria-label="Delete message"><Trash2 size={16} /></button>] }))} />,
  };

  return (
    <>
      <AdminHead title="Marketing" sub="What shoppers see on the homepage and in the announcement bar">
        {FORMS[tab] && <Button onClick={() => setEditing({ list: tab, item: {} })}><Plus size={16} />Add {FORMS[tab].label}</Button>}
      </AdminHead>
      <Tabs value={tab} onChange={setTab} tabs={[['banners', 'Banners'], ['announcements', 'Announcement bar'], ['campaigns', 'Campaigns'], ['subscribers', 'Subscribers', 0], ['notifications', 'Notifications'], ['messages', 'Messages', s.messages.length]]} />
      {panels[tab]}
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing ? `${editing.item.id ? 'Edit' : 'Add'} ${FORMS[editing.list].label}` : ''}>
        {editing && <ItemForm key={editing.item.id || 'new'} list={editing.list} initial={editing.item} onDone={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}
