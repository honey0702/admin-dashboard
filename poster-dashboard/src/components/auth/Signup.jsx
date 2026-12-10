import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field, ServerError, SubmitButton } from './AuthLayout';

const LEVELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

function strength(pw) {
  if (pw.length < 8) return 0;
  let s = 1;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

function validate({ fullName, username, password, confirmPassword }) {
  const e = {};
  if (!fullName.trim()) e.fullName = 'Your name is required';
  if (!username.trim()) e.username = 'Username is required';
  if (!password) e.password = 'Password is required';
  else if (password.length < 8) e.password = 'Use at least 8 characters';
  if (!confirmPassword) e.confirmPassword = 'Please confirm your password';
  else if (password !== confirmPassword) e.confirmPassword = 'Passwords do not match';
  return e;
}

export default function Signup({ onSignup, loading, error }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const errors = validate({ fullName, username, password, confirmPassword });
  const show = (k) => (submitted || touched[k]) && errors[k];
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));
  const score = strength(password);
  const matches = confirmPassword.length > 0 && password === confirmPassword;

  const submit = (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    onSignup(username.trim(), password, fullName.trim());
  };

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-sub">Create the first owner account.</p>

      <Field label="Full name" value={fullName} onChange={setFullName} onBlur={blur('fullName')} autoComplete="name" autoCapitalize="words" autoFocus error={show('fullName')} />
      <Field label="Username" value={username} onChange={setUsername} onBlur={blur('username')} autoComplete="username" error={show('username')} />

      <Field label="Password" type="password" value={password} onChange={setPassword} onBlur={blur('password')} autoComplete="new-password" error={show('password')}>
        {password && (
          <div className="af-strength" data-score={score} aria-live="polite">
            <span className="af-bars" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="af-hint">Strength: {LEVELS[score]}</span>
          </div>
        )}
      </Field>

      <Field label="Confirm password" type="password" value={confirmPassword} onChange={setConfirmPassword} onBlur={blur('confirmPassword')} autoComplete="new-password" error={show('confirmPassword')}>
        {matches && <p className="af-ok" aria-live="polite">Passwords match</p>}
      </Field>

      <SubmitButton loading={loading} loadingText="Creating account…">Create account</SubmitButton>
      <ServerError message={error} />

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
      <p className="auth-note">Public sign-up creates the initial owner account. Existing businesses require owner-created accounts.</p>
    </form>
  );
}
