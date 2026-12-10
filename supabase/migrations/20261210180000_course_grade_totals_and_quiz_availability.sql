-- Course grade totals, scoped teacher grade access, and quiz availability windows.
-- Applied to the linked Supabase project.

drop policy if exists grade_records_read_scoped on public.grade_records;
create policy grade_records_read_scoped on public.grade_records for select to authenticated
using (
 school_id=public.current_school_id()
 and (
  public.current_app_role() in ('admin','vice_principal','secretary','academic_supervisor','registrar')
  or public.has_school_permission('view_grades')
  or student_id=auth.uid()
  or exists(select 1 from public.student_guardians sg where sg.school_id=grade_records.school_id and sg.student_id=grade_records.student_id and sg.guardian_id=auth.uid() and sg.can_view_grades)
  or (public.current_app_role()='teacher' and exists(
    select 1 from public.teacher_assignments ta where ta.school_id=grade_records.school_id
      and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id
  ))
 )
);
drop policy if exists grade_records_insert_staff on public.grade_records;
create policy grade_records_insert_staff on public.grade_records for insert to authenticated
with check (
 school_id=public.current_school_id() and entered_by=auth.uid()
 and (
  public.current_app_role() in ('admin','vice_principal','academic_supervisor')
  or public.has_school_permission('approve_grades')
  or (public.current_app_role()='teacher' and exists(
    select 1 from public.teacher_assignments ta where ta.school_id=grade_records.school_id
      and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id
  ))
 )
);
drop policy if exists grade_records_update_staff on public.grade_records;
create policy grade_records_update_staff on public.grade_records for update to authenticated
using (
 school_id=public.current_school_id()
 and (
  public.current_app_role() in ('admin','vice_principal','academic_supervisor')
  or public.has_school_permission('approve_grades')
  or (public.current_app_role()='teacher' and exists(
    select 1 from public.teacher_assignments ta where ta.school_id=grade_records.school_id
      and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id
  ))
 )
)
with check (
 school_id=public.current_school_id()
 and (
  public.current_app_role() in ('admin','vice_principal','academic_supervisor')
  or public.has_school_permission('approve_grades')
  or (public.current_app_role()='teacher' and exists(
    select 1 from public.teacher_assignments ta where ta.school_id=grade_records.school_id
      and ta.teacher_id=auth.uid() and ta.class_id=grade_records.class_id and ta.subject_id=grade_records.subject_id
  ))
 )
);

create or replace view public.student_subject_grade_totals with (security_invoker=true) as
select gr.school_id,gr.student_id,p.full_name as student_name,gr.class_id,c.name as class_name,
 gr.subject_id,s.name as subject_name,count(*)::integer as assessment_count,
 sum(gr.score)::numeric(10,2) as total_score,sum(gr.max_score)::numeric(10,2) as total_possible,
 case when sum(gr.max_score)>0 then round(sum(gr.score)/sum(gr.max_score)*100,2) else 0 end as percentage,
 array_agg(distinct gr.entered_by) as teacher_ids,max(gr.approved_at) as last_approved_at
from public.grade_records gr join public.profiles p on p.id=gr.student_id
join public.classes c on c.id=gr.class_id join public.subjects s on s.id=gr.subject_id
where gr.approved_at is not null and gr.max_score>0
group by gr.school_id,gr.student_id,p.full_name,gr.class_id,c.name,gr.subject_id,s.name;
grant select on public.student_subject_grade_totals to authenticated;

alter table public.quizzes add column if not exists available_from timestamptz,add column if not exists available_until timestamptz;
alter table public.quiz_questions add column if not exists time_limit_seconds integer;
alter table public.quiz_questions drop constraint if exists quiz_questions_time_limit_seconds_check;
alter table public.quiz_questions add constraint quiz_questions_time_limit_seconds_check check(time_limit_seconds is null or time_limit_seconds between 5 and 3600);

drop policy if exists attempts_insert_own on public.quiz_attempts;
create policy attempts_insert_own on public.quiz_attempts for insert to authenticated
with check (
 student_id=auth.uid() and school_id=public.current_school_id() and public.current_app_role()='student'
 and exists(select 1 from public.quizzes q join public.class_enrollments ce
  on ce.school_id=q.school_id and ce.class_id=q.class_id and ce.student_id=auth.uid()
  where q.id=quiz_attempts.quiz_id and q.school_id=quiz_attempts.school_id and q.status='published'
  and (q.available_from is null or q.available_from<=now()) and (q.available_until is null or q.available_until>=now()))
);

create or replace function public.review_quiz_attempt(p_attempt_id uuid,p_final_score numeric,p_feedback text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_attempt public.quiz_attempts%rowtype;v_quiz public.quizzes%rowtype;v_old_score numeric(7,2);v_total_points numeric(7,2);v_record_score numeric(7,2);
begin
 if auth.uid() is null then raise exception 'Authentication required';end if;
 select * into v_attempt from public.quiz_attempts where id=p_attempt_id for update;
 if not found then raise exception 'Attempt not found';end if;
 select * into v_quiz from public.quizzes where id=v_attempt.quiz_id and school_id=v_attempt.school_id;
 if not found or v_attempt.school_id<>public.current_school_id() then raise exception 'Attempt is outside your school';end if;
 if public.current_app_role() not in ('teacher','admin','vice_principal','academic_supervisor') then raise exception 'Not authorized';end if;
 if public.current_app_role()='teacher' and v_quiz.created_by<>auth.uid() then raise exception 'Only the quiz teacher may review this attempt';end if;
 if v_attempt.status not in ('submitted','graded') then raise exception 'Attempt is not ready for review';end if;
 if p_final_score<0 or p_final_score>100 then raise exception 'Score must be between 0 and 100';end if;
 v_old_score:=v_attempt.score;
 v_total_points:=coalesce(v_attempt.total_points,(select sum(qq.points) from public.quiz_questions qq where qq.quiz_id=v_quiz.id),100);
 if v_total_points<=0 then raise exception 'Quiz total points must be greater than zero';end if;
 v_record_score:=round((p_final_score/100)*v_total_points,2);
 update public.quiz_attempts set reviewed_score=round(p_final_score,2),score=round(p_final_score,2),
 teacher_feedback=nullif(trim(coalesce(p_feedback,'')),''),reviewed_by=auth.uid(),reviewed_at=now(),review_status='approved',status='graded' where id=p_attempt_id;
 if v_quiz.class_id is not null and v_quiz.subject_id is not null then
  insert into public.grade_records(school_id,student_id,class_id,subject_id,assessment_name,score,max_score,notes,entered_by,approved_by,approved_at,source_attempt_id)
  values(v_attempt.school_id,v_attempt.student_id,v_quiz.class_id,v_quiz.subject_id,v_quiz.title,v_record_score,v_total_points,
   nullif(trim(coalesce(p_feedback,'')),''),v_quiz.created_by,auth.uid(),now(),p_attempt_id)
  on conflict(source_attempt_id) where source_attempt_id is not null do update set score=excluded.score,max_score=excluded.max_score,
   notes=excluded.notes,approved_by=excluded.approved_by,approved_at=excluded.approved_at;
 end if;
 insert into public.quiz_review_events(school_id,attempt_id,actor_id,action,previous_score,new_score,note)
 values(v_attempt.school_id,p_attempt_id,auth.uid(),case when v_old_score is distinct from p_final_score then 'score_adjusted' else 'approved' end,v_old_score,round(p_final_score,2),p_feedback);
 insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id)
 values(v_attempt.school_id,v_attempt.student_id,'تم اعتماد نتيجة الاختبار','تمت مراجعة اختبار '||v_quiz.title||' واعتماد نتيجتك: '||round(p_final_score,2)||' من 100.','grade','quiz_attempts',p_attempt_id);
 return jsonb_build_object('approved',true,'score',round(p_final_score,2),'earned_points',v_record_score,'total_points',v_total_points);
end;$$;
revoke all on function public.review_quiz_attempt(uuid,numeric,text) from public,anon;
grant execute on function public.review_quiz_attempt(uuid,numeric,text) to authenticated;
