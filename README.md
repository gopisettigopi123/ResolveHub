# ResolveHub

ResolveHub is an IT help desk for reporting and tracking workplace IT issues. Employees raise requests and follow their progress; support administrators triage the queue and move tickets through resolution.

## Features

- Registration, login, and logout with requester and administrator roles.
- Dashboard with role-scoped ticket counts, a status breakdown, and recent tickets.
- Ticket creation, editing, archival, status transitions, and an activity timeline.
- Search by title or description, combined category/priority/status filters, and pagination.
- Responsive ticket table and mobile cards, with accessible form labels and error feedback.

## Demo

The screenshots use synthetic tickets and accounts.
![alt text](image.png)
![alt text](image-1.png)
![alt text](image-2.png)
![alt text](image-3.png)

| Desktop dashboard | Mobile ticket queue |
| --- | --- |
| ![Desktop dashboard showing counts, recent tickets and the status breakdown](docs/screenshots/dashboard.png) | ![Mobile ticket queue with an Open status filter and cards](docs/screenshots/mobile-queue.png) |

[View a ticket detail and its activity history](docs/screenshots/ticket-detail.png).

**Suggested demo:** Register and create a Network ticket. Sign in as an administrator in another browser profile and move it from Open to In progress. Refresh the requester’s detail page to show the transition and that edit controls are no longer available. Resolve and archive the ticket as the admin; show that the dashboard count drops.

## Stack and architecture

- **Frontend:** React, Vite, React Router, Axios, Tailwind CSS.
- **Backend:** Node.js, Express, Mongoose, MongoDB Atlas, Zod, JWT, and bcrypt.
- **Testing:** Node’s test runner, an optional MongoDB integration test, and an importable Postman collection.

```mermaid
flowchart LR
    React["React pages and reusable components"] -->|JSON via Axios| Express["Express routes and middleware"]
    Express --> Controllers["Controllers"]
    Controllers --> TicketService["Ticket service: ownership, status and activity"]
    Controllers --> User["User model"]
    TicketService --> Ticket["Ticket model"]
    User --> Mongo[("MongoDB")]
    Ticket --> Mongo
```

The browser uses a same-origin API: Vite proxies it in development, and Express serves the built client in production. Login sets an `HttpOnly`, `SameSite=Strict` JWT cookie (`Secure` in production). For protected requests, the server reads the caller’s current role from MongoDB instead of trusting the client. Ticket changes and their embedded activity events are saved together; version checks reject stale writes.

## Local setup

1. Install Node.js 22.12 or newer (use a supported LTS release) and npm.
2. From the project root, run `npm ci`.
3. Copy `server/.env.example` to `server/.env`.
4. In Atlas, create a database user with read/write access to a development database and allow your current IP under Network Access. Set `MONGODB_URI` to the connection string, supplying a database name such as `resolvehub_dev`.
5. Generate a signing secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set `JWT_SECRET` locally. Keep your populated environment file out of Git.
6. Run `npm run dev` and open <http://localhost:5173>. Keep `APP_ORIGIN` set to the exact browser origin. The API defaults to port 3000.

To create an admin, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the local environment file, then run `npm run create-admin`. Use an unused email: this command never promotes or overwrites an existing account. Remove the setup password from the file afterward.

To serve the production build, run `npm run build` and `npm start` with `NODE_ENV=production` and the public HTTPS URL as `APP_ORIGIN`. The production cookie requires HTTPS.

## API and testing

- See the [API reference](docs/ticket-api.md) for endpoints, payloads, role rules, and status codes.
- Import the [Postman collection](docs/resolvehub.postman_collection.json) and run **Sign in as requester**, then **Ticket walkthrough (requester)** in order. Change the example email for repeat runs or skip registration if the account already exists. Keep the same API host so Postman retains the session cookie.
- Run `npm test` for authentication and request validation. To include persistence and concurrent edit checks, set `MONGODB_TEST_URI` to a separate local or test MongoDB instance first. The suite creates and drops a uniquely named test database; the test user needs permission for both operations.
- Run `npm run build` to verify the frontend. For manual testing, follow the demo above, then apply a filter and refresh to check URL persistence. Use a phone viewport to verify the mobile cards and forms.

## Known limitations

- Ticket search is a literal substring match intended for small queues. Embedded activity is not separately paginated.
- Logout clears the cookie but does not revoke a previously copied JWT. Tokens expire after two hours, and the rate limiter uses process memory.
- The integration suite was verified on temporary local MongoDB. Connecting to Atlas requires your own database and credentials.
- Attachments, assignment, notifications, and password reset are outside this assessment scope.

## Code0 development experience

No Code0 activities have been verified or recorded. The assessment requires **3–5 real activities**, so this section must be completed before submission. See the [Code0 activity log](docs/code0-activity.md) for a short template and candidate tasks. Do not count work done by other tools as Code0 usage.

1.Explain what happens from clicking Sign in to restoring the session on refresh. Show where the role comes from. Don’t change files.”
->Clicking Sign in submits the email and password from AuthPage to signIn() in client/src/auth/session.jsx. That posts to /api/v1/auth/login. The server validates the input, looks up the user, and checks the password hash. On success, it sets a signed session cookie and returns the user profile. The client stores that profile in React memory and navigates to /.

The cookie is HttpOnly, SameSite=Strict, and valid for two hours; production also marks it Secure. The JWT contains the user ID, not the role. On refresh, React memory is reset, so SessionProvider calls /api/v1/auth/me. The browser sends the cookie; the server verifies it, loads the user by ID from the database, and returns a fresh profile. Once loading finishes, the app renders the session; if the session is invalid or expired, the user remains signed out and protected pages redirect to /login.

Role source: server/src/models/user.js defines the persisted role (user or admin, defaulting to user). Registration always creates a user; server/scripts/create-admin.js creates an admin. The role is returned in the profile and reloaded from the database on /auth/me, rather than trusted from the JWT.

2.“Trace the backend checks for reading and editing a ticket. What should happen if a second requester opens someone else’s ticket?”


-->Editing a ticket: PATCH /tickets/:id checks the If-Match version header and validates the body, then calls the same scoped get() before applying role and status rules. So, with a valid header and body, a second requester trying to edit someone else’s ticket also gets 404, not a permission response. Missing or malformed version headers, or invalid bodies, can be rejected earlier with 428 or 400. For tickets they can access, requesters can edit details only while the ticket is open; the server rejects disallowed changes with 403. The client also hides edit controls when not allowed, but the server enforces access.

In practice, another requester won’t see the ticket in their list. If they open its URL directly, the detail page shows the “Ticket not found” error and a retry option. The tests explicitly cover another user receiving 404 on a ticket read; the edit behavior follows from the same scoped lookup. No files were changed.

3.Suggest two edge cases for ticket search and filters, with steps and expected results. Don’t change files.”

-->Treat search punctuation literally: Create a ticket titled VPN [west] issue, then search for [west]. Expected: It matches the literal text, not tickets whose titles happen to contain one of the characters w, e, s, or t. This exercises the search escaping in server/src/services/tickets.js.
Combine search with requester scoping: As one requester, search and filter for a known ticket belonging to another requester—for example, query its title with status=open. Expected: No results and pagination.total is 0; search and filters must not reveal tickets outside the requester’s scope.