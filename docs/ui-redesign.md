# Navigation, Today and Theo bubble (December 2026)

## What changed

- **Today replaces Home.** `src/prototype/suite/today-page.tsx` shows what needs this person's decision (`suite.tasks`), what is coming up and who is off (`home.overview`), and a short row of figures from the Workforce and Compliance overviews (`suite.dashboard`). Everything is read through the existing server actions, so permissions and tenant isolation are unchanged. The old three-week absence calendar is kept behind a disclosure on the page. The decorative orb, the fake-assistant greeting and the grid of application cards that repeated the sidebar are removed.
- **Side rail instead of tabs and "More".** Each application's sections are grouped under short headings in a left rail (`navGroups` in `src/config/suite/apps.ts`). Sections a person cannot open still drop out, and any section missing from a layout appears under "More", so nothing is hidden. Application ids and URLs are unchanged.
- **Flatter panels.** Panel and card corner radii are smaller (`soft-panel` 28px to 16px, `soft-card` to 16px).
- **Theo bubble.** A floating button at the bottom right opens a panel (Ctrl or Cmd + J, Esc to close).

## Theo access

Theo is for administrators, schedulers and payroll officers. This is the `ai.theo` capability:

- Granted by role in `src/config/roles.ts` (`theoRoleIds`: `org-admin`, `scheduler`, `payroll-officer`).
- Derived again on the server in `src/server/context.ts`: any saved role setting or personal grant of `ai.theo` is discarded, then it is added for coarse administrators and for those three roles. It cannot be widened or removed from settings.
- The bubble is drawn only when `suite.apps` reports `user.theo`, but that is cosmetic. `theo.status` calls `requireCapability(ctx, "ai.theo")` and returns 403 for everyone else. The same check must guard every future Theo endpoint.
- Holding `ai.theo` grants nothing else. Theo's tools must run with the signed-in person's own capabilities (for example, an administrator does not hold `hr.cases`, `hr.health` or `hr.sensitive`).

## What is not built

There is no Theo backend yet. The panel asks `theo.status`, which reports that Theo is not switched on, and shows that honestly with the input disabled. The Gemini integration, tool registry, approvals, audit logging and usage limits are separate work. Before live customer data goes to Gemini, settle the processing route (see the Gemini data-terms memo: Vertex AI on a UK or EU regional endpoint).

## Not changed

Merging applications (for example Command with Patrols) and removing duplicate pages (timesheets in three places, site documents in two) are not part of this change. They alter URLs and entitlements and need a separate decision.
