import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field, ServerError, SubmitButton } from './AuthLayout';

function validate({ username, password }) {
  const e = {};
  if (!username.trim()) e.username = 'Username is required';
  if (!password) e.password = 'Password is required';
  return e;
}

export default function Login({ onLogin, loading, error }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const errors = validate({ username, password });
  const show = (k) => (submitted || touched[k]) && errors[k];

  const submit = (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    onLogin(username.trim(), password); // unchanged call
  };

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <h1 className="auth-title">Welcome back</h1>
      <p className="auth-sub">Sign in to your business dashboard.</p>

      <Field label="Username" value={username} onChange={setUsername} onBlur={() => setTouched((t) => ({ ...t, username: true }))} autoComplete="username" autoFocus error={show('username')} />
      <Field label="Password" type="password" value={password} onChange={setPassword} onBlur={() => setTouched((t) => ({ ...t, password: true }))} autoComplete="current-password" error={show('password')} />

      <SubmitButton loading={loading} loadingText="Signing in…">Sign in</SubmitButton>
      <ServerError message={error} />

      <p className="auth-switch">
        New to the dashboard? <Link to="/signup">Sign up</Link>
      </p>
    </form>
  );
}
