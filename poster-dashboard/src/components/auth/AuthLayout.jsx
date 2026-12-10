import { useId, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import './auth.css';

/* ------------------------------------------------------------------ */
/* Poster wall: CSS-only frames. Same on both routes, never re-mounts. */
/* ------------------------------------------------------------------ */
function PosterWall() {
  return (
    <div className="pw" aria-hidden="true">
      <div className="pw-grid">
        <article className="poster p-print" style={{ '--i': 0 }}>
          <span className="p-kicker">No. 01 — A2</span>
          <span className="p-huge">PRINT.</span>
          <span className="p-dots" />
        </article>

        <article className="poster p-sun" style={{ '--i': 1 }}>
          <span className="p-circle" />
          <span className="p-caption">Summer Edition<br />of 50</span>
        </article>

        <article className="poster p-rang" style={{ '--i': 2 }}>
          <span className="p-deva">रंग</span>
          <span className="p-small">colour, in ink</span>
        </article>

        <article className="poster p-pin" style={{ '--i': 3 }}>
          <span>PIN</span><span>IT</span><span className="red">UP</span>
        </article>

        <article className="poster p-halftone" style={{ '--i': 4 }}>
          <span className="p-sell">SELL<br />OUT</span>
        </article>

        <article className="poster p-ticket" style={{ '--i': 5 }}>
          <span className="p-kicker">Admit one</span>
          <span className="p-num">07</span>
          <span className="p-small">Wall drop · Hall B</span>
        </article>

        <article className="poster p-stripes" style={{ '--i': 6 }} />
      </div>
      <p className="pw-caption">Wall 01 · Fresh off the press</p>
    </div>
  );
}

/* ---------------------------------------------- */
/* Layout: wall on the left, animated form right. */
/* ---------------------------------------------- */
export default function AuthLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const reduce = useReducedMotion();

  return (
    <div className="auth">
      <PosterWall />
      <main className="auth-panel">
        <header className="auth-brand">
          <p className="auth-wordmark">OwnV!be</p>
          <span className="auth-label">Print. Pin. Sell.</span>
        </header>

        <div className="auth-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------- */
/* Shared form pieces (used by both) */
/* ------------------------------- */
export function Field({ label, error, type = 'text', value, onChange, onBlur, autoComplete, autoCapitalize = 'none', autoFocus, children }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const errId = `${id}-err`;

  return (
    <div className={`af ${error ? 'af--error' : ''}`}>
      <div className="af-box">
        <input
          id={id}
          className="af-input"
          type={isPassword && visible ? 'text' : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          placeholder=" "
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errId : undefined}
          spellCheck={false}
          autoCapitalize={autoCapitalize}
        />
        <label htmlFor={id} className="af-label">{label}</label>
        {isPassword && (
          <button
            type="button"
            className="af-eye"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={visible}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {children}
      {error && <p id={errId} className="af-error">{error}</p>}
    </div>
  );
}

export function SubmitButton({ loading, children, loadingText }) {
  return (
    <button type="submit" className="auth-btn" disabled={loading} aria-busy={loading}>
      {loading ? (<><span className="auth-spinner" aria-hidden="true" />{loadingText}</>) : children}
    </button>
  );
}

export function ServerError({ message }) {
  return (
    <div className="auth-server" role="alert" aria-live="assertive">
      {message ? <p>{message}</p> : null}
    </div>
  );
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function EyeOff() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3l18 18" /><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
