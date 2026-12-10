import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { SPRING } from '../../lib/motion';

/**
 * Tabs with a pill that slides between items (shared layout animation).
 * `id` must be unique per tab group on a page. Arrow keys / Home / End move
 * between tabs.
 *
 * When the tabs do not fit (phones) the bar scrolls sideways with scroll-snap,
 * fades the edge that still has hidden tabs, and keeps the selected tab in view.
 * When everything fits nothing changes visually.
 */
export function Tabs({ tabs, value, onChange, id = 'tabs', className, 'aria-label': ariaLabel }) {
  const reduce = useReducedMotion();
  const refs = useRef({});
  const listRef = useRef(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  // Track which edges have hidden tabs, for the fade.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const update = () => {
      const max = list.scrollWidth - list.clientWidth;
      const next = { start: max > 1 && list.scrollLeft > 1, end: max > 1 && list.scrollLeft < max - 1 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    update();
    list.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(list);
    window.addEventListener('resize', update);
    return () => {
      list.removeEventListener('scroll', update);
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [tabs.length]);

  // Keep the selected tab fully visible (horizontal scroll of the bar only, never the page).
  useEffect(() => {
    const list = listRef.current;
    const tab = refs.current[value];
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    const pad = 24;
    const left = tab.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
    const right = left + tab.offsetWidth;
    let target = null;
    if (left - pad < list.scrollLeft) target = left - pad;
    else if (right + pad > list.scrollLeft + list.clientWidth) target = right + pad - list.clientWidth;
    if (target !== null) list.scrollTo({ left: Math.max(0, target), behavior: reduce ? 'auto' : 'smooth' });
  }, [value, reduce]);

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
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      data-fade-start={edges.start || undefined}
      data-fade-end={edges.end || undefined}
      className={cn('tab-scroller scroll-thin -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0', className)}
    >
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
