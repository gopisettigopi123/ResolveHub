import { useState } from 'react';
import { Navigate, NavLink, Outlet } from 'react-router-dom';
import { useSession } from '../auth/session';
import { errorMessage } from '../api/client';

export function Brand() {
  return <div className="brand"><span className="brand-mark" aria-hidden="true">✓</span><span>ResolveHub</span></div>;
}

export function Workspace() {
  const { user, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user) return <Navigate to="/login" replace />;

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await signOut();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Main navigation">
          <NavLink end to="/"><span aria-hidden="true">▦</span> Overview</NavLink>
          <NavLink to="/tickets"><span aria-hidden="true">▤</span> {user.role === 'admin' ? 'Ticket queue' : 'My tickets'}</NavLink>
        </nav>
        <div className="account">
          <span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
          <div><strong>{user.name}</strong><small>{user.role === 'admin' ? 'Administrator' : 'Requester'}</small></div>
          <button type="button" className="quiet" disabled={busy} onClick={logout}>{busy ? 'Signing out…' : 'Sign out'}</button>
          {error && <p role="alert">{error}</p>}
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
