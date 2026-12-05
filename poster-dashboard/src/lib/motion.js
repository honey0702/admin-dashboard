/**
 * Shared motion language. Every animation in the app uses this easing and these
 * durations. Only transform + opacity are animated (cheap on low-end devices).
 */
export const EASE = [0.22, 1, 0.36, 1]; // cubic-bezier(0.22, 1, 0.36, 1)

export const DURATION = {
  hover: 0.18, // 150-250ms
  enter: 0.36, // 300-500ms
  exit: 0.2,
};

/** Stagger gap between siblings: 40-60ms. */
export const STAGGER = 0.05;

export const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
export const SPRING_SOFT = { type: 'spring', stiffness: 320, damping: 30, mass: 0.9 };

const enter = { duration: DURATION.enter, ease: EASE };
const exit = { duration: DURATION.exit, ease: EASE };

/** Route change: fade + slight upward slide. */
export const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: enter },
  exit: { opacity: 0, y: -6, transition: exit },
};

/** Container that staggers its children. Pair with `itemVariants` on children. */
export const staggerContainer = (stagger = STAGGER, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

/** A single staggered item: rises 14px while fading in. */
export const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: enter },
};

/** Smaller rise for table rows / list entries. */
export const rowVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } },
};

export const overlayVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.hover, ease: EASE } },
  exit: { opacity: 0, transition: { duration: DURATION.exit, ease: EASE } },
};

/** Centered modal: scales and fades in with a gentle spring. */
export const modalVariants = {
  initial: { opacity: 0, y: 24, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1, transition: SPRING },
  exit: { opacity: 0, y: 12, scale: 0.98, transition: exit },
};

/** Reduced-motion fallbacks: opacity only. */
export const fadeVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.hover } },
  exit: { opacity: 0, transition: { duration: DURATION.hover } },
};

/** Props for list items that animate when added / removed / reordered. */
export const listItemProps = {
  layout: 'position',
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, scale: 0.98 },
  transition: { duration: 0.28, ease: EASE },
};

/** Hover / press for tappable things (also available as CSS via .card-hover). */
export const tap = { scale: 0.97 };
