begin;
insert into public.app_users(id) values ('dc29392e-f64e-4917-9b04-ae4f0789b7a0');
insert into public.organizations(id,name,slug,created_by) values ('dc29392e-f64e-4917-9b04-ae4f0789b7a1','Theo limits test','theo-limits-regression-dc29392e','dc29392e-f64e-4917-9b04-ae4f0789b7a0');
insert into public.theo_org_settings(organization_id,enabled,tokens_per_day,cost_micros_per_day) values ('dc29392e-f64e-4917-9b04-ae4f0789b7a1',true,50000,25000000);
do $$
declare refused boolean;
begin
 refused:=false; begin update public.theo_org_settings set tokens_per_day = 10 where organization_id='dc29392e-f64e-4917-9b04-ae4f0789b7a1'; exception when check_violation then refused:=true; end;
 if not refused then raise exception 'A token limit below 1,000 was accepted'; end if;
 refused:=false; begin update public.theo_org_settings set cost_micros_per_day = -5 where organization_id='dc29392e-f64e-4917-9b04-ae4f0789b7a1'; exception when check_violation then refused:=true; end;
 if not refused then raise exception 'A negative cost limit was accepted'; end if;
 update public.theo_org_settings set tokens_per_day = null, cost_micros_per_day = null where organization_id='dc29392e-f64e-4917-9b04-ae4f0789b7a1';
end $$;
rollback;
select 'Theo limit checks passed' as result;
