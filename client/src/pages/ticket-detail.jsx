import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../auth/session';
import { useApi } from '../api/use-api';
import { errorMessage } from '../api/client';
import {
  archiveTicket, createTicket, ticketActions, ticketCategories, ticketPriorities,
  ticketStatuses, updateTicket,
} from '../api/tickets';
import { Badge, formatDate, PageHeader, RequestState } from '../components/ticket-ui';
import { TicketForm } from '../components/ticket-form';

const activityLabels = {
  created: 'Ticket created', updated: 'Details updated',
  status_changed: 'Status changed', archived: 'Ticket archived',
};

const fieldLabels = {
  title: 'Title', description: 'Description', category: 'Category',
  priority: 'Priority', status: 'Status',
};

function activityValue(field, value) {
  const choices = { status: ticketStatuses, priority: ticketPriorities, category: ticketCategories };
  return choices[field]?.[value] ?? value ?? 'None';
}

function Timeline({ entries, userId }) {
  return (
    <section className="panel" aria-labelledby="activity-title">
      <div className="panel-heading"><h2 id="activity-title">Activity history</h2></div>
      <ol className="timeline">
        {[...entries].reverse().map((event) => (
          <li key={event._id}>
            <strong>{activityLabels[event.action]}</strong>
            <div className="metadata">
              <time dateTime={event.at}>{formatDate(event.at)}</time>
              <span>{event.actorId === userId ? 'You' : 'Actor: ' + event.actorId}</span>
            </div>
            {event.changes.length > 0 && <ul className="changes">
              {event.changes.map(({ field, before, after }) => (
                <li key={field}><strong>{fieldLabels[field] ?? field}: </strong>
                  <span>{activityValue(field, before)}</span> → <span>{activityValue(field, after)}</span>
                </li>
              ))}
            </ul>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function TicketRecord({ ticket, user, refresh, returnTo }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const permissions = ticketActions(ticket, user);

  async function perform(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError({ message: errorMessage(failure), stale: failure.response?.data?.error?.code === 'STALE_TICKET' });
    } finally {
      setBusy(false);
    }
  }

  async function save(values) {
    await updateTicket(ticket, values);
    refresh();
  }

  function changeStatus(event) {
    event.preventDefault();
    const status = new FormData(event.currentTarget).get('status');
    perform(() => save({ status }));
  }

  return (
    <>
      <Link className="back-link" to={returnTo}>← Back to tickets</Link>
      <PageHeader title={ticket.title} description={'Created ' + formatDate(ticket.createdAt)}>
        {permissions.edit && !editing && !confirm && <button type="button" className="secondary" disabled={busy || error?.stale}
          onClick={() => setEditing(true)}>Edit details</button>}
      </PageHeader>
      <div className="detail-layout">
        <div className="detail-primary">
          <section className="panel section-body" aria-labelledby="details-title">
            <h2 id="details-title">{editing ? 'Edit ticket' : 'Description'}</h2>
            {editing ? <TicketForm ticket={ticket} submit={save} cancel={() => setEditing(false)} onConflict={refresh} />
              : <p className="description">{ticket.description}</p>}
          </section>
          <Timeline entries={ticket.activity} userId={user.id} />
        </div>
        <aside className="panel section-body ticket-summary" aria-labelledby="summary-title">
          <h2 id="summary-title">Ticket details</h2>
          <dl>
            <div><dt>Status</dt><dd><Badge value={ticket.status} /></dd></div>
            <div><dt>Priority</dt><dd><Badge value={ticket.priority} kind="priority" /></dd></div>
            <div><dt>Category</dt><dd>{ticketCategories[ticket.category]}</dd></div>
            <div><dt>Updated</dt><dd><time dateTime={ticket.updatedAt}>{formatDate(ticket.updatedAt)}</time></dd></div>
          </dl>
          {!editing && !confirm && permissions.nextStatuses.length > 0 && (
            <form className="status-form" onSubmit={changeStatus}>
              <label><span id="change-status-label">Change status</span>
                <select name="status" aria-labelledby="change-status-label" defaultValue="" required disabled={busy || error?.stale}>
                  <option disabled value="">Select status</option>
                  {permissions.nextStatuses.map((status) => <option value={status} key={status}>{ticketStatuses[status]}</option>)}
                </select>
              </label>
              <button type="submit" className="secondary" disabled={busy || error?.stale}>Update status</button>
            </form>
          )}
          {!editing && permissions.archive && !confirm && (
            <button type="button" className="danger-quiet" onClick={() => setConfirm(true)} disabled={busy || error?.stale}>Archive ticket</button>
          )}
          {confirm && (
            <div className="archive-confirm">
              <p>Archive this ticket? It will disappear from the queue, but its activity will be retained.</p>
              <div className="inline-actions">
                <button type="button" className="danger" disabled={busy || error?.stale}
                  onClick={() => perform(async () => { await archiveTicket(ticket); navigate('/tickets', { replace: true }); })}>Confirm archive</button>
                <button type="button" className="secondary" onClick={() => setConfirm(false)} disabled={busy}>Cancel</button>
              </div>
            </div>
          )}
          {error && <p role="alert">{error.message}</p>}
          {error?.stale && <button type="button" className="secondary" onClick={refresh}>Reload ticket</button>}
        </aside>
      </div>
    </>
  );
}

export function TicketDetail() {
  const { id } = useParams();
  const { user } = useSession();
  const { state } = useLocation();
  const returnTo = '/tickets' + (state?.from?.startsWith('?') ? state.from : '');
  const request = useApi('/tickets/' + encodeURIComponent(id));
  if (!request.data) return <><Link className="back-link" to={returnTo}>← Back to tickets</Link><RequestState request={request} /></>;
  return <TicketRecord key={id} ticket={request.data.ticket} user={user} refresh={request.retry} returnTo={returnTo} />;
}

export function NewTicket() {
  const navigate = useNavigate();
  return (
    <>
      <Link className="back-link" to="/tickets">← Back to tickets</Link>
      <PageHeader title="New ticket" description="Describe the issue so the help desk can start investigating." />
      <section className="panel section-body form-panel" aria-label="New ticket details">
        <TicketForm buttonLabel="Create ticket" cancel={() => navigate('/tickets')} submit={async (values) => {
          const ticket = await createTicket(values);
          navigate('/tickets/' + ticket._id, { replace: true });
        }} />
      </section>
    </>
  );
}
