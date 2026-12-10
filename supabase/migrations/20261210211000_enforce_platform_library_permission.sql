drop policy if exists learning_library_platform_insert on public.learning_library_items;
drop policy if exists learning_library_platform_update on public.learning_library_items;
drop policy if exists learning_library_platform_delete on public.learning_library_items;
drop policy if exists learning_library_read_published on public.learning_library_items;

create policy learning_library_read_published on public.learning_library_items
for select to authenticated
using (
  is_published = true
  or exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
      and pa.is_active = true
      and pa.permissions @> '{"manage_library":true}'::jsonb
  )
);

create policy learning_library_platform_insert on public.learning_library_items
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
      and pa.is_active = true
      and pa.permissions @> '{"manage_library":true}'::jsonb
  )
);

create policy learning_library_platform_update on public.learning_library_items
for update to authenticated
using (
  exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
      and pa.is_active = true
      and pa.permissions @> '{"manage_library":true}'::jsonb
  )
)
with check (
  exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
      and pa.is_active = true
      and pa.permissions @> '{"manage_library":true}'::jsonb
  )
);

create policy learning_library_platform_delete on public.learning_library_items
for delete to authenticated
using (
  exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
      and pa.is_active = true
      and pa.permissions @> '{"manage_library":true}'::jsonb
  )
);