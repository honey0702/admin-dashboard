import { useCallback, useRef, useState } from 'react';

/**
 * Submit guard for a form. `guard(fn)` runs `fn` once and ignores further calls until it
 * settles; `saving` flips to true synchronously so the submit button can show its spinner on
 * the very first tap (a ref blocks double-submits even before React re-renders).
 */
export function useSubmit() {
  const [saving, setSaving] = useState(false);
  const running = useRef(false);
  const guard = useCallback(async (fn) => {
    if (running.current) return undefined;
    running.current = true;
    setSaving(true);
    try { return await fn(); } finally { running.current = false; setSaving(false); }
  }, []);
  return [saving, guard];
}
