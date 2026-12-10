-- Central platform administration lifecycle.
alter table public.platform_admins
  add column if not exists permissions jsonb not null default '{"view_analytics":true,"manage_schools":true,"manage_users":true,"manage_platform_admins":true,"manage_library":true,"manage_system_settings":true}'::jsonb,
  add column if not exists is_active boolean not null default true,
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

update public.platform_admins
set permissions = '{"view_analytics":true,"manage_schools":true,"manage_users":true,"manage_platform_admins":true,"manage_library":true,"manage_system_settings":true}'::jsonb
where permissions is null or permissions = '{}'::jsonb;

create index if not exists platform_admins_active_idx on public.platform_admins(is_active);
create index if not exists platform_admins_created_by_idx on public.platform_admins(created_by);

do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.platform_admins'::regclass and conname='platform_admins_permissions_object_check') then
  alter table public.platform_admins add constraint platform_admins_permissions_object_check check (jsonb_typeof(permissions)='object');
 end if;
end $$;

-- School creation is now a central-only operation, handled by the authenticated Edge Function.
revoke all on function public.create_school_for_current_user(text,text,text,text) from public, anon, authenticated;
