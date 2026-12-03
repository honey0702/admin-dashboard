import { PackageSearch } from 'lucide-react';

export function EmptyState({ icon: Icon = PackageSearch, title, sub, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {/* A small "blank poster" frame instead of a generic circle icon */}
      <div className="relative mb-2 flex h-16 w-12 items-center justify-center rounded-[4px] border border-line-2 bg-card text-faint shadow-card">
        <span className="absolute -top-1.5 left-1/2 h-2.5 w-6 -translate-x-1/2 -rotate-3 rounded-[2px] bg-line" aria-hidden="true" />
        <Icon size={20} strokeWidth={1.6} />
      </div>
      <p className="text-[0.95rem] font-semibold tracking-[-0.015em] text-ink">{title}</p>
      {sub && <p className="max-w-sm text-[0.82rem] leading-relaxed text-muted">{sub}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
