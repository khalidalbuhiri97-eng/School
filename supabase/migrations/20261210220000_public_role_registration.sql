-- Allow public self-registration for learner, teacher, and parent account types.
-- Public registration never grants school or platform administration privileges.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'requested_role', 'student');
  if requested_role not in ('student', 'teacher', 'parent') then
    requested_role := 'student';
  end if;

  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'مستخدم جديد'),
    requested_role
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;
