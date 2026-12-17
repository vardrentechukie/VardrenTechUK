# Navigation audit (17 December 2026)

Sections that duplicated another page were folded into it. A folded section keeps its entry in `src/config/suite/apps.ts` with `hidden` (out of the side rail and search) and, where its content moved, `redirect`. `resolveNav` follows a redirect only when the person can open the target; otherwise the original section still opens, so nobody lands on a page they cannot use.

- Filtered lists (Missed checkpoints, Talent pool, Attendance exceptions) are hidden but not redirected, so figures that link to them still open the filtered list. The parent page has the same status filter.
- Applications that share one side rail (Control room, People, Clients and sites) list one Overview, combining the figures of every member the person can open.
- Settings › Applications is now a tab in Settings. It and "Organisation and modules" write different keys of the same `disabledApps` list.

Not done: Operations › Overview is still the old page (it needs open-incident and occurrence counts added to the server dashboard first). Lost and found property, Investigation cases, the Records and Control tab strips and the legacy logo tab in Settings are unchanged and wait for decisions.
