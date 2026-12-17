-- Date-range queries on the suite filter on JSON text (data->>'date' and similar). The existing indexes cover collection and status
-- only, so a roster, labour-cost or payroll query scanned every row of its collection for the company. These partial expression
-- indexes match those filters exactly. Additive; no data is changed.
create index if not exists suite_records_shift_date_idx on public.suite_records (organization_id, (data->>'date')) where collection = 'shifts';
create index if not exists suite_records_timesheet_period_idx on public.suite_records (organization_id, (data->>'periodStart')) where collection = 'timesheets';
create index if not exists suite_records_expense_date_idx on public.suite_records (organization_id, (data->>'date')) where collection = 'expenses';
