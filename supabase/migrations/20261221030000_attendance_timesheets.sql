-- Booking off creates one submitted timesheet in the same transaction as
-- completing the attendance. No officer can approve their own paid hours.
create unique index if not exists suite_timesheets_attendance_unique
  on public.suite_records (organization_id, (data->>'sourceAttendanceId'))
  where collection = 'timesheets' and data ? 'sourceAttendanceId';

create or replace function public.attendance_submit_timesheet()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  worked integer;
  day text;
  ref text;
  sheet public.suite_records%rowtype;
begin
  if new.employee_id is null or new.data->>'clockIn' is null or new.data->>'clockOut' is null then
    raise exception 'A completed booking requires employee and clock times';
  end if;
  worked := round(extract(epoch from ((new.data->>'clockOut')::timestamptz - (new.data->>'clockIn')::timestamptz)) / 60)::integer
    - coalesce((new.data->>'breakMinutes')::integer, 0);
  if worked < 0 or worked > 1440 then raise exception 'Invalid worked minutes'; end if;
  day := (new.data->>'date')::date::text;
  -- Legacy manually entered/aggregated sheets may cover this date already.
  -- Do not silently double-count them; payroll must reconcile those records.
  if exists (select 1 from public.suite_records t
      where t.organization_id = new.organization_id and t.employee_id = new.employee_id
        and t.collection = 'timesheets'
        and not (t.data ? 'sourceAttendanceId') and not (t.data ? 'sourceAttendanceIds')
        and t.data->>'periodStart' <= day and t.data->>'periodEnd' >= day) then
    return new;
  end if;
  if exists (select 1 from public.suite_records t where t.organization_id = new.organization_id
      and t.collection = 'timesheets' and (t.data->>'sourceAttendanceId' = new.id::text
        or (t.data->'sourceAttendanceIds') ? new.id::text)) then return new; end if;

  ref := public.suite_next_reference(new.organization_id, 'timesheets', 'TMS');
  insert into public.suite_records (organization_id, collection, reference, status, sensitivity, employee_id, owner_id, created_by, data)
    values (new.organization_id, 'timesheets', ref, 'submitted', 'standard', new.employee_id, new.owner_id, new.created_by,
      jsonb_build_object('periodStart', day, 'periodEnd', day, 'hours', round(worked::numeric / 60, 2),
        'overtimeHours', 0, 'sourceAttendanceId', new.id::text, 'sourceAttendanceRef', new.reference,
        'shiftRef', new.data->>'shiftRef', 'clockIn', new.data->>'clockIn', 'clockOut', new.data->>'clockOut',
        'breakMinutes', coalesce((new.data->>'breakMinutes')::integer, 0), 'workedMinutes', worked,
        'notes', 'Automatically submitted from ' || new.reference || '. Review overtime and pay before approval.'))
    returning * into sheet;
  insert into public.suite_record_history (organization_id, record_id, version, status, data, changed_by, note)
    values (sheet.organization_id, sheet.id, sheet.version, sheet.status, sheet.data, new.owner_id, 'Automatically generated on booking off');
  return new;
end $$;

drop trigger if exists attendance_submit_timesheet on public.suite_records;
create trigger attendance_submit_timesheet after update on public.suite_records
  for each row when (old.collection = 'attendance' and old.status = 'clocked-in' and new.status = 'completed'
    and new.data->>'automaticTimesheet' = 'true')
  execute function public.attendance_submit_timesheet();

revoke all on function public.attendance_submit_timesheet() from public, anon, authenticated;
