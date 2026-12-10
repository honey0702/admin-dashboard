import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn, inr, num } from '../lib/utils';
import { CountUp } from './ui/motion';

const toneText = {
  primary: 'text-primary',
  ink: 'text-ink-2',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

export function KpiCard({ label, value, format = 'inr', delta, icon: Icon, tone = 'primary', suffix, foot }) {
  const fmt = format === 'inr' ? inr : num;
  const hasDelta = typeof delta === 'number' && Number.isFinite(delta);
  const up = hasDelta && delta >= 0;

  return (
    <article className="card card-hover relative h-full min-h-40 overflow-hidden p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-elevated">
            <Icon size={16} strokeWidth={1.8} className={cn(toneText[tone] || toneText.primary)} />
          </span>
        )}
      </div>
      {/* Scales down only where three cards share a tablet row; 2.25rem (unchanged) from ~1125px up. */}
      <p className="font-display tnum mt-6 text-[2.25rem] sm:text-[clamp(1.75rem,3.2vw,2.25rem)] leading-none text-ink [overflow-wrap:anywhere]">
        <CountUp value={value} format={fmt} />
        {suffix && <span className="ml-1.5 text-[0.78rem] font-medium tracking-normal text-muted">{suffix}</span>}
      </p>
      <p className="mt-4 flex items-center gap-2 text-[var(--type-caption)] text-muted">
        {hasDelta && (
          <span className={cn('inline-flex items-center gap-0.5 rounded-[5px] px-1.5 py-0.5 font-semibold tnum', up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
            {up ? <ArrowUpRight size={12} strokeWidth={2.4} /> : <ArrowDownRight size={12} strokeWidth={2.4} />}
            {`${delta > 0 ? '+' : ''}${delta.toFixed(0)}%`}
          </span>
        )}
        <span>{hasDelta ? `vs ${foot || 'previous period'}` : (foot || '')}</span>
      </p>
    </article>
  );
}
