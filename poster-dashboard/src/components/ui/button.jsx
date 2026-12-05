import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] font-semibold tracking-[-0.01em] select-none cursor-pointer disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-on-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.12)] hover:bg-primary-2',
        dark: 'bg-ink text-paper hover:opacity-90',
        outline:
          'border border-line-2 bg-card text-ink hover:border-ink/40 hover:bg-elevated',
        secondary:
          'border border-line-2 bg-card text-ink hover:border-ink/40 hover:bg-elevated',
        soft: 'bg-primary-soft text-primary hover:bg-primary-soft2',
        ghost: 'text-ink-2 hover:bg-elevated hover:text-ink',
        danger: 'border border-danger/40 bg-card text-danger hover:border-danger hover:bg-danger-soft',
      },
      size: {
        sm: 'h-9 px-3 text-[var(--type-caption)]',
        md: 'h-10 px-4 text-[0.875rem]',
        lg: 'h-12 px-5 text-[0.95rem]',
        icon: 'h-9 w-9',
        iconSm: 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({ className, variant, size, loading = false, disabled, children, ...props }) {
  return (
    <button className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <span className="button-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
