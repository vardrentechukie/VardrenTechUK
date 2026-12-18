# Mobile lock screen PIN investigation (18 December 2026)

Scope: the officer mobile `LockScreen` in `src/prototype/mobile/shell.tsx`, which displayed "Prototype: any four digits unlock."
Method: code reading of `main` at 6ea5fb9 plus unit tests and a Postgres concurrency check. The production deployment was not inspected and no live site was tested.

## Findings

| Question | Answer |
| --- | --- |
| Reachable in production? | **No, by code path.** `s.locked` was only ever set to `true` from the "Lock session" row in `mobile/home.tsx`, inside `if (dataSource === "mock")`. `dataSource` in `src/services/index.ts` is the constant `"api"`, so that branch cannot run. The overlay existed in the shipped bundle as dead code (the constant is typed as a union, so the compiler did not remove it). Not verified against the deployed bundle. |
| Connected to real authentication? | No. It compared nothing: four digits cleared a React `useState` flag. It never called the server. |
| Exposed protected information? | No. It rendered only the officer's name and collar number from the already-loaded session, over a screen that was already authenticated. |
| Could it bypass an authenticated session? | No. It could only dismiss its own overlay. It never created or restored a session, and the server does not know about it. It could not have helped an unauthenticated visitor. Had it ever been shown it would have given false assurance, because the server would not have treated the device as locked. |
| Affects offline access? | No. It was not involved in the offline queue. |
| Sensitive data cached locally? | The mock lock itself stored nothing. The wider check found the items below. |

## The real lock

Secure Access (`src/server/secure-access.ts`, `src/components/secure-access/secure-access.tsx`) is the lock that is live. It is correct in design: six-digit PIN, salted scrypt, stored server-side, never replaces password and authenticator sign-in, and every data request on a locked session is refused with HTTP 423 (`context.ts`, `platform.ts`). It locks on idle (5 min), when the app has been in the background for 30 s, and on request. Five wrong PINs end the session.

### Defect found and fixed: PIN attempt limit could be raced

`verifyPin` read the failure count in one query, compared the PIN, then wrote `failed = old + 1` from the stale value. Parallel unlock requests on one locked session would all read the same count, so the limit of five and the 30 second cooldown could be bypassed, leaving a six-digit PIN (one million values) open to guessing by someone holding a stolen locked session. This is from code reading; no live exploit was run.

Fix: the attempt is now reserved with one atomic `UPDATE ... SET failed = failed + 1 ... RETURNING failed` before the PIN is compared. Each concurrent request gets its own number, any attempt beyond five is refused without being checked and ends the session. A Postgres 16 check with 40 parallel reservations returned each of 1 to 40 exactly once.

## Local storage observed (not changed unless stated)

- Encrypted outbox (`offline-outbox.ts`): AES-GCM with a non-extractable key held in the same IndexedDB. Protects against copying the data out as bytes, not against code running in the browser profile. It is not tied to the PIN, and it is deliberately kept after sign-out so unsynced records are not lost.
- Plain text in `localStorage`: the unsent incident draft (`vardren.incident-draft`), chat drafts (`vardren.chat.draft.*`) and the chat send queue (`vardren.chat.outbox.*`). **Changed:** the incident draft and chat drafts are now removed on explicit sign-out. The chat send queue is left, because removing it would silently discard unsent messages.
- Service worker: does not cache `/api/` or signed-in navigations (it only falls back to `/offline.html`). Static assets only. No finding.
- The local lock does not hide or encrypt any of the above while the app is locked; it is a screen lock backed by a server-side session lock. Someone with the unlocked device profile can read plain-text drafts.

## Remediation in this change

1. Removed `LockScreen`, the `locked`/`setLocked` store state and the mock lock branch. The "Lock session" row now only dispatches the server-backed lock.
2. Atomic PIN attempt accounting (above).
3. Plain-text drafts cleared on sign-out (`src/lib/local-data.ts`).
4. Tests: `tests/lock-screen.test.mjs` (added to `test:workflows`).

## Outstanding

- Move the incident draft and the chat send queue into the encrypted outbox, and clear or lock them on session expiry and organisation switching.
- Officers without a PIN are never screen-locked (only the normal session idle limit applies). Decide whether a PIN should be mandatory for the officer app.
- Bind the outbox key to a secret released only after unlock if the threat model includes a person with the unlocked browser profile.
- No test runs the unlock endpoint against a database. The attempt limit is covered by a source-shape test and the manual Postgres check above; a database integration test would be better.
- Dead `dataSource === "mock"` branches remain elsewhere (documented in `docs/architecture/02-feature-matrix.md`).
