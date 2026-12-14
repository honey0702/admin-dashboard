/** Sign in and create account: split screen beside a shelf of prints. */
import { useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { EASE } from '../../lib/motion';
import { DEMO_CUSTOMER, currentCustomer, login, register, useStore } from '../lib/db';
import { focusFirstError, isEmail, isPhone, toast } from '../components/ui';
import { Ledge } from '../components/fx';

const safeNext = (value) => (value?.startsWith('/') && !value.startsWith('//') ? value : '/account');
const STRENGTH = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

const strengthOf = (v) => (v.length < 8 ? 0 : 1 + [/[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v) || v.length >= 12].filter(Boolean).length);

function FloatField({ label, icon: Icon, error, hint, valid, trailing, ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div>
      <div className="float">
        <input id={id} placeholder=" " aria-invalid={error ? 'true' : undefined} aria-describedby={note ? `${id}-note` : undefined} {...props} />
        <label htmlFor={id}>{label}</label>
        <Icon size={18} aria-hidden="true" />
        {trailing || (valid && <Check size={18} className="pointer-events-none absolute right-4 top-[1.1875rem] text-success" aria-hidden="true" />)}
      </div>
      <AnimatePresence initial={false}>
        {note && (
          <motion.p key={note} id={`${id}-note`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22, ease: EASE }}
            className={`t-caption flex items-center gap-1.5 overflow-hidden pt-1.5 ${error ? 'text-danger' : 'text-faint'}`}>
            {error && <AlertCircle size={13} className="shrink-0" />}{note}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function ArtPanel({ isRegister }) {
  const s = useStore();
  const items = (isRegister ? ['moon', 'chai', 'bloom'] : ['coast', 'bauhaus', 'vase'])
    .map((art) => s.products.find((p) => p.art === art) || { art, name: 'Poster artwork' });
  return (
    <div className="auth-art ledge-wall">
      <Ledge items={items} />
      <div>
        <p className="text-xl font-semibold tracking-[-0.02em] lg:text-3xl">{isRegister ? 'Join OwnV!be' : 'Posters for every room'}</p>
        <p className="mt-2 hidden text-ink-2 lg:block">Save your favourites, track orders and check out faster.</p>
      </div>
    </div>
  );
}

export function Auth({ mode }) {
  const s = useStore();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', referral: params.get('ref') || '' });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { clearTimeout(timer.current); setTouched({}); setSubmitted(false); setError(''); setBusy(''); setShow(false); }, [mode]);
  if (currentCustomer(s)) return <Navigate to={next} replace />;

  const errors = {
    ...(isRegister && form.name.trim().length < 2 && { name: 'Enter your full name' }),
    ...(!isEmail(form.email) && { email: 'Enter a valid email address' }),
    ...(isRegister && !isPhone(form.phone) && { phone: 'Enter a 10-digit mobile number' }),
    ...(form.password.length < (isRegister ? 8 : 1) && { password: isRegister ? 'Use at least 8 characters' : 'Enter your password' }),
  };
  /** Errors appear after leaving a filled field, or after trying to submit. */
  const field = (key) => ({
    value: form[key],
    name: key,
    error: submitted || (touched[key] && form[key]) ? errors[key] : undefined,
    onChange: (e) => { setForm({ ...form, [key]: e.target.value }); setError(''); },
    onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
  });

  /** A short pause so the button can show it is working. */
  const run = (kind, action, welcome) => {
    setBusy(kind);
    timer.current = setTimeout(() => {
      const result = action();
      if (result.ok) toast(welcome);
      else { setError(result.error); setBusy(''); }
    }, 600);
  };
  const submit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) { focusFirstError(e.currentTarget); return; }
    run('form', () => (isRegister ? register(form) : login(form.email, form.password)), isRegister ? 'Your account is ready' : 'Welcome back');
  };

  const strength = strengthOf(form.password);
  const to = (path) => `${path}?next=${encodeURIComponent(next)}`;

  return (
    <div className="auth">
      <ArtPanel isRegister={isRegister} />
      <div className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center lg:py-12">
        <div className="w-full max-w-[420px]">
          <nav className="auth-tabs" aria-label="Account">
            {[['/login', 'Sign in', !isRegister], ['/register', 'Create account', isRegister]].map(([path, label, active]) => (
              <Link key={path} to={to(path)} replace aria-current={active ? 'page' : undefined} className="relative">
                {label}
                {active && <motion.span layoutId="auth-tab" className="absolute inset-x-0 -bottom-px h-[3px] bg-primary" transition={{ duration: 0.35, ease: EASE }} />}
              </Link>
            ))}
          </nav>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, x: isRegister ? 24 : -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isRegister ? -24 : 24 }} transition={{ duration: 0.28, ease: EASE }}>
              <h1 className="h-title mt-7">{isRegister ? 'Create your account' : 'Sign in to your account'}</h1>
              <p className="mt-2 text-ink-2">{isRegister ? 'It takes less than a minute.' : 'See your orders and wishlist.'}</p>
              <form className="mt-6 space-y-3.5" onSubmit={submit} noValidate>
                {isRegister && <FloatField label="Full name" icon={User} autoComplete="name" valid={!errors.name} {...field('name')} />}
                <FloatField label="Email address" icon={Mail} type="email" autoComplete="email" valid={!errors.email} {...field('email')} />
                {isRegister && <FloatField label="Mobile number" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" valid={!errors.phone} {...field('phone')} />}
                <FloatField label="Password" icon={Lock} type={show ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'}
                  hint={isRegister ? 'Demo site: don’t reuse a real password.' : undefined} {...field('password')}
                  trailing={<button type="button" className="icon-btn float-eye" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />
                {isRegister && form.password && (
                  <div aria-live="polite">
                    <div className="meter">{[1, 2, 3, 4].map((n) => <span key={n} style={n <= strength ? { background: strength < 2 ? 'var(--studio-danger)' : strength < 3 ? '#B7862F' : 'var(--studio-good)' } : undefined} />)}</div>
                    <p className="t-caption mt-1 text-faint">Password strength: {STRENGTH[strength]}</p>
                  </div>
                )}
                {isRegister && <FloatField label="Referral code (optional)" icon={User} autoComplete="off" valid {...field('referral')} />}
                {error && <motion.p initial={{ x: 0 }} animate={{ x: [0, -7, 7, -4, 4, 0] }} transition={{ duration: 0.4 }} className="flex items-center gap-2 rounded-[4px] bg-danger-soft p-3 text-sm font-medium text-danger" role="alert"><AlertCircle size={16} className="shrink-0" />{error}</motion.p>}
                <button type="submit" className="btn-x btn-red !mt-5 w-full" disabled={!!busy} aria-busy={busy === 'form' || undefined}>
                  {busy === 'form' ? <><span className="button-spinner" aria-hidden="true" />{isRegister ? 'Creating account' : 'Signing in'}</> : (isRegister ? 'Create account' : 'Sign in')}
                </button>
              </form>
              {!isRegister && (
                <button type="button" className="btn-x btn-line mt-3 w-full" disabled={!!busy} onClick={() => run('demo', () => login(DEMO_CUSTOMER.email, DEMO_CUSTOMER.password), 'Signed in as Priya (demo)')}>
                  {busy === 'demo' && <span className="button-spinner" aria-hidden="true" />}Use the demo customer
                </button>
              )}
              <p className="mt-6 text-center text-sm text-ink-2">
                {isRegister ? 'Already registered? ' : 'New here? '}
                <Link className="link text-ink" replace to={to(isRegister ? '/login' : '/register')}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
              </p>
              <p className="t-caption mt-2 text-center text-faint">Just browsing? <Link to="/shop" className="link">Continue as a guest</Link></p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
