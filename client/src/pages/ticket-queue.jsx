import { Link, useSearchParams } from 'react-router-dom';
import { useApi } from '../api/use-api';
import { ticketStatuses, ticketCategories, ticketPriorities } from '../api/tickets';
import { useSession } from '../auth/session';
import { PageHeader, RequestState, SelectOptions, TicketList } from '../components/ticket-ui';

const filters = [
  ['status', 'Status', ticketStatuses],
  ['priority', 'Priority', ticketPriorities],
  ['category', 'Category', ticketCategories],
];

export function TicketQueue() {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const request = useApi('/tickets' + (query ? '?' + query : ''));
  const pagination = request.data?.pagination;

  function apply(key, value) {
    const next = new URLSearchParams(params);
    if (key !== 'page') next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  function search(event) {
    event.preventDefault();
    const input = new FormData(event.currentTarget).get('q');
    apply('q', input.trim());
  }

  return (
    <>
      <PageHeader title={user.role === 'admin' ? 'Ticket queue' : 'My tickets'}
        description={user.role === 'admin' ? 'Find, prioritize, and resolve support requests.' : 'Review and manage your support requests.'}>
        <Link className="button" to="/tickets/new">+ New ticket</Link>
      </PageHeader>
      <section className="panel" aria-label="Tickets">
        <div className="queue-controls">
          <form className="search" onSubmit={search}>
            <label>Search tickets
              <input type="search" name="q" key={params.get('q')} defaultValue={params.get('q') ?? ''} maxLength={120}
                placeholder="Search title or description" />
            </label>
            <button type="submit" className="secondary">Search</button>
          </form>
          <div className="filters">
            {filters.map(([key, label, labels]) => (
              <label key={key}><span id={'filter-label-' + key}>{label}</span>
                <select aria-labelledby={'filter-label-' + key} value={params.get(key) ?? ''}
                  onChange={(event) => apply(key, event.target.value)}>
                  <option value="">All</option><SelectOptions options={labels} />
                </select>
              </label>
            ))}
          </div>
        </div>
        {query && <div className="queue-reset"><Link to="/tickets">Reset search and filters</Link></div>}
        {request.data ? (
          <>
            <TicketList tickets={request.data.items} search={query ? '?' + query : ''} />
            <div className="queue-footer">
              <span>{pagination.total} {pagination.total === 1 ? 'ticket' : 'tickets'}</span>
              {(pagination.totalPages > 1 || pagination.page > 1) && (
                <div className="inline-actions">
                  <button type="button" className="secondary" disabled={pagination.page <= 1} onClick={() => apply('page', pagination.page - 1)}>Previous</button>
                  <span>Page {pagination.page}</span>
                  <button type="button" className="secondary" disabled={pagination.page >= pagination.totalPages} onClick={() => apply('page', pagination.page + 1)}>Next</button>
                </div>
              )}
            </div>
          </>
        ) : <RequestState request={request} />}
      </section>
    </>
  );
}
