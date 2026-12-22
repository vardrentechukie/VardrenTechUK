# Vardren engineering workflow

## Branches

- `main`: production-ready, reviewed and tested releases only.
- `staging`: integrated release candidate for acceptance testing; no customer data.
- `develop`: integration branch for the next release.
- `feature/<area>-<description>`, `fix/<area>-<description>`,
  `security/<description>`, `chore/<description>`, `docs/<description>`:
  short-lived branches off `develop`. Use a pull request to merge to `develop`.
- `hotfix/<description>`: urgent patch off `main`. Test in an isolated
  environment, merge through a PR into `main`, then reconcile into
  `staging` and `develop`.

Do not create permanent branches per module or per domain. The landing site,
company portal and officer PWA share one repository and shared security and
business rules. Keep prior branches as migration history; review before pruning.
The unfinished officer PWA redesign needs its own review before promotion.

## Release procedure

1. Open a PR from a short-lived branch to `develop`; squash small changes
   into a meaningful commit once CI and review are complete.
2. Open a promotion PR from `develop` to `staging`; merge the branch history
   (do not squash promotion PRs). Freeze the release candidate while testing.
3. Test desktop, officer PWA, company boundaries, permissions, booking and
   payroll, incident reporting, evidence, offline behaviour and migrations
   with invented data. Record acceptance and rollback steps.
4. Open a promotion PR from `staging` to `main`; merge the branch history.
   Tag the approved release (`vMAJOR.MINOR.PATCH`) and write release notes.
5. Deploy using an explicitly configured production environment. Verify
   health, authentication, record creation and monitoring, and retain the
   previous deployable release. Database rollback requires separate planning.

## GitHub settings

Set the default branch to main. Protect main, staging and develop from direct
push, deletion and force push; require PRs and passing CI:

- Type check, lint, tests and build
- Migrations from zero and SQL regression tests
- Media redaction tests

Require resolved review conversations. While there is only one maintainer,
avoid a mandatory independent approval that would permanently prevent merge.
Add independent review requirements as the team grows. Apply protections to
administrators as well, with a documented emergency recovery procedure.
Enable squash and merge commits (promotion PRs require merge commits).
Use fine-grained access, MFA and least-privilege Actions permissions.
Enable dependency alerts and review updates on develop; do not auto-merge.

## Deployment separation

Create separate GitHub environments named development, staging and production.
Use different databases, private storage, secrets and application identities;
never use production data for testing. Require approval for production if
the GitHub plan supports it.

The intended production hostnames are vardren.co.uk (marketing),
app.vardren.co.uk (company and management portal) and mobile.vardren.co.uk
(officer PWA). Deploying these separately does not require separate code
branches. Use environment-specific URL and authentication settings.
Do not connect automatic deployment until hosting and DNS are agreed.
If Google Cloud is selected, prefer short-lived Workload Identity Federation
credentials over long-lived service account keys.

## Migration notes

Git history and branch refs can be copied, but GitHub pull request discussions,
issues, releases, workflow run history, collaborator permissions, webhooks,
secrets and deployment integrations do not move with a Git push.
Preserve the former repository as a reference until the new one is verified.
