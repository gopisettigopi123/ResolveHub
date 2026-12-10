import { Link } from 'react-router-dom';
import { ticketCategories, ticketPriorities, ticketStatuses } from '../api/tickets';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(value) {
  return dateFormat.format(new Date(value));
}

export function Badge({ value, kind = 'status' }) {
  const labels = kind === 'status' ? ticketStatuses : ticketPriorities;
  return <span className={'badge badge-' + value}>{labels[value]}</span>;
}

export function SelectOptions({ options }) {
  return Object.entries(options).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export function PageHeader({ title, description, children }) {
  return (
    <header className="page-header">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {children}
    </header>
  );
}

export function RequestState({ request }) {
  if (request.loading) return <p className="panel state" role="status">Loading…</p>;
  if (request.error) return (
    <div className="panel state">
      <p role="alert">{request.error}</p>
      <button type="button" className="secondary" onClick={request.retry}>Try again</button>
    </div>
  );
  return null;
}

export function TicketList({ tickets, search = '' }) {
  if (!tickets.length) return <p className="state">No tickets to show.</p>;
  function target(ticket) {
    return { to: '/tickets/' + ticket._id, state: { from: search } };
  }
  return (
    <>
      <div className="desktop-queue">
        <table>
          <thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Created</th></tr></thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket._id}>
                <td><Link {...target(ticket)}>{ticket.title}</Link></td>
                <td>{ticketCategories[ticket.category]}</td>
                <td><Badge value={ticket.priority} kind="priority" /></td>
                <td><Badge value={ticket.status} /></td>
                <td><time dateTime={ticket.createdAt}>{formatDate(ticket.createdAt)}</time></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mobile-queue">
        {tickets.map((ticket) => (
          <li key={ticket._id}>
            <Link {...target(ticket)}>{ticket.title}</Link>
            <div className="metadata">
              <span>{ticketCategories[ticket.category]}</span>
              <time dateTime={ticket.createdAt}>{formatDate(ticket.createdAt)}</time>
            </div>
            <div className="inline-actions"><Badge value={ticket.status} /><Badge value={ticket.priority} kind="priority" /></div>
          </li>
        ))}
      </ul>
    </>
  );
}
