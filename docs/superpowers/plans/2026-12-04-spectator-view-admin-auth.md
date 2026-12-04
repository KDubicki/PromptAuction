# Player Watch View and Locked Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players open `/watch/<share_token>` and watch one game without ever receiving another player's prompt; everything else is behind an admin password.

**Architecture:**
- **Backend:**
  - a stateless HMAC admin token, enforced by a `require_admin` dependency on every router except a few public routes;
  - a new public `watch` router that serves one session by its random `share_token`, through a response model that has no prompt field.
- **Frontend:**
  - a theme root wraps two public areas (`/login`, `/watch/:token`, `/submit`) and the existing admin app;
  - the admin app is guarded by a token check;
  - the existing `Arena` is reused in the player view, with the prompt section switched off.

**Tech Stack:**
- Backend: FastAPI, Motor/mongomock, Pydantic v2, pytest + httpx.
- Frontend: React 19, react-router 7 (`createBrowserRouter`), TanStack Query 5, Axios, MUI 9, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-04-spectator-view-admin-auth-design.md`

## Global Constraints

- No new dependencies, backend or frontend. Use stdlib `hmac`, `hashlib`, `secrets`, `base64` and `time`.
- `ADMIN_PASSWORD` empty → login always fails (401) and a warning is logged at startup. Never treat an empty password as "open".
- `ADMIN_TOKEN_TTL_HOURS` default `12`.
- Login guard: max 5 failed attempts per client IP per 60 s → 429 with a `Retry-After` header.
- `share_token = secrets.token_urlsafe(16)`, with a unique index on `game_sessions.share_token`.
- Public endpoints:
  - `GET /api/health`
  - `POST /api/auth/login`
  - `GET /api/auth/me` (it answers 401 by itself)
  - `POST /api/prompts/webhook`
  - `GET /api/entry-form`
  - `GET /api/watch/{token}`
  - `GET /api/watch/{token}/bids`

  Everything else returns 401 without `Authorization: Bearer <token>`.
- No public response may contain a `prompt_text` key, an `email` key, a `share_token` key, or data from another session.
- Code, comments and UI copy in English. Conventional commits. Work on `main`, one task per commit, and push. The next task starts only after all 7 CI jobs are green: ruff, mypy, pytest ≥90%, eslint, tsc, vitest ≥90%, Docker build.
- Run vitest with output redirected to a file (`npm run test:coverage > /tmp/vitest.log 2>&1`); it can hang silently otherwise.

## Review Focus

1. **An expired or forged admin token mid-session.** The admin is sent to `/login?next=<where they were>` and comes back there after logging in; no blank screen or retry loop. *(Task 3: interceptor test + LoginPage `next` test.)*
2. **A 401 from a public call** (`/watch/...` or a wrong password on `/auth/login`). It must **not** redirect to `/login` or clear anything; the player sees the "no game" page and the admin sees "Wrong password". *(Task 3: interceptor test.)*
3. **A player opens a link to a `pending` game, which the admin then starts.** The page refreshes on its own into the live room without a reload. *(Task 4: WatchPage test with the hook returning pending, then running.)*
4. **Sessions created before this change.** They get a token at startup, and the admin's "Copy player link" works for them. *(Task 2: migration test.)*
5. **`?lot=` / `?agent=` copied from the admin's view into the player link.** They open the same lot and followed agent for the player. *(Task 5: CopyViewLink test.)*

---

### Task 1: Backend admin login and protected routers

**Files:**
- Create: `backend/app/core/auth.py`, `backend/app/routers/auth.py`, `backend/tests/test_auth.py`
- Modify:
  - `backend/app/core/config.py` (add `admin_password: str = ""`, `admin_token_ttl_hours: float = 12`)
  - `backend/app/main.py` (include routers with the dependency, startup warning)
  - `backend/app/routers/prompts.py` (move the webhook to `public_router`)
  - `backend/app/routers/google_forms.py` (move `/entry-form` to `public_router`)
  - `backend/tests/conftest.py`
  - `backend/.env.example`, `docker-compose.yml`, `AGENTS.md`

**Interfaces:**
- Produces, in `app/core/auth.py`:
  - `def issue_admin_token(now: float | None = None) -> tuple[str, datetime]`: returns the token and its UTC expiry.
  - `def verify_admin_token(token: str, now: float | None = None) -> bool`: false for an empty `ADMIN_PASSWORD`, a bad signature, a malformed token or a past expiry. Compares with `hmac.compare_digest`.
  - `def check_password(password: str) -> bool`: false when `settings.admin_password == ""`.
  - `async def require_admin(authorization: str | None = Header(default=None)) -> None`: raises `HTTPException(401, "Admin login required", headers={"WWW-Authenticate": "Bearer"})`.
  - `class LoginThrottle` with `def blocked(self, ip: str, now: float) -> float | None` (seconds to wait, or `None`), `def record_failure(self, ip: str, now: float) -> None` and `def reset(self) -> None`.
  - Module singleton `login_throttle = LoginThrottle(limit=5, window_s=60)`.
- Token format: `"<expiry_epoch_int>.<hex hmac_sha256(key, expiry)>"`, where `key = sha256(b"promptauction-admin:" + admin_password)`. Changing the password therefore kills old tokens.
- Produces, in `app/routers/auth.py` (`prefix="/auth"`):
  - `POST /login` body `LoginRequest{password: str}` → `LoginResponse{token: str, expires_at: datetime}`. 401 `"Wrong password"`; 429 when throttled.
  - `GET /me` → `{"status": "ok"}`, guarded by `require_admin`.
- In `main.py`: `include_router(r, prefix="/api", dependencies=[Depends(require_admin)])` for `users`, `game_sessions`, `players`, `prompts.router`, `admin`, `google_forms.router`. No dependency for `auth`, `prompts.public_router` or `google_forms.public_router`.
- Test fixtures (`conftest.py`):
  - `client` monkeypatches `settings.admin_password = "test-admin"` and sends a valid `Authorization` header by default;
  - new `anon_client` has no header;
  - an autouse fixture calls `login_throttle.reset()`.

Existing tests keep passing unchanged. `test_main_lifespan.py` only calls `/api/health` and CORS, which stay public.

- [ ] **Step 1: Write the failing tests in `backend/tests/test_auth.py`.**

```python
async def test_login_with_the_right_password_returns_a_working_token(anon_client): ...
    # POST /api/auth/login {"password": "test-admin"} → 200; GET /api/auth/me with Bearer token → 200
async def test_login_with_a_wrong_password_is_401(anon_client): ...  # detail == "Wrong password"
async def test_login_always_fails_when_no_password_is_configured(anon_client, monkeypatch): ...
    # settings.admin_password = "" ; POST {"password": ""} → 401
def test_expired_token_is_rejected(): ...      # issue at now=0 with ttl 12h; verify at now=12*3600+1 → False
def test_forged_signature_is_rejected(): ...   # flip last hex char → False; "garbage" → False; "" → False
def test_changing_the_password_invalidates_tokens(monkeypatch): ...
async def test_sixth_failed_login_within_a_minute_is_throttled(anon_client): ...
    # 5 wrong → 401 each; 6th → 429 with "Retry-After" header
@pytest.mark.parametrize("method,path", [
    ("GET", "/api/users"), ("GET", "/api/game-sessions"), ("GET", "/api/players"),
    ("GET", "/api/prompts"), ("GET", "/api/admin/llm-provider"), ("GET", "/api/admin/google-form"),
])
async def test_admin_endpoints_need_a_token(anon_client, method, path): ...  # → 401
async def test_public_endpoints_need_no_token(anon_client): ...
    # /api/health 200; /api/entry-form not 401; POST /api/prompts/webhook not 401
```

- [ ] **Step 2: Run them to see them fail.**
  Run: `cd backend && pytest tests/test_auth.py -v`
  Expected: errors on `anon_client` / `ModuleNotFoundError: app.core.auth`.

- [ ] **Step 3: Implement `app/core/auth.py`, `app/routers/auth.py`, the router split and the conftest fixtures** per the Interfaces above.
  - Read the client IP from `request.client.host`, falling back to `"unknown"`.
  - Log `"ADMIN_PASSWORD is not set; the admin panel stays locked"` at WARNING in `lifespan` when the password is empty.

- [ ] **Step 4: Run the whole backend suite and the linters.**
  Run: `cd backend && ruff check app && mypy && pytest --cov --cov-report=term-missing`
  Expected: all pass, coverage ≥90%.

- [ ] **Step 5: Update config and docs.**
  - `.env.example`: add `ADMIN_PASSWORD=dev-admin` and `ADMIN_TOKEN_TTL_HOURS=12` with a comment.
  - `docker-compose.yml` backend: `environment: ADMIN_PASSWORD: ${ADMIN_PASSWORD:-dev-admin}`.
  - `AGENTS.md`:
    - add both variables to the env table and the two `/api/auth/*` rows to the endpoint table;
    - change "Pending Implementation" item 2 to "admin panel protected by `ADMIN_PASSWORD`; no player accounts".

- [ ] **Step 6: Commit, push and wait for green CI.**

```bash
git add backend docker-compose.yml AGENTS.md
git commit -m "feat(auth): lock the admin API behind ADMIN_PASSWORD"
git push && gh run watch $(gh run list --commit $(git rev-parse HEAD) --json databaseId -q '.[0].databaseId') --exit-status
```

---

### Task 2: Backend share token and public watch API

**Files:**
- Create: `backend/app/routers/watch.py`, `backend/tests/test_watch.py`
- Modify:
  - `backend/app/routers/game_sessions.py:35-52` (`create_game_session` sets `share_token`)
  - `backend/app/services/game_sessions.py` (`session_to_out`, `list_bids`, new lookup)
  - `backend/app/schemas/game.py`
  - `backend/app/services/migrations.py`
  - `backend/app/db/mongo.py:54-58` (add the unique index)
  - `backend/app/main.py` (call the migration, include `watch.router` without the dependency)
  - `AGENTS.md`

**Interfaces:**
- Consumes: the `anon_client` and `client` fixtures from Task 1.
- Produces:
  - Schemas: `GameSessionOut.share_token: str | None = None`.
  - New models:
    - `PublicRosterEntryOut`: `RosterEntryOut` minus `prompt_text`, defined as its own class and not a subclass.
    - `PublicGameSessionOut`: `GameSessionOut` minus `share_token` and `start_blockers`, with `roster: list[PublicRosterEntryOut]`.
  - `services/game_sessions.py`:
    - `async def get_session_by_token(db, share_token: str) -> dict`: raises `SessionError(SESSION_NOT_FOUND, 404)`.
    - `def to_public(out: GameSessionOut) -> PublicGameSessionOut`.
    - `async def list_bids_of(db, session: dict, lot_number: int | None) -> list[BidOut]`. The existing `list_bids(db, session_id, lot_number)` becomes `get_session` + `list_bids_of`.
  - `services/migrations.py`: `async def add_share_tokens(db) -> int` (number of sessions updated).
  - `routers/watch.py` (`prefix="/watch"`):
    - `GET /{share_token}` → `PublicGameSessionOut`;
    - `GET /{share_token}/bids?lot_number=` → `list[BidOut]`.

- [ ] **Step 1: Write the failing tests in `backend/tests/test_watch.py`.**

```python
async def test_new_session_gets_a_share_token(client): ...
    # POST /api/game-sessions → share_token is a str, len >= 20; two sessions → different tokens
async def test_watch_returns_the_game_without_prompts_or_emails(client, anon_client, ...): ...
    # build a started session with a roster whose entries carry prompt_text (reuse helpers from test_session_auction_api.py)
    # GET /api/watch/{token} via anon_client → 200, name/lots/standings match;
    # json.dumps(body) contains none of '"prompt_text"', '"email"', '"share_token"', '"start_blockers"'
    # and does not contain the roster's actual prompt text string
async def test_watch_bids_carry_reasons_and_raw_replies(client, anon_client, mock_db): ...
    # insert a player_bids doc with reason + raw_response → both present; ?lot_number filters
async def test_unknown_token_is_404(anon_client): ...  # both endpoints
async def test_a_pending_game_can_be_watched(client, anon_client): ...  # status == "pending", 200
async def test_add_share_tokens_fills_only_missing_ones(mock_db): ...
    # one doc without token, one with "keep-me" → returns 1; "keep-me" unchanged; new token non-empty
```

- [ ] **Step 2: Run them to see them fail.**
  Run: `cd backend && pytest tests/test_watch.py -v`
  Expected: FAIL (no `share_token`, 404 on `/api/watch`).

- [ ] **Step 3: Implement.**
  - The migration runs in `lifespan` after `mark_void_tries`.
  - The index is `IndexModel([("share_token", ASCENDING)], unique=True, sparse=True)`. Sparse, so documents from before the migration do not collide on null.
  - Build `to_public` with `PublicGameSessionOut.model_validate(out.model_dump(exclude={"share_token", "start_blockers"}))`, so the public model's missing `prompt_text` field drops it on the way through.

- [ ] **Step 4: Run the whole backend suite and the linters.** Same command as Task 1, Step 4.

- [ ] **Step 5: Docs.** In `AGENTS.md`, add the two `/api/watch/*` rows and note `share_token` on `POST /api/game-sessions`.

- [ ] **Step 6: Commit `feat(watch): public read-only game view by share token`, push and wait for green CI.**

---

### Task 3: Frontend admin login, guard and theme root

**Files:**
- Create:
  - `frontend/src/auth.ts`, `frontend/src/auth.test.ts`
  - `frontend/src/layouts/ThemeRoot.tsx`, `frontend/src/layouts/RequireAdmin.tsx`, `frontend/src/layouts/RequireAdmin.test.tsx`
  - `frontend/src/pages/LoginPage.tsx`, `frontend/src/pages/LoginPage.test.tsx`
- Modify:
  - `frontend/src/api/client.ts` (+ `client.test.ts`)
  - `frontend/src/api/hooks.ts` (+ `hooks.test.tsx`)
  - `frontend/src/router.tsx`, `frontend/src/router.test.tsx`, `frontend/src/App.test.tsx`
  - `frontend/src/layouts/RootLayout.tsx` (+ its test)

**Interfaces:**
- Produces, in `auth.ts`:
  - `export const ADMIN_TOKEN_KEY = 'promptauction.adminToken'`
  - `getAdminToken(): string | null`, `setAdminToken(token: string): void`, `clearAdminToken(): void`
  - `isPublicRequest(url: string | undefined): boolean`: true for URLs starting with `/watch`, `/auth/login`, `/entry-form`.
- `api/client.ts`:
  - The request interceptor sets `Authorization: Bearer <token>` when a token exists.
  - The response interceptor, on a 401 where `!isPublicRequest(config.url)`, calls `clearAdminToken()` and then `window.location.assign('/login?next=' + encodeURIComponent(location.pathname + location.search))`. It does nothing if the path is already `/login`. Re-reject the error.
- `api/hooks.ts`:
  - `useLogin()` is a mutation: `(password: string) => Promise<{ token: string; expires_at: string }>`. On success it calls `setAdminToken`.
  - `useAdminCheck()` queries `['auth', 'me']` against `GET /auth/me`, with `enabled: getAdminToken() !== null`, `retry: false` and `staleTime: 60_000`.
- `ThemeRoot` (layout route element):
  - Owns `useColorMode`, `ThemeProvider`, `CssBaseline` and `NotifyProvider`, then renders `<Outlet />`. All of these move out of `RootLayout`.
  - Exposes `useThemePreference(): { mode: ColorMode; preference: ThemePreference; setPreference: (p: ThemePreference) => void }` through a context. `RootLayout` and the later public layout read it.
- `RequireAdmin` (layout route element):
  - No token → `<Navigate to={'/login?next=' + encodeURIComponent(pathname + search)} replace />`.
  - While `useAdminCheck` loads → a centered `CircularProgress` labelled "Checking your login".
  - On error → the same navigation.
  - On success → `<Outlet />`.
- `LoginPage` at `/login`:
  - A password field labelled "Admin password" and a "Log in" button.
  - Wrong password → inline "Wrong password"; 429 → "Too many tries. Wait a minute and try again."
  - On success, navigates to a `next` that starts with `/` and not `//`, else `/`.
  - Already holding a token → navigate straight to `next`.
- `RootLayout` sidebar footer: a "Log out" button next to `ThemeSwitch`. It calls `clearAdminToken()`, `queryClient.clear()` and navigates to `/login`.
- Router tree:

```
{ path: '/', element: <ThemeRoot/>, errorElement: <ShellError/>, children: [
  { path: 'login', element: <LoginPage/> },
  { element: <RequireAdmin/>, children: [
    { element: <RootLayout/>, children: [ { errorElement: <RouteError/>, children: [
      index GamePage, 'admin' AdminPage, 'leaderboard' LeaderboardPage, 'submit' SubmitPromptPage, '*' NotFoundPage ]} ]} ]} ]}
```

(`/submit` moves to the public side in Task 5, and `/watch/:token` arrives in Task 4.)

- [ ] **Step 1: Write the failing tests.**
  - `auth.test.ts`: set/get/clear round-trip; `isPublicRequest('/watch/abc/bids') === true`; `isPublicRequest('/game-sessions') === false`.
  - `client.test.ts`:
    - the header is attached only when a token is stored;
    - a 401 from `/game-sessions` clears the token and calls `window.location.assign` with `/login?next=%2Fadmin%3Fx%3D1` (stub `location`);
    - a 401 from `/watch/t` or `/auth/login` does neither.
  - `RequireAdmin.test.tsx`:
    - no token → renders the login route with `next`;
    - token + `/auth/me` 200 → renders the child;
    - token + 401 → login.
  - `LoginPage.test.tsx`:
    - success navigates to `next=/admin`;
    - `next=//evil.com` falls back to `/`;
    - 401 shows "Wrong password";
    - 429 shows the wait message.
  - `router.test.tsx` / `App.test.tsx`:
    - seed a token and mock `useAdminCheck` as success for the existing route tests;
    - add "without a token, `/` shows the login page".
  - `RootLayout.test.tsx`: "Log out clears the token and goes to /login". Wrap renders in `ThemeRoot`, or render the provider in the test helper.

- [ ] **Step 2: Run to see them fail.**
  Run: `cd frontend && npx vitest run src/auth.test.ts src/api/client.test.ts src/layouts src/pages/LoginPage.test.tsx src/router.test.tsx src/App.test.tsx > /tmp/vitest.log 2>&1; tail -40 /tmp/vitest.log`
  Expected: FAIL (missing modules).

- [ ] **Step 3: Implement per the Interfaces.** The login page uses the existing `PageHeader`, `Panel` and theme tokens; no new visual language.

- [ ] **Step 4: Run all frontend checks.**
  Run: `cd frontend && npm run lint && npm run typecheck && npm run test:coverage > /tmp/vitest.log 2>&1; tail -30 /tmp/vitest.log`
  Expected: all pass, coverage ≥90%.

- [ ] **Step 5: Commit `feat(frontend): admin login and route guard`, push and wait for green CI.**

---

### Task 4: Frontend player watch view

**Files:**
- Create:
  - `frontend/src/components/live/Arena.tsx` (moved out of `pages/GamePage.tsx`)
  - `frontend/src/layouts/PublicLayout.tsx` (+ test)
  - `frontend/src/pages/WatchPage.tsx`, `frontend/src/pages/WatchPage.test.tsx`
- Modify:
  - `frontend/src/pages/GamePage.tsx` (import `Arena`)
  - `frontend/src/components/live/AgentInspector.tsx` (+ test)
  - `frontend/src/api/hooks.ts` (+ test)
  - `frontend/src/types.ts`, `frontend/src/router.tsx` (+ test)
  - `frontend/src/layouts/Wordmark.tsx`

**Interfaces:**
- Consumes: `ThemeRoot` / `useThemePreference` and `isPublicRequest` from Task 3; `GET /api/watch/{token}` and `/bids` from Task 2.
- Produces:
  - `types.ts`: `RosterEntry.prompt_text?: string | null` (now optional) and `GameSession.share_token?: string | null`.
  - `hooks.ts`:
    - `useWatchSession(token: string)`: query key `['watch', token]`. It maps the response to `GameSession` with `start_blockers: []`. Polling as in `useGameSessions`: `LIVE_POLL_MS` while running, else `IDLE_POLL_MS`. Use `retry: false` on 404.
    - `useWatchBids(token: string, live: boolean)`: query key `['watch-bids', token]`, `refetchInterval: live ? 3000 : false`.
  - `Arena.tsx`: `export function Arena(props: ArenaProps & { showPrompts: boolean })`. `ArenaProps` is unchanged from today. `GamePage` passes `showPrompts`.
  - `AgentInspector` gets the prop `showPrompt: boolean`. When false, the "Its instructions" section is not rendered at all.
  - `Wordmark` gets the prop `to?: string | null`. `null` renders it as a non-link `Box`; the default stays `/`.
  - `PublicLayout`:
    - a slim top bar with `<Wordmark to={null} />` and `ThemeSwitch` (from `useThemePreference`);
    - `<main id="main">` with the same horizontal padding and `maxWidth: 1600` as `RootLayout`, and `<Outlet />`;
    - no drawer, no palette, no session queries.
  - `WatchPage` at `/watch/:token`, inside `PublicLayout`:
    - `PageHeader` with the title set to the session name, the eyebrow set to the status label, and a `LiveIndicator`;
    - `usePageTitle(tabTitle(session))`;
    - the paused alert reads "The auction is paused." with no admin wording;
    - `WinnerStage` when completed;
    - `<Arena showPrompts={false} …/>` driven by `?lot`/`?agent` search params, exactly as `GamePage` does.
  - `WatchPage` states:
    - loading → the `RoomSkeleton` (export it from `GamePage` or move it next to `Arena`);
    - 404 → heading "This link doesn't lead to a game" plus "Ask the organiser for a new link.", with no admin link;
    - pending → heading "The game hasn't started yet" plus "This page updates on its own once it starts." It keeps polling;
    - query error other than 404 with no data → the "Can't load the auction" card with retry;
    - error with stale data → the "Lost contact with the server" banner.
  - The router adds `{ element: <PublicLayout/>, children: [{ path: 'watch/:token', element: <WatchPage/> }] }` under `ThemeRoot`, outside `RequireAdmin`.

- [ ] **Step 1: Write the failing tests.**
  - `WatchPage.test.tsx` mocks `useWatchSession` / `useWatchBids` with `liveFixtures.ts`:
    - a running game renders the lot heading and the agent seats;
    - opening "Why?" on a call shows the reason and raw reply, and `queryByText('Its instructions')` is null;
    - 404 shows "This link doesn't lead to a game" and no link to `/admin`;
    - pending, then a rerender with running, shows the live room (Review Focus 3);
    - no `/admin` link anywhere on the page.
  - `AgentInspector.test.tsx`: `showPrompt={false}` hides the instructions; `true` keeps today's behaviour.
  - `hooks.test.tsx`: `useWatchSession` calls `/watch/abc` and returns `start_blockers: []`.
  - `router.test.tsx`: `/watch/abc` without a token renders `WatchPage` and not the login page.

- [ ] **Step 2: Run to see them fail.** Same vitest invocation as Task 3, Step 2, with these files.

- [ ] **Step 3: Implement.** Move `Arena` (and its local helpers and constants: `OWNS_ARROWS`, `OWNS_SPACE`, `ROUND_MS`, `LOT_HOLD_MS`) verbatim, then thread `showPrompts` down to `AgentInspector`. Existing `GamePage` tests must pass unchanged.

- [ ] **Step 4: Run all frontend checks.** Same command as Task 3, Step 4.

- [ ] **Step 5: Commit `feat(frontend): player watch view at /watch/:token`, push and wait for green CI.**

---

### Task 5: Player links in admin, public submit page, SPA fallback

**Files:**
- Create: `frontend/nginx.conf`
- Modify:
  - `frontend/Dockerfile`
  - `frontend/src/components/live/CopyViewLink.tsx` (+ test)
  - `frontend/src/pages/GamePage.tsx`
  - `frontend/src/components/SessionsPanel.tsx` (+ test)
  - `frontend/src/pages/SubmitPromptPage.tsx` (+ test)
  - `frontend/src/router.tsx` (+ test)
  - `frontend/src/layouts/RootLayout.tsx`
  - `AGENTS.md`

**Interfaces:**
- Consumes: `GameSession.share_token` (Tasks 2 and 4) and `PublicLayout` (Task 4).
- Produces:
  - `export function playerLink(shareToken: string, params?: { lot?: string | null; agent?: string | null }): string` in `CopyViewLink.tsx`. It returns `${window.location.origin}/watch/${encodeURIComponent(shareToken)}`, followed by `?lot=…&agent=…` only for the params that are set.
  - `CopyViewLink({ shareToken }: { shareToken: string })`: copies `playerLink(shareToken, { lot, agent })` from the current `?lot`/`?agent`. Label "Copy player link"; the copied and failed states are unchanged. `GamePage` renders it only when `session.share_token` is set.
  - `SessionsPanel`: each session row gets an icon button labelled `Copy player link for ${session.name}`, which copies `playerLink(token)` and confirms through the existing notifier.
  - `SubmitPromptPage`:
    - remove `PromptStatusChecker` and `Submission`, and the `usePrompts` import;
    - keep the steps, the tips and the form embed;
    - the route moves to `{ element: <PublicLayout/>, children: [{ path: 'submit', … }] }`;
    - `NAV_ITEMS` "Submit prompt" stays and links to it. It opens outside the admin chrome, which is fine.
  - `nginx.conf`: `server { listen 80; root /usr/share/nginx/html; location / { try_files $uri $uri/ /index.html; } }`. The Dockerfile copies it to `/etc/nginx/conf.d/default.conf`.

- [ ] **Step 1: Write the failing tests.**
  - `CopyViewLink.test.tsx`: `playerLink('tok', { lot: '3', agent: 'p1' })` ends with `/watch/tok?lot=3&agent=p1`, and with no params it ends with `/watch/tok` (Review Focus 5). Clicking writes exactly that to the clipboard mock.
  - `SessionsPanel.test.tsx`: the copy button for "Spring cup" writes `…/watch/<its token>`.
  - `SubmitPromptPage.test.tsx`:
    - no "Check your submission" heading;
    - `usePrompts` is never called;
    - the steps and form embed still render.
  - `router.test.tsx`: `/submit` without a token renders the submit page and not the login page.

- [ ] **Step 2: Run to see them fail.** Same vitest invocation as Task 3, Step 2.

- [ ] **Step 3: Implement per the Interfaces.**

- [ ] **Step 4: Run all frontend checks and build the Docker image.**
  Run: `cd frontend && npm run lint && npm run typecheck && npm run test:coverage > /tmp/vitest.log 2>&1; tail -30 /tmp/vitest.log; cd .. && docker build -t pa-frontend ./frontend`
  Expected: all pass; the image builds.

- [ ] **Step 5: Docs.** `AGENTS.md`:
  - add a short "Admin vs player" section: `/login`, `/watch/<share_token>`, `/submit` are public, everything else needs `ADMIN_PASSWORD`;
  - list the new frontend key files.

- [ ] **Step 6: Commit `feat: copy player links from admin, public submit page, SPA fallback`, push and wait for green CI.**

---

## Self-review notes

- Every spec goal maps to a task:
  - share token → T2;
  - public API without prompts → T2;
  - watch view → T4;
  - admin password and every endpoint protected → T1;
  - copy link → T5;
  - login throttle → T1;
  - `/submit` cleanup → T5;
  - nginx and compose → T1/T5.
- The functional gap: between Task 1 and Task 3, the running app's frontend gets 401s, because there is no login UI yet. CI stays green because frontend tests mock the API. Tasks 1–3 should land back to back.
