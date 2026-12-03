import { cn } from '../lib/utils';

/** A tilted poster frame with a pin — the brand mark. */
export function BrandMark({ size = 34, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={cn('shrink-0', className)} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="var(--studio-brass)" />
      <g transform="rotate(-6 32 34)">
        <rect x="19" y="16" width="26" height="34" rx="2" fill="var(--studio-on-brass)" />
        <path d="M24 39h16M24 44h10" stroke="var(--studio-brass)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="32" cy="27" r="5" fill="var(--studio-brass)" />
      </g>
      <circle cx="32" cy="15" r="2.6" fill="var(--studio-on-brass)" stroke="var(--studio-brass)" strokeWidth="1.6" />
    </svg>
  );
}

export function Wordmark({ compact = false }) {
  if (compact) return <BrandMark size={30} />;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandMark size={34} />
      <div className="leading-none">
        <span className="text-[1.05rem] font-bold tracking-[-0.03em] text-ink">Rang</span>
        <p className="mt-1 text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-muted">Poster Co.</p>
      </div>
    </div>
  );
}
