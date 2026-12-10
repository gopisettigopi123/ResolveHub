# ResolveHub ticket API

All routes below start with `/api/v1` and require the session cookie from `POST /auth/login`. Include the configured `Origin` header on POST, PATCH and DELETE. For the default local setup, send requests to `http://localhost:3000/api/v1` with `Origin: http://localhost:5173`.

| Method and path | Success response |
|---|---|
| `POST /tickets` | `201`, `{ ticket }`, and a `Location` header |
| `GET /tickets` | `200`, `{ items, pagination: { page, limit, total, totalPages } }`; items omit activity |
| `GET /tickets/:id` | `200`, `{ ticket }` including activity |
| `PATCH /tickets/:id` | `200`, `{ ticket }` with the updated version and activity |
| `DELETE /tickets/:id` | `204`; archives instead of permanently deleting |
| `GET /dashboard/stats` | `200`, `{ total, byStatus: { open, in_progress, resolved, closed } }` |

### Create a ticket

```json
{
  "title": "VPN is unavailable",
  "description": "The VPN stopped connecting after an update.",
  "category": "network",
  "priority": "high"
}
```

- Categories: `hardware`, `software`, `network`, `access`, `other`.
- Priorities: `low`, `medium`, `high`, `urgent`.
- Statuses: `open`, `in_progress`, `resolved`, `closed`. The server sets the initial status to `open`.
- List filters: `q` (case-insensitive literal substring across title and description), `status`, `category`, `priority`, `page` (default 1, maximum 10000), and `limit` (default 20, maximum 100). Filters combine, and tickets are ordered newest first.

### Update, archive, and visibility

Send the ticket’s latest numeric `version` as a quoted `If-Match` value on PATCH and DELETE (for example, `If-Match: "0"` for a new ticket). A missing header returns `428`; a stale version returns `409`. After a conflict, fetch the latest ticket before retrying. A PATCH that changes nothing leaves the version and activity untouched.

Regular users can see only their own unarchived tickets, and edit or archive them while Open. Admins can see all unarchived tickets, edit any non-Closed ticket, and archive any ticket. Only admins can change status: Open → In Progress → Resolved → Closed, with Resolved → In Progress allowed for reopening. Archived tickets are excluded from lists, details, and dashboard counts; their activity remains in MongoDB. Each activity entry records the actor ID, action, timestamp, and changed fields, if any.

Errors use `{ error: { code, message, fields? } }`. Common responses are `400` (invalid data), `401` (no session), `403` (disallowed action), `404` (missing or not visible), and `409` (stale version or invalid transition).

### Manual verification

In Postman, use the cookie jar with the same host for every request. Log in as a regular user, create a ticket, and note its ID and version. Log in as a second user and confirm the detail endpoint returns `404`. Log in as admin, PATCH with `{ "status": "in_progress" }` and the current version, then check the activity and counts. Archive it using its new version and verify it disappears from the list and dashboard.
