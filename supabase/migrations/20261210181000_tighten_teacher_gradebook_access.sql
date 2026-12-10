-- Let a teacher see only the student identities needed for assigned-class gradebook rows.
drop policy if exists profiles_teacher_assigned_students_read on public.profiles;
create policy profiles_teacher_assigned_students_read on public.profiles for select to authenticated
using (
 school_id=public.current_school_id() and role='student' and public.current_app_role()='teacher'
 and exists(
  select 1 from public.class_enrollments ce
  join public.teacher_assignments ta on ta.school_id=ce.school_id and ta.class_id=ce.class_id
  where ce.school_id=profiles.school_id and ce.student_id=profiles.id and ta.teacher_id=auth.uid()
 )
);

-- Do not let a teacher's delegated grade permission bypass assigned class/subject boundaries.
drop policy if exists grade_records_read_scoped on public.grade_records;
create policy grade_records_read_scoped on public.grade_records for select to authenticated
using (
 school_id=public.current_school_id()
 and (
  public.current_app_role() in ('admin','vice_principal','secretary','academic_supervisor','registrar')
  or (public.current_app_role()<>'teacher' and public.has_school_permission('view_grades'))
  or student_id=auth.uid()
  or exists(select 1 from public.student_guardians sg where sg.school_id=grade_records.school_id and sg.student_id=grade_records.student_id and sg.guardian_id=auth.uid() and sg.can_view_grades)
  or (public.current_app_role()='teacher' and exists(select 1 from public.teacher_assignments ta
    where ta.school_id=grade_records.school_id and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id))
 )
);
drop policy if exists grade_records_insert_staff on public.grade_records;
create policy grade_records_insert_staff on public.grade_records for insert to authenticated
with check (
 school_id=public.current_school_id() and entered_by=auth.uid()
 and (
  public.current_app_role() in ('admin','vice_principal','academic_supervisor')
  or (public.current_app_role()<>'teacher' and public.has_school_permission('approve_grades'))
  or (public.current_app_role()='teacher' and exists(select 1 from public.teacher_assignments ta
    where ta.school_id=grade_records.school_id and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id))
 )
);
drop policy if exists grade_records_update_staff on public.grade_records;
create policy grade_records_update_staff on public.grade_records for update to authenticated
using (
 school_id=public.current_school_id()
 and (
  public.current_app_role() in ('admin','vice_principal','academic_supervisor')
  or (public.current_app_role()<>'teacher' and public.has_school_permission('approve_grades'))
  or (public.current_app_role()='teacher' and exists(select 1 from public.teacher_assignments ta
    where ta.school_id=grade_records.school_id and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id))
 )
)
with check (
 school_id=public.current_school_id()
 and (
  public.current_app_role() in ('admin','vice_principal','academic_supervisor')
  or (public.current_app_role()<>'teacher' and public.has_school_permission('approve_grades'))
  or (public.current_app_role()='teacher' and exists(select 1 from public.teacher_assignments ta
    where ta.school_id=grade_records.school_id and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id))
 )
);
