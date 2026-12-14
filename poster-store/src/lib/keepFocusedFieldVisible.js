/**
 * On phones the on-screen keyboard can cover the field being typed in (Android Chrome /
 * Samsung Internet resize the viewport late; iOS overlays the keyboard and only shrinks
 * the visual viewport). When a text field is focused, or the visual viewport shrinks while
 * one is focused, scroll it to the middle of what is still visible. Its own scroll
 * container (a dialog body) is scrolled, so pinned dialog footers stay in place.
 * Touch devices only; desktop is never affected.
 */
const TEXT_FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea, select';

export function keepFocusedFieldVisible() {
  if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return;
  const vv = window.visualViewport;

  const reveal = () => {
    const el = document.activeElement;
    if (!el || !el.matches?.(TEXT_FIELD)) return;
    const rect = el.getBoundingClientRect();
    const top = vv ? vv.offsetTop : 0;
    const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    if (rect.top >= top + 8 && rect.bottom <= bottom - 8) return;
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
  };

  let timer = 0;
  const schedule = () => { window.clearTimeout(timer); timer = window.setTimeout(reveal, 280); };
  document.addEventListener('focusin', schedule);
  vv?.addEventListener('resize', schedule);
}
