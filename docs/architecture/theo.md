# Theo backend

Theo is Vardren's AI colleague, powered by Google Gemini through the official `@google/genai` SDK. This document records how the backend is built and the rules that are enforced in code, not only in the prompt.

## Switching it on

Theo is **off** by default. `THEO_DATA_MODE` (see `.env.example`) selects:

- `off`: unavailable. The bubble says so; the rest of Vardren is unaffected.
- `synthetic`: development with made-up data. Either Google route works.
- `live`: real customer data. Only Vertex AI in a named region (for example `europe-west2`, London) is accepted; `global`, `eu` and `us` endpoints and the Gemini Developer API are refused, `THEO_TERMS_CONFIRMED=true` must be set, and companies must be listed one by one in `THEO_ENABLED_ORGS`. Do not set `live` until the open items in `memos/gemini-data-terms-for-theo.md` are closed (model availability in the region, caching and logging settings, zero data retention, DPA and DPIA).

`src/domain/theo/config.ts` resolves and validates this, and has tests.

## Layout

- `src/domain/theo/`: pure rules: configuration, the system prompt, sanitising and wrapping of data sent to the model.
- `src/server/theo/provider.ts`: the Gemini client (Vertex or developer API). No search, maps, file or cache features.
- `src/server/theo/tools.ts`: the tool registry. Tools call existing Vardren actions with the signed-in person's own context, so permissions, company scoping and site rules are the same as in the app. Theo has no database access, SQL or code execution.
- `src/server/theo/engine.ts`: one streamed conversational turn, limits, persistence.
- `src/server/theo/actions.ts`: approval of proposals.
- `src/app/api/theo/chat` (streaming) and `src/app/api/theo/rpc` (history and decisions).
- Migration `supabase/migrations/20261218050000_theo_core.sql` (not applied by code) and its down script.

## Rules enforced in code

1. Only people holding `ai.theo` (administrators, schedulers, payroll officers, derived on the server) can reach any Theo endpoint.
2. The model is only told about tools the person may use, each call re-checks the capability, arguments are validated with strict schemas (the model cannot name a company), and Vardren's own action checks permissions again.
3. Tool results are cleaned, size-limited, reduced to what the question needs (first name and initial, no contact details, notes or leave type) and wrapped as untrusted data.
4. Consequential actions are **proposals**. Nothing changes until the same person approves on a card. Approval re-checks sign-in, Theo being on, the capability, ownership, expiry and an argument hash, claims the proposal exactly once, and runs the normal Vardren action without any override. If anything moved on, it fails and says why.
5. Conversations are private to their owner. Messages store only what was typed and answered, not tool results. Tool calls store a hash of the arguments, not data.
6. Limits per person per hour and day, per company per day, and an optional cost cap, are checked before the model is called. Cost uses integer arithmetic.
7. Proposals, approvals and failures are written to the audit log.

## Known limits

- No knowledge retrieval, document indexing, voice, memory or scheduled automations yet.
- A proposal left in `executing` after a crash is never re-run automatically.
- Usage totals are summed in the application over a bounded window and fail closed if the window is too large; move to a database function if volumes require it.
- No retention job for Theo history yet; a retention period needs to be agreed.
