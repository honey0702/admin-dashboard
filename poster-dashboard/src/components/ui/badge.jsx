import { cn } from '../../lib/utils';

const tones = {
  neutral: 'bg-elevated text-ink-2',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  outline: 'border border-line-2 bg-transparent text-ink-2',
  muted: 'bg-elevated text-faint',
};
const dot = {
  neutral: 'bg-faint',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  outline: 'bg-faint',
  muted: 'bg-faint',
};

export function Badge({ tone = 'neutral', className, children, withDot = true }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[0.72rem] font-semibold leading-none tracking-[-0.005em]',
        tones[tone],
        className,
      )}
    >
      {withDot && <span className={cn('h-1.5 w-1.5 rounded-full', dot[tone])} />}
      {children}
    </span>
  );
}
