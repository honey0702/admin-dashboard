import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { evaluateBusinessCompanion } from '../lib/businessCompanion';

function monthLabel(monthKey, timeZone) {
  if (!monthKey) return '';
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone })
    .format(new Date(Date.UTC(year, month - 1, 15, 12)));
}

export function BusinessCompanion() {
  const { state, currentUser, companionState, saveCompanionState } = useApp();
  const [now, setNow] = useState(() => new Date());
  const reduceMotion = useReducedMotion();
  const timeZone = currentUser?.business_timezone || 'Asia/Kolkata';
  const result = useMemo(() => evaluateBusinessCompanion({
    sales: state.sales,
    expenses: state.expenses,
    breakEvenTarget: state.settings?.breakEvenTarget,
    now,
    timeZone,
    savedState: companionState,
  }), [state.sales, state.expenses, state.settings?.breakEvenTarget, now, timeZone, companionState]);

  useEffect(() => {
    const refreshDate = () => setNow(new Date());
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') refreshDate(); };
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (result.changed) saveCompanionState(result.state);
  }, [result, saveCompanionState]);

  const messageKey = result.message && `${result.kind}-${result.period}-${result.messageId}`;
  const subtitle = result.kind === 'monthly'
    ? `A note after ${monthLabel(result.period, timeZone)}`
    : 'A note for today';
  const duration = reduceMotion ? 0 : 0.2;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {result.message && (
        <motion.section
          key={messageKey}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          initial={{ opacity: 0, y: reduceMotion ? 0 : 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -3 }}
          transition={{ duration }}
          className="card flex items-start gap-3 border-primary/20 p-4 sm:p-5"
        >
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary" aria-hidden="true">
            <Heart size={17} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">A Little Motivation for You</h2>
            <p className="mt-1 text-[0.94rem] font-semibold leading-relaxed text-ink sm:text-base">{result.message}</p>
            <p className="mt-1 text-[0.68rem] text-faint">{subtitle}</p>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
