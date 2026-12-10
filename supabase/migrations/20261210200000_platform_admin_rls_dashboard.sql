-- Platform admins read cross-school operational data through RLS policies.
-- Avoid exposing SECURITY DEFINER dashboard RPCs in the public API schema.
drop function if exists public.platform_dashboard_snapshot();
drop function if exists public.platform_set_school_status(uuid, boolean);
drop function if exists public.platform_set_profile_status(uuid, boolean, boolean, text);

create policy platform_admin_schools_read_all on public.schools for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_schools_update_all on public.schools for update to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())))
with check (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));

create policy platform_admin_profiles_read_all on public.profiles for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_profiles_update_all on public.profiles for update to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())))
with check (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));

create policy platform_admin_audit_read_all on public.audit_logs for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_audit_insert on public.audit_logs for insert to authenticated
with check (actor_id = (select auth.uid()) and exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));

create policy platform_admin_classes_read_all on public.classes for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_subjects_read_all on public.subjects for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_quizzes_read_all on public.quizzes for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_quiz_attempts_read_all on public.quiz_attempts for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_grade_records_read_all on public.grade_records for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_announcements_read_all on public.announcements for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));
create policy platform_admin_class_schedules_read_all on public.class_schedules for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())));

grant select on public.schools,public.profiles,public.classes,public.subjects,public.quizzes,public.quiz_attempts,public.grade_records,public.announcements,public.class_schedules,public.audit_logs to authenticated;
grant update on public.schools,public.profiles to authenticated;
grant insert on public.audit_logs to authenticated;
