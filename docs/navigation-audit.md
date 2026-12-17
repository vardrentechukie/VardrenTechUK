# Navigation audit (17 December 2026)

Sections that duplicated another page were folded into it. A folded section keeps its entry in `src/config/suite/apps.ts` with `hidden` (out of the side rail and search) and, where its content moved, `redirect`. `resolveNav` follows a redirect only when the person can open the target; otherwise the original section still opens, so nobody lands on a page they cannot use.

- Filtered lists (Missed checkpoints, Talent pool, Attendance exceptions) are hidden but not redirected, so figures that link to them still open the filtered list. The parent page has the same status filter.
- Applications that share one side rail (Control room, People, Clients and sites) list one Overview, combining the figures of every member the person can open.
- Settings › Applications is now a tab in Settings. It and "Organisation and modules" write different keys of the same `disabledApps` list.

Not done: Operations › Overview is still the old page (it needs open-incident and occurrence counts added to the server dashboard first). Lost and found property, Investigation cases, the Records and Control tab strips and the legacy logo tab in Settings are unchanged and wait for decisions.

## Modules (17 December 2026)

Twelve modules are what a company switches on and buys: My work, Communications, Control room (Command and Patrols), Incidents and records (Operations and Evidence), Intelligence, Workforce, Payroll, People (HR, Recruitment and Compliance), Clients and sites (Clients and Client portal), Library and assets (Documents and Assets), Reports, Settings. Payroll is deliberately separate from Workforce. The list is `modules` in `src/config/suite/apps.ts`; a module's id is its lead application's id.

- Plans: `planIncludes` grants a whole module when the stored list names any of its applications, so existing `tenant_entitlements.apps` rows still apply. A company whose list named only part of a merged module (for example only Recruitment) now gets all of People. There is no database migration.
- Switches: Settings › Modules switches every application in the module together. Per-application flags saved earlier still hide just that application.
- Setup (onboarding) chooses modules. A profile saved with application ids is read as the modules they belong to.
- Website: the ten purchasable modules are the same modules (My work and Settings come with every plan). Old module page addresses redirect, and old `?module=` links to the contact form map to the new slug.
- Permissions are unchanged: every section still checks who may open it.
