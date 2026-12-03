import { Skeleton } from './ui/skeleton';
import { BrandMark } from './Brand';

/** First-paint skeleton — the whole shell, softly shimmering, ~600ms. */
export function BootSkeleton() {
  return (
    <div className="flex min-h-screen bg-paper font-sans" aria-busy="true" aria-label="Loading Rang Poster Co.">
      {/* Sidebar ghost */}
      <div className="sidebar-shell hidden w-[256px] shrink-0 border-r lg:flex lg:flex-col lg:p-4">
        <div className="flex h-[4.5rem] items-center gap-2.5 border-b border-line pb-4">
          <BrandMark size={30} className="opacity-90" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-14" />
            <Skeleton className="h-2 w-16" />
          </div>
        </div>
        <div className="mt-5 space-y-2.5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Skeleton key={i} className="h-10 w-full rounded-[10px]" style={{ animationDelay: `${i * 70}ms` }} />
          ))}
        </div>
        <div className="mt-auto">
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>

      {/* Content ghost */}
      <div className="min-w-0 flex-1">
          <div className="flex h-[4.75rem] items-center justify-between border-b border-line bg-paper px-4 sm:px-6 lg:px-10">
          <div className="space-y-1.5">
            <Skeleton className="h-2 w-36" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-24 rounded-md max-sm:hidden" />
            <Skeleton className="h-10 w-28 rounded-md" />
            <Skeleton className="h-10 w-10 rounded-md" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </div>
        <div className="mx-auto max-w-[1640px] space-y-5 p-4 sm:p-6 lg:space-y-6 lg:px-10 lg:py-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[144px] rounded-[14px]" style={{ animationDelay: `${i * 80}ms` }} />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Skeleton className="h-[360px] xl:col-span-7" style={{ animationDelay: '140ms' }} />
            <Skeleton className="h-[360px] xl:col-span-5" style={{ animationDelay: '200ms' }} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Skeleton className="h-[300px]" style={{ animationDelay: '260ms' }} />
            <Skeleton className="h-[300px]" style={{ animationDelay: '320ms' }} />
          </div>
        </div>
      </div>
    </div>
  );
}
