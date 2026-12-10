-- Allow school vice principals to author school quizzes; teachers remain assignment-scoped.
drop policy if exists quizzes_staff_insert on public.quizzes;
create policy quizzes_staff_insert on public.quizzes for insert to authenticated
with check(school_id=public.current_school_id() and created_by=auth.uid()
 and public.current_app_role() in ('admin','teacher','vice_principal')
 and (public.current_app_role()<>'teacher' or exists(
  select 1 from public.teacher_assignments ta where ta.school_id=quizzes.school_id
   and ta.teacher_id=auth.uid() and ta.class_id=quizzes.class_id and ta.subject_id=quizzes.subject_id
 )));