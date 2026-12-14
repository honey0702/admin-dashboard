import { cn } from '../../lib/utils';

/** Shimmer placeholder used while chunks/data are loading. */
export function Skeleton({ className, ...rest }) {
  return <div aria-hidden="true" className={cn('skeleton rounded-[var(--radius-control)]', className)} {...rest} />;
}

/** Page-shaped placeholder shown while a lazy page chunk loads. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading page">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-[var(--radius-surface)]" style={{ animationDelay: `${i * 80}ms` }} />)}
      </div>
      <Skeleton className="h-72 rounded-[var(--radius-surface)]" style={{ animationDelay: '160ms' }} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Skeleton className="h-60 rounded-[var(--radius-surface)]" style={{ animationDelay: '220ms' }} />
        <Skeleton className="h-60 rounded-[var(--radius-surface)]" style={{ animationDelay: '280ms' }} />
      </div>
    </div>
  );
}
