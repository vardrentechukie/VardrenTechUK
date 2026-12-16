# Vardren messaging rebuild: design

Status: proposal, nothing built yet. Audience: staff and clients (external guests) of each security company on Vardren.

## 1. Why rebuild

What exists today, from reading the code and the live database:

- Messages and channels are rows in the generic `operational_records` table (`record_type` = `messages` / `channels`). Edits, reactions, pins, withdrawals and acknowledgements are more rows or fields inside JSON, so every read has to rebuild the thread (`domain/message-thread.ts`).
- There is no live delivery. The app re-fetches on a 20 second timer (`prototype/store.tsx`). `communications.snapshot` loads every channel and up to 1,000 recent messages per refresh.
- Ordering is by `created_at`, with no per-channel sequence. Read position is a timestamp (`communication_reads`).
- Clients are anonymous bearer-token links (`clientLinks`, `api/client-feed`). A link can be forwarded, there is no named person to audit, and a client has no inbox.
- The old escalation job (`server/escalation-job.ts`) is built on acknowledgement state held in message JSON. Acknowledgements are being dropped from messaging (Kyle, 2026-12-13), so this job is retired at cut-over.
- Production is small: 5 channels, 18 messages. Migration risk is low and now is the cheapest time to change the model.

Kept as is: account-id sender identity, per-site and restricted-channel rules (`domain/channel-access.ts`), attachments in the `vardren-evidence` bucket, Web Push (VAPID), escalation levels, step-up PIN, audit log.

## 2. Principles

1. The database is the record. Live delivery is only a signal that something changed.
2. Every read goes through the permission-checked server API. Realtime never carries message text.
3. Staff and clients are both first-class members of a channel, with different visibility.
4. Nothing is hard-deleted. Edits and withdrawals keep the original for administrators and for disclosure.
5. Works offline and on poor signal: queue locally, send with an idempotency key, fill gaps by sequence number.

## 3. Data model

All tables are organisation-scoped, have RLS enabled, no access for `anon` / `authenticated`, and are used only through the service role (same pattern as `communication_reads`).

| Table | Purpose |
| --- | --- |
| `chat_channels` | id, organization_id, kind (`direct`, `group`, `site`, `regional`, `announcement`, `incident`, `client`), name, site_id, incident_ref, restricted, created_by, archived_at, legal_hold, legacy_ref |
| `chat_members` | channel_id, member kind (`staff` or `client`), user_id or client id, role (`member`, `admin`, `read_only`), notify setting, joined_at, left_at |
| `chat_messages` | id, channel_id, `seq` (per channel, gapless), sender kind and id, body, kind (`message`, `broadcast`, `system`, `status`), priority, reply_to, mentions, file, `visibility` (`internal` or `shared`), `client_msg_id` (unique per sender), created_at, edited_at, withdrawn_at, integrity hash |
| `chat_message_revisions` | append-only history of edits and withdrawals |
| `chat_reactions`, `chat_pins` | one row per action, soft-removed |
| `chat_reads` | channel_id, member, `read_seq` (replaces the timestamp read position) |
| `chat_clients` | one row per client organisation: display name, sites they may see, link token hash, expiry, revoked |

`seq` is assigned inside one database function (`chat_post`) that locks the channel row, so two simultaneous sends cannot share a number. It also makes a retry with the same `client_msg_id` return the original message.

## 4. Staff and clients

- Staff see everything in channels they belong to, subject to the existing site and restricted-channel rules.
- Clients are members only of `client` channels (or shared threads on a site channel). They see only messages marked `shared`, plus their own. Internal messages, staff reactions, read lists and internal notes are filtered on the server, never on the device.
- Clients always see staff as "Security team". Staff see client messages as the client (the organisation or site, for example "Centre management"), never an individual's name. Decided by Kyle, 2026-12-13.
- Client access is per client, not per person: each client organisation gets its own access (the existing revocable, expiring link model, moved onto `chat_members`), with its own channel and an audit entry for every use. No personal accounts for client staff.
- Client requests are ordinary shared messages from the client. There is no acknowledgement or response-time timer in the new messaging.

## 5. Live delivery

1. A send calls `chat_post`, then the server broadcasts a content-free event ("channel X, seq N") to Supabase Realtime over the server-side REST broadcast endpoint.
2. Topics are per member, named with an HMAC of the member id and an app secret, so they cannot be guessed. Staff and clients use the same mechanism (a client's topic is derived from its client id). The browser subscribes with the project's publishable key.
3. On an event, or on reconnect, or when the tab becomes visible, the client calls `messages.since(channel, after_seq)` and gets only what that person may see.
4. The 20 second poll stays as a fallback if the socket is down.
5. Check before building: the project must allow public Realtime channels (private channels need Supabase-issued sign-in tokens, which Vardren's own sign-in does not produce). The payload contains no message text and the topic is unguessable.
6. Plan limits: the Pro plan allows 500 concurrent connections (10,000 without a spend cap), far above current need.

## 6. Reliability and operations

- Offline: sends go to an on-device outbox with a `client_msg_id`. Retrying cannot duplicate.
- Push: kept for urgent messages, broadcasts and mentions, with per-channel notify settings. No acknowledgement or escalation.
- Retention: per organisation setting. Legal hold on a channel or incident stops expiry. Anything linked to an incident is never auto-removed.
- Disclosure: export a channel or date range to PDF/CSV, with integrity hashes and a verification page.
- Moderation: withdrawal hides the text but keeps the original for administrators, with an audit entry.

## 7. Phases

1. Data model and migration: new tables and `chat_post`; copy the 5 channels and 18 messages with `legacy_ref`; old collections read-only afterwards. Tests for sequence, idempotency, access rules, client filtering.
2. Server API and live signal: load since a sequence number, send, read, react, edit, withdraw, pin, share, live signal, push hooks.
3. New staff UI (desktop and mobile) in the Operational Minimalism design: channel list, thread, composer, mentions, offline outbox.
4. Clients: per-client access moved onto the new tables, client page, shared-thread controls for supervisors.
5. Broadcast moved onto the new tables; retire the old messaging code and the escalation job.
6. Retention, export, voice notes (live push-to-talk only if wanted later).

Each phase ships behind a flag per organisation and is verified on a preview deployment before merge. The UI has not yet been viewed in a browser at any point in this project, so real-device testing is part of phase 3.

## 8. Decisions

Decided (Kyle, 2026-12-13):
1. Clients see staff as "Security team". Staff see clients as the client only, no personal names. Client access is per client, not per person.
2. Retention is configurable per organisation. Incident-linked chat is never auto-removed.
3. All voice (voice notes and push-to-talk) comes later, after the text system ships.
4. The live signal uses public Supabase Realtime channels, carrying no message text.

Still open: default retention period (needs advice), and whether a client link can be shared by several people at the client (assumed yes, since access is per client).

## Build status (branch `messaging-phase3`, stacked on `messaging-phase2`)

- Phase 3 (staff): `src/prototype/chat/` is the new screen; `chat.*` actions cover people, direct, group, incident, files, send (including emergency alerts and broadcasts).
- Phase 4 (clients): `/api/client-chat` and `/client` give each client organisation one revocable, expiring link. Clients only see shared messages, staff appear as "Security team".
- Phase 5 (cut-over): portal, mobile and control room use `Messaging`, which uses the new chat for the live workspace and keeps the old screen for offline demo data. The old client feed and escalation check are retired. `supabase/migrations/20261213060000_retire_escalation_job.sql.pending` is applied at cut-over.
- Phase 6: per-organisation retention (default: keep everything), holds, integrity check, export. Nightly job `vardren-chat-retention`.
- Voice is deliberately not built.

## Legacy retirement (16 December 2026)
Kyle approved retiring the old messaging system after the live database showed 1 legacy channel and 0 legacy messages.
Removed: `src/prototype/communications/`, the `communications.*` and `clientLinks.*` actions, `/api/communications/attachment`,
the in-tab chat alerts and escalation view (built on acknowledgements, which were dropped), and the client portal
"Response times" tab (only shown in offline demo mode, and also built on acknowledgements). The server now ignores and
refuses `channels`, `messages` and `clientLinks` in `operational_records`. The admin Communications screen manages
shared chat channels (site, regional, announcement) in `chat_channels`, including archive and restore. Legacy rows are
kept and marked `retiredAt` (migration 20261216030000; live SQL `sql/retire-legacy-messaging.sql`). Still to tidy later:
the unused `communication_reads` table and `mark_communication_read` function (dropping them is a separate, reversible step).
