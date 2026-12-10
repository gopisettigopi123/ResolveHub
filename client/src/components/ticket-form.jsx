import { useState } from 'react';
import { errorMessage } from '../api/client';
import { ticketCategories, ticketPriorities } from '../api/tickets';
import { SelectOptions } from './ticket-ui';

export function TicketForm({ ticket, submit, cancel, buttonLabel = 'Save changes', onConflict }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [conflict, setConflict] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    setErrors({});
    try {
      await submit(values);
    } catch (failure) {
      setError(errorMessage(failure));
      setErrors(failure.response?.data?.error?.fields ?? {});
      setConflict(failure.response?.data?.error?.code === 'STALE_TICKET');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ticket-form" onSubmit={handleSubmit}>
      <label>Title
        <input name="title" minLength={3} maxLength={120} required defaultValue={ticket?.title} aria-invalid={!!errors.title} />
        {errors.title && <small>{errors.title}</small>}
      </label>
      <label>Description
        <textarea name="description" rows={6} minLength={10} maxLength={3000} required
          defaultValue={ticket?.description} aria-invalid={!!errors.description} />
        {errors.description && <small>{errors.description}</small>}
      </label>
      <div className="field-pair">
        <label><span id="ticket-category-label">Category</span>
          <select name="category" aria-labelledby="ticket-category-label" defaultValue={ticket?.category ?? ''}
            required aria-invalid={!!errors.category}>
            <option value="" disabled>Select category</option><SelectOptions options={ticketCategories} />
          </select>
          {errors.category && <small>{errors.category}</small>}
        </label>
        <label><span id="ticket-priority-label">Priority</span>
          <select name="priority" aria-labelledby="ticket-priority-label" defaultValue={ticket?.priority ?? 'medium'}
            required aria-invalid={!!errors.priority}>
            <SelectOptions options={ticketPriorities} />
          </select>
          {errors.priority && <small>{errors.priority}</small>}
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="inline-actions">
        <button type="submit" disabled={busy || conflict}>{busy ? 'Saving…' : buttonLabel}</button>
        {cancel && <button className="secondary" type="button" onClick={cancel} disabled={busy}>Cancel</button>}
        {conflict && <button className="secondary" type="button" onClick={onConflict}>Discard edits and reload</button>}
      </div>
    </form>
  );
}
