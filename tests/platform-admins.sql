begin;
insert into public.app_users(id) values ('dc29392e-f64e-4917-9b04-ae4f0789b6a0'),('dc29392e-f64e-4917-9b04-ae4f0789b6a1');
insert into public.platform_admins(user_id,email,role) values ('dc29392e-f64e-4917-9b04-ae4f0789b6a0','one@example.test','owner');
do $$
declare refused boolean;
begin
 refused:=false; begin insert into public.platform_admins(user_id,email,role) values ('dc29392e-f64e-4917-9b04-ae4f0789b6a1','two@example.test','superuser'); exception when check_violation then refused:=true; end;
 if not refused then raise exception 'An unknown role was accepted'; end if;
 refused:=false; begin insert into public.platform_admins(user_id,email,role) values ('dc29392e-f64e-4917-9b04-ae4f0789b6a1','Two@Example.test','support'); exception when check_violation then refused:=true; end;
 if not refused then raise exception 'A mixed-case e-mail was accepted'; end if;
 refused:=false; begin insert into public.platform_admins(user_id,email,role) values ('dc29392e-f64e-4917-9b04-ae4f0789b6a1','one@example.test','support'); exception when unique_violation then refused:=true; end;
 if not refused then raise exception 'Two active administrators share an e-mail'; end if;
 update public.platform_admins set disabled_at = now() where user_id = 'dc29392e-f64e-4917-9b04-ae4f0789b6a0';
 insert into public.platform_admins(user_id,email,role) values ('dc29392e-f64e-4917-9b04-ae4f0789b6a1','one@example.test','support');
 if exists (select 1 from pg_policies where schemaname='public' and tablename='platform_admins') then raise exception 'A policy lets browsers read platform administrators'; end if;
 if not (select relrowsecurity from pg_class where oid = 'public.platform_admins'::regclass) then raise exception 'Row level security is off'; end if;
end $$;
rollback;
select 'Platform administrator checks passed' as result;
