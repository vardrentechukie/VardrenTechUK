# Frontline officer access

Standard security officers, retail crime officers, door supervisors, mobile response officers, event stewards and event security officers use the five-tab officer workspace on every device. The authorised module list and the API both apply the frontline restriction; custom capability grants cannot expand the permitted capability ceiling. Unknown officer roles fail closed.

Delegated supervisors, control operators, managers, schedulers, HR, compliance, payroll, investigations and existing clinical specialist roles retain their assigned roles and permissions. No roles or customer records are deleted.

Officers can view their own shifts, book on/off, report incidents, use the site occurrence book, create statements and pocket notebook entries, run patrols, check their welfare and use permitted conversations. Published assignment instructions and personal employment records remain available as needed. Incidents, evidence and incident conversations are restricted to the reporting/owning officer; ordinary conversations still follow the existing channel permissions. Site-wide occurrence records and published documents remain subject to the existing site and visibility checks.

Record-graph access and company-wide management/reporting are reserved for delegated roles. The application-layer checks complement existing database tenant isolation; they do not change database policies.

Before deploying, run the full CI suite and exercise sign-in, role switching, personal reports, patrol and welfare flows with real test tenants and roles (including attempts at direct URLs and APIs).

## Booking and payroll

The officer home page displays the active booking, elapsed time and a book-off form with unpaid break minutes and an estimated net duration. An attendance completion from book-off generates a submitted, source-linked timesheet transactionally using the database migration. An index prevents a second automatic timesheet for that attendance. Payroll reviews hours, adjustments and overtime before approval (no automatic payment). Legacy/manual timesheets covering the same day require reconciliation rather than automatic duplication. The period-based manual generator excludes source-linked attendance already on a timesheet. Existing payroll exports and pay runs consume approved timesheets.

Each automatic timesheet is attributed to the date of clock-in, including overnight shifts. Overtime is intentionally left for the payroll reviewer to classify, since shift/day totals alone do not determine contractual overtime. Deploy the migration before relying on the book-off workflow.
