-- Incidents and notebook entries keep every previous version; the history cannot be rewritten.
begin;
insert into public.app_users(id) values ('7c29392e-f64e-4917-9b04-ae4f0789b580');
insert into public.profiles(id,full_name) values ('7c29392e-f64e-4917-9b04-ae4f0789b580','Revision officer');
insert into public.organizations(id,name,slug,created_by) values ('7c29392e-f64e-4917-9b04-ae4f0789b581','Revision regression','revision-regression-7c29','7c29392e-f64e-4917-9b04-ae4f0789b580');
insert into public.sites(id,organization_id,name,code) values ('7c29392e-f64e-4917-9b04-ae4f0789b582','7c29392e-f64e-4917-9b04-ae4f0789b581','Site','S1');
insert into public.organization_members(organization_id,user_id,role) values ('7c29392e-f64e-4917-9b04-ae4f0789b581','7c29392e-f64e-4917-9b04-ae4f0789b580','admin');
insert into public.incidents(id,organization_id,site_id,reference,title,category,reported_by,description) values ('7c29392e-f64e-4917-9b04-ae4f0789b583','7c29392e-f64e-4917-9b04-ae4f0789b581','7c29392e-f64e-4917-9b04-ae4f0789b582','INC-1','Original title','Theft','7c29392e-f64e-4917-9b04-ae4f0789b580','first account');
insert into public.operational_records(id,organization_id,site_id,record_type,reference,payload,created_by) values
 ('7c29392e-f64e-4917-9b04-ae4f0789b584','7c29392e-f64e-4917-9b04-ae4f0789b581','7c29392e-f64e-4917-9b04-ae4f0789b582','notebook','NB-1','{"text":"seen at 10:05"}','7c29392e-f64e-4917-9b04-ae4f0789b580'),
 ('7c29392e-f64e-4917-9b04-ae4f0789b585','7c29392e-f64e-4917-9b04-ae4f0789b581','7c29392e-f64e-4917-9b04-ae4f0789b582','tasks','TSK-1','{"t":1}','7c29392e-f64e-4917-9b04-ae4f0789b580');
set local role service_role;
update public.incidents set description='second account', title='Changed' where reference='INC-1';
update public.incidents set description='third account' where reference='INC-1';
update public.incidents set description='third account' where reference='INC-1';
update public.operational_records set payload='{"text":"seen at 10:09"}' where reference='NB-1';
update public.operational_records set payload='{"t":2}' where reference='TSK-1';
do $$ declare denied boolean; begin
 if (select count(*) from public.record_revisions where reference='INC-1')<>2 then raise exception 'incident revisions: expected 2, got %', (select count(*) from public.record_revisions where reference='INC-1'); end if;
 if (select previous->>'description' from public.record_revisions where reference='INC-1' and revision=1)<>'first account' then raise exception 'revision 1 lost the original wording'; end if;
 if (select previous->>'title' from public.record_revisions where reference='INC-1' and revision=2)<>'Changed' then raise exception 'revision 2 wrong'; end if;
 if (select count(*) from public.record_revisions where reference='NB-1')<>1 or (select previous->'payload'->>'text' from public.record_revisions where reference='NB-1')<>'seen at 10:05' then raise exception 'notebook revision missing'; end if;
 if exists (select 1 from public.record_revisions where reference='TSK-1') then raise exception 'other record types must not be kept'; end if;
 denied:=false; begin update public.record_revisions set previous='{}' where reference='INC-1'; exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'revision update was allowed'; end if;
 denied:=false; begin delete from public.record_revisions where reference='INC-1'; exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'revision delete was allowed'; end if;
end $$;
reset role;
rollback;
select 'Record revision checks passed' as result;
