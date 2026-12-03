import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn, inr, num } from '../lib/utils';

const toneText = {
  primary: 'text-primary',
  ink: 'text-ink-2',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

export function KpiCard({ label, value, format = 'inr', delta, icon: Icon, tone = 'primary', suffix, foot }) {
  const display = format === 'inr' ? inr(value) : num(value);
  const hasDelta = typeof delta === 'number' && Number.isFinite(delta);
  const up = hasDelta && delta >= 0;

  return (
    <article className="card relative min-h-36 overflow-hidden p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated">
            <Icon size={16} strokeWidth={1.8} className={cn(toneText[tone] || toneText.primary)} />
          </span>
        )}
      </div>
      <p className="tnum mt-5 text-[2rem] font-bold leading-none tracking-[-0.035em] text-ink">
        {display}
        {suffix && <span className="ml-1.5 text-[0.78rem] font-medium tracking-normal text-muted">{suffix}</span>}
      </p>
      <p className="mt-3 flex items-center gap-1.5 text-[0.75rem] text-muted">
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
