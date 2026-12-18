# Theo go-live checklist

Companion to [theo.md](theo.md). Nothing here contains a secret: set every value in the hosting provider's variable settings, never in the repository.

## What has been verified (development, synthetic data only)

- `tests/isolation/theo.test.mjs` (40 tests: prompt injection, unauthorised and invented tools, approval bypass, tenant isolation, limits) passes with a scripted model. Type check and lint of the Theo code pass.
- Migration `20261218050000_theo_core.sql` applies cleanly after all earlier migrations on a disposable local Postgres 16, its down script reverses it, and it re-applies. All five `theo_*` tables have row level security on; `anon` and `authenticated` are refused.
- Not yet verified: a live call to Google. That needs provider credentials, which are deliberately not in the repository or the development environment.

## Access and interface (as decided)

- Only people holding `ai.theo` can see or use Theo: organisation administrators, plus the scheduler and payroll officer roles (`theoRoleIds` in `src/config/roles.ts`). Derived on the server; a saved role or per-person grant cannot widen it. Remove roles from `theoRoleIds` to narrow it to administrators only.
- Theo is a floating bubble at bottom right (`Ctrl/Cmd+J` toggles, `Esc` closes), drawn only when the server session says `user.theo`. With Theo off, the bubble reports it is unavailable and the rest of Vardren is unaffected.

## Environment variables (all in `.env.example`)

| Variable | Purpose |
| --- | --- |
| `THEO_DATA_MODE` | `off` (default), `synthetic`, `live` |
| `THEO_PROVIDER` | `vertex` (required for live) or `gemini-developer` (synthetic only) |
| `THEO_MODEL` | Gemini model id, confirmed available in the chosen region |
| `THEO_VERTEX_PROJECT`, `THEO_VERTEX_LOCATION` | Google Cloud project and a named region, e.g. `europe-west2`; never `global` |
| `THEO_VERTEX_CREDENTIALS_JSON` | Optional service account JSON (server only) |
| `GEMINI_API_KEY` | Developer API key, synthetic mode only |
| `THEO_ENABLED_ORGS` | Comma-separated organisation ids (`*` allowed in synthetic only) |
| `THEO_TERMS_CONFIRMED` | Must stay unset/false until Kyle confirms Google's terms |
| `THEO_MESSAGES_PER_USER_PER_HOUR`, `THEO_TOKENS_PER_USER_PER_DAY`, `THEO_TOKENS_PER_ORG_PER_DAY` | Usage limits |
| `THEO_COST_MICROS_PER_ORG_PER_DAY`, `THEO_INPUT_MICROS_PER_MILLION`, `THEO_OUTPUT_MICROS_PER_MILLION` | Optional cost cap and prices |
| `THEO_ACTION_TTL_MINUTES` | How long a proposal can be approved |
| `THEO_MAX_INPUT_CHARS`, `THEO_MAX_TOOL_ROUNDS`, `THEO_MAX_OUTPUT_TOKENS` | Per-turn size limits |

## Steps

1. **Database.** Back up, then apply `supabase/migrations/20261218050000_theo_core.sql` to each environment through the normal migration process (staging first). The earlier unapplied migrations listed in the project notes must be applied first, in order. Rollback: `supabase/migrations-down/20261218050000_theo_core.down.sql` (drops Theo history only).
2. **Staging, synthetic first.** Set `THEO_DATA_MODE=synthetic`, `THEO_PROVIDER=gemini-developer` (or vertex), `THEO_MODEL`, the provider variable(s) and `THEO_ENABLED_ORGS` to a test organisation id only. Never use customer data here. Redeploy.
3. **Smoke test as an administrator:** the bubble appears; ask a question; ask for a change and confirm a proposal card appears and nothing changes until approved; approve and confirm the action ran; sign in as an ordinary officer and confirm there is no bubble and `/api/theo/*` returns 403; set `THEO_DATA_MODE=off` and confirm Theo reports unavailable while the app works.
4. **Live data** is a separate decision. Before it: close the open items in `memos/gemini-data-terms-for-theo.md` (model availability in `europe-west2`, caching and logging settings, zero data retention, DPA, DPIA, transfer mechanism). Then set `THEO_PROVIDER=vertex`, the project and region, list companies one by one in `THEO_ENABLED_ORGS`, and only then `THEO_TERMS_CONFIRMED=true` and `THEO_DATA_MODE=live`. `THEO_TERMS_CONFIRMED` stays unset until Kyle confirms.
5. **Credentials.** Keep the Google credential in the host's secret settings only. If any key has been pasted into a chat or document, treat it as exposed and rotate it.

## Still missing in the product

Retrieval and document indexing, voice, memory, scheduled automations, and a retention job for Theo history (period to be agreed).
