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
  const deltaLabel = hasDelta
    ? `${delta > 0 ? '+' : ''}${delta.toFixed(0)}% vs ${foot || 'previous period'}`
    : (foot || '');

  return (
    <article className="card min-h-32 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-muted">{label}</p>
        {Icon && <Icon size={17} strokeWidth={1.5} className={cn('shrink-0', toneText[tone] || toneText.primary)} />}
      </div>
      <p className="tnum mt-4 font-display text-[1.75rem] font-medium leading-none tracking-tight text-ink">
        {display}
        {suffix && <span className="ml-1.5 font-sans text-[0.75rem] text-muted">{suffix}</span>}
      </p>
      <p className="mt-2.5 text-[0.72rem] text-muted">{deltaLabel}</p>
    </article>
  );
}
