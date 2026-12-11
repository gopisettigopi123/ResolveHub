# Code0 activity log

This log is intentionally blank. Use the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) on 3–5 real tasks, then add your verified findings to the README before submitting.

| Task | What I asked Code0 | What it suggested | What I verified independently | Outcome |
| --- | --- | --- | --- | --- |
| — | — | — | — | — |

Possible tasks (not completed activities):

1. Ask Code0 to explain how login, cookie verification, and the current database role work together. Compare its explanation with the source and demonstrate the behavior with the Postman auth requests.

->Clicking Sign in submits the email and password from AuthPage to signIn() in client/src/auth/session.jsx. That posts to /api/v1/auth/login. The server validates the input, looks up the user, and checks the password hash. On success, it sets a signed session cookie and returns the user profile. The client stores that profile in React memory and navigates to /.

The cookie is HttpOnly, SameSite=Strict, and valid for two hours; production also marks it Secure. The JWT contains the user ID, not the role. On refresh, React memory is reset, so SessionProvider calls /api/v1/auth/me. The browser sends the cookie; the server verifies it, loads the user by ID from the database, and returns a fresh profile. Once loading finishes, the app renders the session; if the session is invalid or expired, the user remains signed out and protected pages redirect to /login.

Role source: server/src/models/user.js defines the persisted role (user or admin, defaulting to user). Registration always creates a user; server/scripts/create-admin.js creates an admin. The role is returned in the profile and reloaded from the database on /auth/me, rather than trusted from the JWT.

2. Ask Code0 to review ownership and status transition rules. Check the results against the role matrix and the MongoDB integration suite.
3. Ask Code0 to suggest an edge case for the queue filters or a stale ticket edit. Reproduce the expected behavior and record what that revealed.
4. Ask Code0 to review the mobile filter controls or activity timeline for usability. Check the suggestion in a mobile browser viewport and record any change you kept.
