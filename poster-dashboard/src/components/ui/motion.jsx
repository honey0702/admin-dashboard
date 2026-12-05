import { useEffect, useRef } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { EASE, itemVariants, staggerContainer, pageVariants, fadeVariants, STAGGER } from '../../lib/motion';

/** Route-level wrapper: fade + slight upward slide. */
export function PageTransition({ children, className }) {
  const reduce = useReducedMotion();
  const v = reduce ? fadeVariants : pageVariants;
  return (
    <motion.div variants={v} initial="initial" animate="animate" exit="exit" className={className}>
      {children}
    </motion.div>
  );
}

/** Children (use <StaggerItem>) appear one after another. */
export function Stagger({ children, className, as = 'div', gap = STAGGER, delay = 0, ...rest }) {
  const Tag = motion[as] || motion.div;
  return (
    <Tag variants={staggerContainer(gap, delay)} initial="hidden" animate="show" className={className} {...rest}>
      {children}
    </Tag>
  );
}

export function StaggerItem({ children, className, as = 'div', ...rest }) {
  const reduce = useReducedMotion();
  const Tag = motion[as] || motion.div;
  const variants = reduce ? { hidden: { opacity: 0 }, show: { opacity: 1 } } : itemVariants;
  return (
    <Tag variants={variants} className={className} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * Count-up number. Writes straight into the DOM node (no per-frame React
 * renders) and starts from the previous value when the target changes.
 */
export function CountUp({ value, format = (n) => String(Math.round(n)), duration = 0.9, className }) {
  const ref = useRef(null);
  const from = useRef(0);
  const reduce = useReducedMotion();
  const fmt = useRef(format);
  fmt.current = format;

  useEffect(() => {
    const node = ref.current;
    const target = Number(value) || 0;
    if (!node) return undefined;
    if (reduce) {
      node.textContent = fmt.current(target);
      from.current = target;
      return undefined;
    }
    const controls = animate(from.current, target, {
      duration,
      ease: EASE,
      onUpdate: (n) => { node.textContent = fmt.current(n); from.current = n; },
    });
    return () => controls.stop();
  }, [value, duration, reduce]);

  return <span ref={ref} className={cn('tnum', className)}>{format(reduce ? Number(value) || 0 : from.current)}</span>;
}

/** Progress bar whose fill grows from 0 to the value (transform only). */
export function ProgressBar({ value, className, barClassName, delay = 0.15 }) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-elevated', className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <motion.div
        className={cn('h-full w-full origin-left rounded-full bg-primary', barClassName)}
        initial={{ scaleX: reduce ? pct / 100 : 0 }}
        animate={{ scaleX: pct / 100 }}
        transition={{ duration: 0.9, ease: EASE, delay }}
      />
    </div>
  );
}

/** Semantic stagger wrappers so page markup keeps <section>/<aside>. */
export const StaggerSection = (props) => <StaggerItem as="section" {...props} />;
export const StaggerAside = (props) => <StaggerItem as="aside" {...props} />;

/**
 * Table row that rises in with a small, capped delay so long tables never feel
 * slow. `dim` keeps cancelled/archived rows muted without fighting the fade.
 */
export function MotionRow({ index = 0, dim = false, children, ...rest }) {
  const reduce = useReducedMotion();
  return (
    <motion.tr
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: dim ? 0.55 : 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE, delay: reduce ? 0 : Math.min(index, 10) * 0.03 }}
      {...rest}
    >
      {children}
    </motion.tr>
  );
}
