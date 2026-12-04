# Player view and a locked admin panel: design

Date: 2026-12-04 · Base: `main` (`bcb8f72`)

## Intent

Players watch their own game live from a link the admin gives them. They compete against each other, and a prompt is a player's secret strategy: **no player may see another player's prompt**, neither on screen nor in any API response.

Today there is no login and everything is one app:
- `GET /api/game-sessions` sends the whole roster's `prompt_text`; `/api/players` and `/api/prompts` return every prompt;
- the `/submit` page lists every submission with its text;
- the "Why?" inspector shows the agent's prompt;
- anyone who opens `/admin` or calls the API can manage games and swap the model's API key.

Hiding the menu achieves nothing. The separation has to live in the backend.

## Goals

1. Every session has a random, unguessable `share_token`. A player's link is `/watch/<share_token>`.
2. A public viewer API returns one game by token, **without prompts or emails**, plus its bids with reasons.
3. `/watch/<token>` shows that one game: rostrum, lot strip, agents, transcript, "Why?" with the reason and the raw model reply, standings, replay of closed lots. No admin menu, no list of other games, no forms, no actions.
4. The admin panel and every non-public endpoint require logging in with the admin password.
5. The admin copies a player link in one click.

## Non-goals

- Player accounts, per-player links, showing a player their own prompt.
- Revealing prompts after the game ends. Only the admin ever sees prompts. This is Claude's call, easy to reverse later.
- Revoking or rotating a share token (can come later).
- Protecting the `POST /api/prompts/webhook`. It stays public: a submission waits for admin review anyway.
- Visual refresh and new interactivity. That is a separate project, done after this one.
- Exposing the app to players' devices (a tunnel), HTTPS, a public API URL and CORS for it. The user will do this later with a tunnel; nothing here may make it harder (see Deployment).

## Anti-goals

- A prompt (`prompt_text`), an email, or the list of other games in any public API response or on any public page.
- An admin panel that "works" without a password because the variable is unset. No password means the panel is locked, not open.
- A player view that requires logging in.

## Approaches

**Chosen (by the user): A, one app with two entrances, a protected API, and a random token in the link.**

Considered and rejected:
- **B: two separate frontend apps.** Admin code never reaches the player's browser, but the backend provides the security either way. The cost is a second build, a second container and duplicated config.
- **Session id in the link instead of a token.** A MongoDB ObjectId is partly guessable (timestamp and counter). The user picked the token.

## Design

### Backend

**Config** (`app/core/config.py`, `.env.example`, `AGENTS.md`):
- `ADMIN_PASSWORD`: the admin password. Empty means login always fails (fail closed), and the backend logs a warning at startup. `.env.example` and `docker-compose.yml` set a development value.
- `ADMIN_TOKEN_TTL_HOURS`: default 12.

**Login** (new `auth` router):
- `POST /api/auth/login` `{password}` → `{token, expires_at}`. Password compared with `hmac.compare_digest`. A wrong password returns 401.
- Guessing guard (Claude's call): an in-memory limit of failed attempts per client IP (e.g. 5 per minute → 429 with `Retry-After`). Stdlib only.
- The token is stateless: an HMAC-SHA256-signed expiry. The key is derived from `ADMIN_PASSWORD`, so changing the password invalidates old tokens. Stdlib only, no new dependencies.
- `GET /api/auth/me` → 200 with a valid token, else 401. The frontend uses it to check the session on load.

**Protection:** a FastAPI dependency `require_admin` (header `Authorization: Bearer <token>`) on the routers `users`, `game_sessions`, `players`, `prompts` (except the webhook), `admin`, `google_forms` (except `GET /api/entry-form`). A missing or invalid token returns 401.

**Public endpoints** (no token): `/api/health`, `/api/auth/login`, `POST /api/prompts/webhook`, `GET /api/entry-form`, and a new `watch` router:
- `GET /api/watch/{share_token}` → `PublicGameSessionOut`. Same shape as `GameSessionOut`, except:
  - the roster has no `prompt_text` (a separate `PublicRosterEntryOut` model, not `None` in the old one);
  - no `share_token`, no `start_blockers`.
  An unknown token returns 404.
- `GET /api/watch/{share_token}/bids` (`?lot_number=`) → the same list as `/game-sessions/{id}/bids`, with `reason` and `raw_response`. The user decided players may see other agents' reasons. `raw_response` stays too (Claude's call: it is the same model output), accepting that a model may paraphrase its own prompt there.
- A `pending` session can be viewed (a player may open the link before the start).

**Session token:**
- On session creation, `share_token = secrets.token_urlsafe(16)`, stored on the document, with a unique index.
- A startup migration (`services/migrations.py`) gives a token to sessions that lack one.
- `GameSessionOut` (admin only) includes `share_token`.

### Frontend

**Routes** (`router.tsx`):
- Public, each outside `RootLayout`:
  - `/watch/:token`: `WatchLayout` + `WatchPage`;
  - `/login`;
  - `/submit`.
- Admin, meaning today's `RootLayout` and its pages under the same paths (`/`, `/admin`, `/leaderboard`): behind a guard. Without a valid token, redirect to `/login?next=<path>`.

**API client** (`api/client.ts`):
- An interceptor adds `Authorization` from the token in `localStorage`.
- A 401 from a protected endpoint clears the token and moves to `/login`.
- A log-out action in the sidebar.

**`WatchLayout`:** a slim bar with the wordmark, the game name, the live indicator and the theme switch. No drawer, no command palette, no `OnTheBlock`.

**`WatchPage`:**
- Uses new hooks `useWatchSession(token)` and `useWatchBids(token, live)`, polling at the same cadence as today's hooks (faster while the game runs).
- Renders the game through today's `Arena` component, extracted from `GamePage` into a shared file, in viewer mode.
- In viewer mode, `AgentInspector` **does not render the prompt section at all** (not "No prompt text recorded").
- States:
  - game not started yet: a message, and the page keeps refreshing on its own;
  - unknown token: "This link doesn't lead to a game", with no link to admin;
  - lost connection: the same banner as today.
- The `?lot=` and `?agent=` params work as today.

**The `/submit` page** stays public (steps, tips, embedded form) but **without the submissions list**. The list with prompt text already lives in the admin panel (prompt review); if something is missing there, move it to admin.

**Admin:**
- `CopyViewLink` copies the player link `<origin>/watch/<share_token>` with the current `lot`/`agent`, labelled "Copy player link".
- The admin session list offers the same action on each session.
- The leaderboard stays on the admin side, because it links to every game.

### Deployment (only what keeps a later tunnel easy)

- The player link is built from the admin's browser origin. Once the admin opens the app through the tunnel URL, links are right without new config.
- The frontend nginx image gets an SPA fallback (`try_files $uri /index.html`), so opening `/watch/<token>` directly works in compose, not only in `npm run dev`.
- `docker-compose.yml` passes `ADMIN_PASSWORD` from the shell environment, with the development value only as the fallback (`${ADMIN_PASSWORD:-…}`), so a real password never has to live in the repo.
- A public API URL, CORS for the tunnel host and HTTPS are left to the tunnel work.

### Tests and CI

- Backend:
  - login: right and wrong password, empty password, expired and forged token;
  - `require_admin` on a representative endpoint of each router;
  - the public API, including **a test that no `/api/watch/...` response contains a `prompt_text` or email key**;
  - the token migration;
  - the `client` fixture in `conftest.py` becomes logged in, and a new `anon_client` fixture is not, so existing tests need no changes.
- Frontend:
  - the route guard;
  - login and the 401 interceptor;
  - `WatchPage`: its states, and no prompt in the inspector;
  - `/submit` without the submissions list.
- Coverage stays ≥90% in both parts, and all 7 CI jobs stay green, as today.

## Left to the builder

- The exact admin token format (e.g. `base64(expiry).hex(hmac)`), as long as it is stateless, stdlib-only and compared in constant time.
- How to extract `Arena` from `GamePage` and how to pass viewer mode (prop or context).
- The look of the login page and of the player view's messages, in the current visual system (brass/slate, Bricolage + JetBrains Mono).
- Whether `/game-sessions/{id}/bids` and `/watch/{token}/bids` share one service function. They should.
