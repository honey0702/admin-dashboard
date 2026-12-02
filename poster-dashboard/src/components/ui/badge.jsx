import { cn } from '../../lib/utils';

const tones = {
  neutral: 'text-ink-2',
  primary: 'border border-danger/15 bg-danger-soft text-danger',
  success: 'border border-success/15 bg-success-soft text-success',
  warning: 'border border-warning/15 bg-warning-soft text-warning',
  danger: 'border border-danger/15 bg-danger-soft text-danger',
  outline: 'border border-line-2 bg-transparent text-ink-2',
  muted: 'border border-line bg-elevated text-muted',
};
const dot = {
  neutral: 'bg-faint',
  primary: 'bg-brass',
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
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[0.72rem] font-medium leading-none',
        tones[tone],
        className,
      )}
    >
      {withDot && <span className={cn('h-1.5 w-1.5 rounded-full', dot[tone])} />}
      {children}
    </span>
  );
}
