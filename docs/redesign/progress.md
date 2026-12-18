# UI redesign progress

Central tracker for the redesign. Updated in each stage's pull request. Status words are literal: **done** means implemented and verified as stated; **partial**, **blocked** and **not started** are used where they apply.

Last updated: 18 December 2026 (stage 1).

## Stages

| # | Stage | Status | PR |
| --- | --- | --- | --- |
| A | Development environment with synthetic data | done | #52 |
| 0 | Inventory and plan | done | artifact "Vardren UI redesign plan" |
| W | White-label removal and single brand configuration | done (separate thread) | #50 |
| L | Mobile lock screen investigation and removal | done (separate thread) | #48 |
| 1 | Design system foundation | **done** except items under "Known limitations" | this PR |
| 2 | App Router architecture and company shell | not started | |
| 3 | Authentication and launchpad | not started | |
| 4 | Workforce | not started | |
| 5 | HR and recruitment | not started | |
| 6 | Compliance, clients, reporting | not started | |
| 7 | Security operations, intelligence, patrols | not started | |
| 8 | Officer PWA | not started | |
| 9 | Command centre | not started | |
| 10 | Communications and Theo | not started | |
| 11 | Client and candidate portals | not started | |
| 12 | Platform administration | not started | |
| 13 | Account settings | not started | |
| 14 | Hardening and visual regression sweep | not started | |

## Stage 1: what changed

- **Tokens** (`src/styles/tokens.css`): added a designed dark appearance and an always-dark control-room appearance (`data-theme="control"`), a brand gradient taken from the approved icon, control-height, row-height, layout-width and z-index scale tokens, and wide-screen breakpoints (`3xl`, `4xl`). Light values are unchanged.
- **Theme provider** (`src/lib/theme.ts`, `src/components/providers/theme-provider.tsx`): light, dark and system, stored per device, applied before first paint. `ForceTheme` fixes the appearance for the control room (and the public website, which is always light). Account-level sync is stage 13.
- **New components** (`src/components/ui`): popover, radio group, progress, kbd, breadcrumbs, pagination, banner, stepper, segmented control, split view (master and detail), calendar, date picker (dd/mm/yyyy, ISO values), combobox, command palette.
- **Component catalogue**: Storybook 11 (`npm run storybook`, `npm run build-storybook`) with an appearance switcher and the accessibility add-on.
- **Visual and accessibility tests**: `npm run test:visual` builds nothing itself; run `npm run build-storybook` first. It opens every story in light, dark and control, fails on serious or critical axe violations (WCAG 2.2 AA tags) and compares screenshots with the committed baselines.
- **Token tests** (`tests/design-tokens.test.mjs`, in `test:workflows`): contrast of 19 key foreground and background pairs in all three appearances, token coverage, gradient and brand parity, theme resolution and boot-script safety.

## Routes completed

None yet. Stage 2 starts the route migration.

## Components migrated

New components only. Existing components still use their earlier shapes (pill buttons, large radii); they are retuned with the shell in stage 2 so the change is seen in context.

## White-label functionality removed

Done in #50 (separate thread). This branch is stacked on it and adds nothing white-label related. `tests/design-tokens.test.mjs` asserts the dark appearance leaves the brand identity colours untouched.

## Database migrations

None in stages A and 1. No migration has been applied anywhere.

## Security findings

- Lock screen "any four digits unlock": handled in #48 by its own thread.
- Dev environment: scripts refuse non-local databases; synthetic accounts use real sign-up and TOTP enrolment, so authentication and tenant isolation are exercised, not bypassed.

## Screenshots

Before and after captures are kept in the project files under `ui-redesign/screenshots/` (`before/` is main at 2b6c8c3 in light; `stage1-dark/` is the existing screens in the new dark appearance). Component baselines are in `tests/visual/__screenshots__`.

## Tests executed in stage 1

| Check | Result |
| --- | --- |
| `tsc --noEmit` | pass |
| ESLint on changed folders | pass (1 existing warning, `<img>` in evidence preview) |
| `npm run test:workflows` | 247 of 247 pass (includes 10 new design-token tests) |
| `next build` (production) | pass |
| Storybook build | pass |
| `playwright test` (axe and screenshots, 8 stories x 3 appearances) | pass; baselines generated in this stage, so this run proves accessibility, not regression |
| Database-backed suites (`test:isolation`, `test:sql`) | not run in this stage |

## Known limitations and outstanding

- Existing screens that hard-code colours (roster and calendar shift chips use raw Tailwind palette and white backgrounds, some `text-[#19191d]`) do not follow dark mode yet; they are fixed as each workspace is migrated. In the dark screenshots this is visible on the schedule.
- No ESLint rule yet blocks new raw colours; planned with the stage 2 shell so existing violations can be fixed first.
- Screenshot baselines are Linux Chromium; other platforms may differ by anti-aliasing.
- Storage uploads and realtime chat signals are not available in the local environment.
- Theo's avatar PNG has not been received (see project thread); a neutral placeholder is used until it arrives.

## Architectural decisions

1. Appearance is a device preference now and an account preference in stage 13; `control` is never a preference.
2. Dates in components are ISO strings, displayed dd/mm/yyyy, to avoid time-zone drift.
3. The component catalogue is Storybook, tested through the built static site so the same tokens and CSS as the product are used.
