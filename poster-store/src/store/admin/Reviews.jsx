/** Review moderation: approve, reject and reply. Only approved reviews show in the shop. */
import { useState } from 'react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { formatDate } from '../../lib/utils';
import { moderateReview, replyReview, useStore } from '../lib/db';
import { SampleTag, Stars } from '../components/design';
import { Poster, toast } from '../components/ui';
import { AdminHead } from './AdminApp';
import { Tabs } from './kit';

const TONE = { pending: 'warning', approved: 'success', rejected: 'danger' };

function Reply({ review }) {
  const [text, setText] = useState(review.reply || '');
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="link cursor-pointer text-sm" onClick={() => setOpen(true)}>{review.reply ? 'Edit reply' : 'Reply'}</button>;
  return (
    <form className="mt-2 flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); replyReview(review.id, text); setOpen(false); toast('Reply saved'); }}>
      <input className="field !h-10 grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="Thanks for the kind words!" aria-label="Reply" autoFocus />
      <Button type="submit" size="sm" className="!h-10">Save</Button>
    </form>
  );
}

export default function Reviews() {
  const s = useStore();
  const [tab, setTab] = useState('pending');
  const count = (st) => s.reviews.filter((r) => r.status === st).length;
  const list = s.reviews.filter((r) => tab === 'all' || r.status === tab);
  return (
    <>
      <AdminHead title="Reviews" sub="New reviews wait here until approved. Reviews marked Sample are demo content." />
      <Tabs value={tab} onChange={setTab} tabs={[['pending', 'Waiting', count('pending')], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']]} />
      {!list.length ? <div className="panel"><EmptyState title={tab === 'pending' ? 'No reviews waiting' : 'No reviews here'} /></div> : (
        <ul className="space-y-3">
          {list.slice(0, 60).map((r) => {
            const p = s.products.find((x) => x.id === r.productId);
            return (
              <li key={r.id} className="panel flex flex-wrap gap-4 p-4 text-sm">
                {p && <span className="w-12 shrink-0"><Poster item={p} /></span>}
                <div className="min-w-0 grow basis-64">
                  <div className="flex flex-wrap items-center gap-2"><Stars value={r.rating} size={13} /><strong>{r.title}</strong><Badge tone={TONE[r.status]}>{r.status}</Badge>{r.verified && <Badge tone="primary" withDot={false}>Verified buyer</Badge>}{r.sample && <SampleTag />}</div>
                  <p className="mt-1 text-ink-2">{r.text}</p>
                  {r.photo && <img src={r.photo} alt="Customer photo" className="mt-2 h-20 w-20 rounded-[4px] object-cover" />}
                  <p className="t-caption mt-1 text-muted">{r.name} · {p?.name || 'Removed poster'} · {formatDate(r.createdAt, { year: 'numeric' })} · {r.helpful} found helpful</p>
                  {r.reply && <p className="mt-2 border-l-2 border-primary pl-3 text-ink-2"><strong>Store reply:</strong> {r.reply}</p>}
                  <div className="mt-2"><Reply review={r} /></div>
                </div>
                <div className="flex shrink-0 items-start gap-2">
                  {r.status !== 'approved' && <Button size="sm" onClick={() => { moderateReview(r.id, 'approved'); toast('Review approved'); }}>Approve</Button>}
                  {r.status !== 'rejected' && <Button size="sm" variant="outline" onClick={() => { moderateReview(r.id, 'rejected'); toast('Review rejected'); }}>Reject</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
