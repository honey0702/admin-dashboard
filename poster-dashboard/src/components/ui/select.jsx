import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Native select with chevron — robust on every device, zero dependencies. */
export function Select({ className, children, ...props }) {
  return (
    <div className={cn('relative', className)}>
      <select className="field cursor-pointer appearance-none pr-9 font-medium" {...props}>
        {children}
      </select>
      <ChevronDown size={15} strokeWidth={2} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-faint" />
    </div>
  );
}
