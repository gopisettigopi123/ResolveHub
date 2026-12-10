import { Link } from 'react-router-dom';
import { useSession } from '../auth/session';
import { useApi } from '../api/use-api';
import { ticketStatuses } from '../api/tickets';
import { PageHeader, RequestState, TicketList } from '../components/ticket-ui';

export function Dashboard() {
  const { user } = useSession();
  const stats = useApi('/dashboard/stats');
  const recent = useApi('/tickets?limit=5');
  const admin = user.role === 'admin';

  return (
    <>
      <PageHeader title="Overview" description={admin ? 'Track incoming and resolved requests across the help desk.' : 'Track your IT requests and see what needs attention.'}>
        <Link className="button" to="/tickets/new">+ New ticket</Link>
      </PageHeader>

      {stats.data ? (
        <section aria-label="Ticket statistics">
          <div className="metrics">
            <Link to="/tickets" className="panel metric"><span>Total tickets</span><strong>{stats.data.total}</strong></Link>
            {Object.entries(ticketStatuses).map(([status, label]) => (
              <Link key={status} className="panel metric" to={'/tickets?status=' + status}>
                <span><i className={'status-dot dot-' + status} aria-hidden="true" />{label}</span>
                <strong>{stats.data.byStatus[status]}</strong>
              </Link>
            ))}
          </div>
          <section className="panel distribution" aria-labelledby="status-heading">
            <div><h2 id="status-heading">Status breakdown</h2><p>Share of unarchived tickets by status</p></div>
            <div className="status-bars">
              {Object.entries(ticketStatuses).map(([status, label]) => {
                const count = stats.data.byStatus[status];
                const share = stats.data.total ? Math.round(count / stats.data.total * 100) : 0;
                return (
                  <div className="status-row" key={status}>
                    <span>{label}</span>
                    <progress className={'dot-' + status} max="100" value={share} aria-label={label + ' share'} />
                    <strong>{share}%</strong>
                  </div>
                );
              })}
            </div>
          </section>
        </section>
      ) : <RequestState request={stats} />}

      <section className="panel" aria-labelledby="recent-heading">
        <div className="panel-heading"><h2 id="recent-heading">Recent tickets</h2><Link to="/tickets">View all tickets →</Link></div>
        {recent.data ? <TicketList tickets={recent.data.items} /> : <RequestState request={recent} />}
      </section>
    </>
  );
}
