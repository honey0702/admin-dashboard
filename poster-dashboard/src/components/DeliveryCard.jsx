import { CalendarClock, MapPin, Package, Phone } from 'lucide-react';
import { cn, inr } from '../lib/utils';
import { orderStatusMeta } from '../context/AppContext';
import { Badge } from './ui/badge';

export function DeliveryCard({ order, onOpen }) {
  const status = orderStatusMeta[order.status] || orderStatusMeta['request-received'];
  const paymentPaid = order.payment?.status === 'paid';
  const itemCount = (order.items || []).reduce((sum, item) => sum + Number(item.qty || 0), 0);
  const location = [order.customer?.area, order.customer?.city].filter(Boolean).join(', ') || 'Location not provided';

  return (
    <button
      type="button"
      onClick={() => onOpen(order)}
      aria-label={`Open order ${order.id} for ${order.customer?.name || 'customer'}`}
      className={cn(
        'card group flex min-h-[190px] w-full cursor-pointer flex-col rounded-xl p-4 text-left transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-[#E50914]/60 hover:shadow-[0_10px_24px_-18px_rgba(229,9,20,0.48)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] focus-visible:ring-offset-2 focus-visible:ring-offset-paper',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[0.74rem] font-bold tracking-wide text-primary-ink">{order.id}</span>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <div className="mt-4 min-w-0">
        <p className="truncate text-[0.96rem] font-semibold text-ink">{order.customer?.name || 'Customer'}</p>
        <p className="tnum mt-1 inline-flex items-center gap-1.5 text-[0.76rem] text-muted"><Phone size={13} />{order.customer?.phone || 'No phone number'}</p>
      </div>

      <p className="mt-3 inline-flex min-w-0 items-center gap-1.5 text-[0.75rem] text-ink-2">
        <MapPin size={14} className="shrink-0 text-muted" />
        <span className="truncate">{location}</span>
      </p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line pt-3">
        <span className="inline-flex items-center gap-1.5 text-[0.74rem] font-medium text-ink-2"><Package size={14} className="text-muted" />{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
        <span className="inline-flex items-center gap-2 text-[0.76rem] font-semibold text-ink">
          <Badge tone={paymentPaid ? 'success' : 'warning'}>{paymentPaid ? 'Paid' : 'Unpaid'}</Badge>
          {inr(order.payment?.amount || 0)}
        </span>
      </div>

      {order.expectedDate && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[0.7rem] font-medium text-muted">
          <CalendarClock size={13} />Expected {formatExpectedDate(order.expectedDate)}
        </p>
      )}
    </button>
  );
}

function formatExpectedDate(value) {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
