import { PackageSearch } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { EASE } from '../../lib/motion';

/** Friendly empty state: short message and (optionally) one clear action. */
export function EmptyState({ icon: Icon = PackageSearch, title, sub, action }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE }}
      className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center"
    >
      {/* A small "blank poster" frame instead of a generic circle icon */}
      <div className="relative mb-3 flex h-[4.5rem] w-14 items-center justify-center rounded-[4px] border border-line-2 bg-card text-faint shadow-card">
        <span className="absolute -top-1.5 left-1/2 h-2.5 w-6 -translate-x-1/2 -rotate-3 rounded-[2px] bg-line" aria-hidden="true" />
        <Icon size={22} strokeWidth={1.6} />
      </div>
      <p className="t-card text-ink">{title}</p>
      {sub && <p className="t-caption max-w-sm leading-relaxed text-muted">{sub}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}
