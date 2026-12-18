-- White-label removal, step 1 of 2 (additive only). Nothing is dropped or deleted here.
-- The application no longer reads or writes tenant branding. This migration:
--   1. copies every piece of legacy white-label configuration into an archive table, so it survives the removal;
--   2. marks the tenant_brand_* tables as deprecated and stops the service role writing to them.
-- Step 2 (dropping the deprecated tables and the archived storage assets) needs explicit approval and is not part of this change.
-- tenant_entitlements is kept: it still carries the subscription plan and module entitlements. Its `overrides` column is archived below.
-- tenant_reference_formats is kept: it numbers records and is not branding.

create table if not exists public.white_label_archive (
 id bigint generated always as identity primary key,
 organization_id uuid not null, -- deliberately no foreign key: the archive outlives the organisation row
 source text not null check (source in ('tenant_brand_versions','tenant_brand_assets','tenant_entitlements.overrides','organization_settings.branding')),
 source_id text not null,
 payload jsonb not null,
 archived_at timestamptz not null default now(),
 unique (source, source_id)
);
create index if not exists white_label_archive_org on public.white_label_archive (organization_id);
alter table public.white_label_archive enable row level security;
revoke all on public.white_label_archive from public, anon, authenticated;
grant select on public.white_label_archive to service_role;
comment on table public.white_label_archive is 'Read-only copy of legacy white-label configuration, kept until Vardren approves permanent deletion.';

insert into public.white_label_archive (organization_id, source, source_id, payload)
select organization_id, 'tenant_brand_versions', id::text, to_jsonb(v) from public.tenant_brand_versions v
on conflict (source, source_id) do nothing;

insert into public.white_label_archive (organization_id, source, source_id, payload)
select organization_id, 'tenant_brand_assets', id::text, to_jsonb(a) from public.tenant_brand_assets a
on conflict (source, source_id) do nothing;

insert into public.white_label_archive (organization_id, source, source_id, payload)
select organization_id, 'tenant_entitlements.overrides', organization_id::text, e.overrides from public.tenant_entitlements e where e.overrides <> '{}'::jsonb
on conflict (source, source_id) do nothing;

insert into public.white_label_archive (organization_id, source, source_id, payload)
select organization_id, 'organization_settings.branding', organization_id::text, s.settings -> 'branding' from public.organization_settings s where s.settings ? 'branding'
on conflict (source, source_id) do nothing;

-- Deprecate. Reads stay so the data can be inspected; writes stop.
revoke insert, update, delete on public.tenant_brand_versions, public.tenant_brand_assets from service_role;
revoke insert on public.tenant_brand_audit from service_role;
revoke execute on function public.brand_save_draft(uuid, jsonb, uuid, text), public.brand_publish(uuid, uuid), public.brand_rollback(uuid, uuid, uuid) from service_role;
comment on table public.tenant_brand_versions is 'DEPRECATED: white labelling was removed from Vardren. Archived in white_label_archive. Pending approval to drop.';
comment on table public.tenant_brand_assets is 'DEPRECATED: white labelling was removed from Vardren. Archived in white_label_archive. Files in storage remain until approved for deletion.';
comment on table public.tenant_brand_audit is 'DEPRECATED: history of white-label changes. Kept as an audit record.';
