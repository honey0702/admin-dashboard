import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-on-ink hover:opacity-90 rounded-md',
        dark: 'bg-ink text-paper hover:opacity-90 rounded-md',
        outline:
          'bg-transparent text-ink border border-line-2 hover:border-brass rounded-md',
        soft: 'bg-primary-soft text-primary hover:bg-primary-soft2 rounded-md',
        ghost: 'text-ink-2 hover:bg-elevated hover:text-ink rounded-md',
        danger: 'border border-danger text-danger hover:bg-danger-soft rounded-md',
      },
      size: {
        sm: 'h-8 px-3 text-[0.78rem]',
        md: 'h-10 px-4 text-[0.85rem]',
        lg: 'h-11 px-5 text-[0.9rem]',
        icon: 'h-9 w-9 rounded-md',
        iconSm: 'h-8 w-8 rounded-md',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({ className, variant, size, loading = false, disabled, children, ...props }) {
  return (
    <button className={cn(buttonVariants({ variant, size }), 'rounded-[8px]', className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <span className="button-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
