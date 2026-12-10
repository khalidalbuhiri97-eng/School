-- Break profiles -> current_school_id -> profiles RLS recursion.
-- These SECURITY DEFINER helpers return only the authenticated caller's own attributes.
create or replace function public.current_school_id()
returns uuid language sql stable security definer set search_path = '' as $$
 select p.school_id from public.profiles p where p.id = (select auth.uid())
$$;
create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = '' as $$
 select p.role from public.profiles p where p.id = (select auth.uid())
$$;
revoke all on function public.current_school_id() from public, anon;
revoke all on function public.current_app_role() from public, anon;
grant execute on function public.current_school_id() to authenticated;
grant execute on function public.current_app_role() to authenticated;
