import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { fadeVariants, modalVariants, overlayVariants } from '../../lib/motion';
import { useScrollLock } from '../../lib/scrollLock';

const sizes = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Dialog: portal, blurred overlay, Esc to close, focus moves in and is
 * restored on close, Tab is kept inside. Gentle spring in, animated out.
 */
export function Dialog({ open, onClose, title, subtitle, children, footer, size = 'md', className, layerClassName }) {
  const reduce = useReducedMotion();
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useScrollLock(open);

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    // Move focus into the dialog once it has mounted (unless a field already has it).
    const t = window.setTimeout(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) {
        (panel.querySelector('[autofocus],input,select,textarea') || panel.querySelector(FOCUSABLE) || panel).focus?.();
      }
    }, 30);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus?.({ preventScroll: true });
    };
  }, [open]);

  const panel = reduce ? fadeVariants : modalVariants;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn('fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6', layerClassName)}>
          <motion.div
            key="backdrop"
            variants={overlayVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="overlay-backdrop absolute inset-0"
            onClick={onClose}
          />
          <motion.div
            key="panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            variants={panel}
            initial="initial"
            animate="animate"
            exit="exit"
            className={cn(
              'dialog-panel relative z-10 flex w-full flex-col overflow-hidden rounded-t-[18px] border border-line bg-card shadow-pop outline-none sm:rounded-[18px]',
              sizes[size],
              className,
            )}
          >
            <span className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line-2 sm:hidden" aria-hidden="true" />
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-6 px-5 pb-4 pt-4 sm:px-8 sm:pt-7">
                <div className="min-w-0">
                  {title && <h2 className="t-section text-ink">{title}</h2>}
                  {subtitle && <p className="t-caption mt-1.5 text-muted">{subtitle}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-faint transition-colors hover:bg-elevated hover:text-ink"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </div>
            )}
            <div className={cn('scroll-thin sheet-scroll min-h-0 grow overflow-y-auto px-5 pt-1 sm:px-8', footer ? 'pb-5' : 'sheet-safe-bottom')}>{children}</div>
            {footer && <div className="sheet-footer-safe shrink-0 border-t border-line bg-paper px-5 pt-4 sm:px-8">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
