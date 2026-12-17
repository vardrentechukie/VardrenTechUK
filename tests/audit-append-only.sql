-- The audit trail and evidence custody log cannot be rewritten, even by the service role. A deleted company takes its own rows with it.
begin;
insert into public.app_users(id) values ('6c29392e-f64e-4917-9b04-ae4f0789b580');
insert into public.profiles(id,full_name) values ('6c29392e-f64e-4917-9b04-ae4f0789b580','Audit officer');
insert into public.organizations(id,name,slug,created_by) values ('6c29392e-f64e-4917-9b04-ae4f0789b581','Audit regression','audit-regression-6c29392e','6c29392e-f64e-4917-9b04-ae4f0789b580');
insert into public.audit_events(organization_id,actor_id,action,record_type,record_id) values ('6c29392e-f64e-4917-9b04-ae4f0789b581','6c29392e-f64e-4917-9b04-ae4f0789b580','Evidence viewed','evidence','E1');
set local role service_role;
do $$ declare denied boolean; begin
 denied:=false; begin update public.audit_events set action='nothing happened' where record_id='E1'; exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'audit_events update was allowed'; end if;
 denied:=false; begin delete from public.audit_events where record_id='E1'; exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'audit_events delete was allowed'; end if;
 denied:=false; begin truncate public.audit_events; exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'audit_events truncate was allowed'; end if;
 denied:=false; begin truncate public.evidence_custody_events; exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'custody truncate was allowed'; end if;
 insert into public.audit_events(organization_id,actor_id,action,record_type,record_id) values ('6c29392e-f64e-4917-9b04-ae4f0789b581','6c29392e-f64e-4917-9b04-ae4f0789b580','Still appendable','evidence','E2');
 if (select count(*) from public.audit_events where organization_id='6c29392e-f64e-4917-9b04-ae4f0789b581')<>2 then raise exception 'append failed'; end if;
end $$;
reset role;
-- Removing the whole company still removes its audit rows through the foreign key.
delete from public.organizations where id='6c29392e-f64e-4917-9b04-ae4f0789b581';
do $$ begin if exists (select 1 from public.audit_events where organization_id='6c29392e-f64e-4917-9b04-ae4f0789b581') then raise exception 'company delete left audit rows'; end if; end $$;
rollback;
select 'Audit append-only checks passed' as result;
