import { useEffect } from 'react';

/**
 * Locks page scroll while an overlay is open. Reference-counted so nested
 * overlays (a confirm dialog on top of a details sheet) unlock together.
 *
 * iOS Safari ignores `overflow: hidden` on <body>: the page behind a sheet still
 * scrolls, which moves the collapsing toolbar and resizes `dvh` under the open
 * sheet (buttons end up behind the toolbar). On iOS the body is pinned with
 * `position: fixed` instead and the scroll offset is restored on unlock. Every
 * other browser keeps the plain `overflow: hidden` behaviour.
 */
const isIOS = () => typeof navigator !== 'undefined'
  && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let locks = 0;
let saved = null;

function lock() {
  locks += 1;
  if (locks > 1) return;
  const body = document.body.style;
  saved = {
    overflow: body.overflow, position: body.position, top: body.top,
    left: body.left, right: body.right, width: body.width, scrollY: window.scrollY, pinned: isIOS(),
  };
  body.overflow = 'hidden';
  if (saved.pinned) {
    body.position = 'fixed';
    body.top = `-${saved.scrollY}px`;
    body.left = '0';
    body.right = '0';
    body.width = '100%';
  }
}

function unlock() {
  locks = Math.max(0, locks - 1);
  if (locks > 0 || !saved) return;
  const body = document.body.style;
  const { scrollY, pinned, ...previous } = saved;
  saved = null;
  Object.assign(body, previous);
  if (pinned) window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
}

export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    lock();
    return unlock;
  }, [active]);
}
