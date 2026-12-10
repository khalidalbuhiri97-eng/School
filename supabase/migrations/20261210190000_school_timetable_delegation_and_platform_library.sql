-- Shared school timetable delegation and platform-wide learning library.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  note text
);
alter table public.platform_admins enable row level security;
drop policy if exists platform_admins_self_read on public.platform_admins;
create policy platform_admins_self_read on public.platform_admins
for select to authenticated using (user_id = (select auth.uid()));

create table if not exists public.learning_library_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 240),
  description text,
  resource_type text not null check (resource_type in ('book','course','reference','video','website')),
  subject_name text,
  author text,
  grade_level text,
  resource_url text not null check (resource_url ~* '^https?://'),
  is_published boolean not null default true,
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists learning_library_published_idx on public.learning_library_items(is_published, resource_type, title);
alter table public.learning_library_items enable row level security;
drop policy if exists learning_library_read_published on public.learning_library_items;
create policy learning_library_read_published on public.learning_library_items
for select to authenticated using (
  is_published = true
  or exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()))
);
drop policy if exists learning_library_platform_insert on public.learning_library_items;
create policy learning_library_platform_insert on public.learning_library_items
for insert to authenticated with check (
  exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()))
  and created_by = (select auth.uid())
);
drop policy if exists learning_library_platform_update on public.learning_library_items;
create policy learning_library_platform_update on public.learning_library_items
for update to authenticated using (
  exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()))
) with check (
  exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()))
);
drop policy if exists learning_library_platform_delete on public.learning_library_items;
create policy learning_library_platform_delete on public.learning_library_items
for delete to authenticated using (
  exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()))
);

drop policy if exists class_schedules_insert_admin on public.class_schedules;
create policy class_schedules_insert_admin on public.class_schedules
for insert to authenticated with check (
  school_id = (select public.current_school_id())
  and ((select public.current_app_role()) in ('admin','vice_principal','academic_supervisor')
    or (select public.has_school_permission('manage_schedule')))
);
drop policy if exists class_schedules_update_admin on public.class_schedules;
create policy class_schedules_update_admin on public.class_schedules
for update to authenticated using (
  school_id = (select public.current_school_id())
  and ((select public.current_app_role()) in ('admin','vice_principal','academic_supervisor')
    or (select public.has_school_permission('manage_schedule')))
) with check (
  school_id = (select public.current_school_id())
  and ((select public.current_app_role()) in ('admin','vice_principal','academic_supervisor')
    or (select public.has_school_permission('manage_schedule')))
);
drop policy if exists class_schedules_delete_admin on public.class_schedules;
create policy class_schedules_delete_admin on public.class_schedules
for delete to authenticated using (
  school_id = (select public.current_school_id())
  and ((select public.current_app_role()) in ('admin','vice_principal')
    or (select public.has_school_permission('manage_schedule')))
);
grant select, insert, update, delete on public.learning_library_items to authenticated;
grant select on public.platform_admins to authenticated;
