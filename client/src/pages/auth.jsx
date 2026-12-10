import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { useSession } from '../auth/session';

export function AuthPage({ register = false }) {
  const { user, signIn, error: sessionError } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      if (register) {
        await api.post('/auth/register', values);
        navigate('/login', { replace: true, state: { registered: true } });
      } else {
        await signIn(values);
        navigate('/', { replace: true });
      }
    } catch (error) {
      const fields = error.response?.data?.error?.fields;
      setError(fields
        ? Object.entries(fields).map(([field, message]) => field + ': ' + message).join(' ')
        : errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>{register ? 'Create an account' : 'Sign in'}</h1>
      {!register && location.state?.registered && <p role="status">Account created. Sign in to continue.</p>}
      <form onSubmit={submit}>
        {register && <label>Name<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>}
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
        <label>
          Password
          <input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'}
            required minLength={register ? 12 : undefined} />
          {register && <span className="text-sm font-normal text-slate-600">Use at least 12 characters.</span>}
        </label>
        {(error || sessionError) && <p role="alert">{error || sessionError}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      </form>
      <Link to={register ? '/login' : '/register'}>{register ? 'Back to sign in' : 'Create an account'}</Link>
    </>
  );
}
