import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider, useSession } from './auth/session';
import { Brand, Workspace } from './components/workspace';
import { AuthPage } from './pages/auth';
import { Dashboard } from './pages/dashboard';
import { NewTicket, TicketDetail } from './pages/ticket-detail';
import { TicketQueue } from './pages/ticket-queue';
import './styles.css';

function AuthLayout({ register = false }) {
  return (
    <main className="auth-layout">
      <Brand />
      <section className="panel auth-card"><AuthPage register={register} /></section>
    </main>
  );
}

function App() {
  const { loading } = useSession();
  if (loading) return <main className="auth-layout"><p role="status">Checking your session…</p></main>;

  return (
    <Routes>
      <Route path="/login" element={<AuthLayout key="login" />} />
      <Route path="/register" element={<AuthLayout key="register" register />} />
      <Route element={<Workspace />}>
        <Route index element={<Dashboard />} />
        <Route path="/tickets" element={<TicketQueue />} />
        <Route path="/tickets/new" element={<NewTicket />} />
        <Route path="/tickets/:id" element={<TicketDetail />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter><SessionProvider><App /></SessionProvider></BrowserRouter>,
);
