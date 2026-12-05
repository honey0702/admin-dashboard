import { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { SPRING } from '../../lib/motion';

/**
 * Tabs with a pill that slides between items (shared layout animation).
 * `id` must be unique per tab group on a page. Arrow keys / Home / End move
 * between tabs.
 */
export function Tabs({ tabs, value, onChange, id = 'tabs', className, 'aria-label': ariaLabel }) {
  const reduce = useReducedMotion();
  const refs = useRef({});

  const onKeyDown = (e, index) => {
    const last = tabs.length - 1;
    let next = null;
    if (e.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (e.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next].id);
    refs.current[tabs[next].id]?.focus();
  };

  return (
    <div role="tablist" aria-label={ariaLabel} className={cn('scroll-thin -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0', className)}>
      {tabs.map((t, i) => {
        const active = value === t.id;
        return (
          <button
            key={t.id}
            ref={(el) => { refs.current[t.id] = el; }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'relative flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] px-3.5 text-[var(--type-caption)] font-semibold transition-colors duration-150',
              active ? 'text-on-ink' : 'text-muted hover:bg-elevated hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`${id}-pill`}
                className="absolute inset-0 rounded-[var(--radius-control)] bg-primary"
                transition={reduce ? { duration: 0 } : SPRING}
              />
            )}
            <span className="relative">{t.label}</span>
            {t.count !== undefined && (
              <span className={cn('tnum relative text-[var(--type-label)] font-bold', active ? 'text-on-ink/75' : 'text-faint')}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
