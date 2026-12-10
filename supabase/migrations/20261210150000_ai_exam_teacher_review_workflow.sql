-- AI exam generation, student submission, teacher review and grade approval.
-- This migration extends the existing quiz_questions / quiz_answer_keys / quiz_responses tables.
alter table public.quizzes
  add column if not exists ai_generated boolean not null default false,
  add column if not exists source_file_path text,
  add column if not exists approved_by uuid references public.profiles(id),
  add column if not exists approved_at timestamptz,
  add column if not exists question_count integer not null default 0;
alter table public.quiz_attempts
  add column if not exists auto_score numeric(7,2),
  add column if not exists reviewed_score numeric(7,2),
  add column if not exists review_status text not null default 'not_submitted',
  add column if not exists reviewed_by uuid references public.profiles(id),
  add column if not exists reviewed_at timestamptz,
  add column if not exists teacher_feedback text;
alter table public.quiz_answer_keys add column if not exists rationale text;
alter table public.grade_records add column if not exists source_attempt_id uuid references public.quiz_attempts(id) on delete set null;
create unique index if not exists grade_records_source_attempt_uidx on public.grade_records(source_attempt_id) where source_attempt_id is not null;

create table if not exists public.quiz_review_events (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
 attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
 actor_id uuid not null references public.profiles(id),
 action text not null check(action in ('approved','score_adjusted','feedback_added')),
 previous_score numeric(7,2), new_score numeric(7,2), note text, created_at timestamptz not null default now()
);
alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_responses enable row level security;
alter table public.quiz_review_events enable row level security;

drop policy if exists quiz_questions_read_scoped on public.quiz_questions;
create policy quiz_questions_read_scoped on public.quiz_questions for select to authenticated
using(exists(select 1 from public.quizzes q where q.id=quiz_id and q.school_id=public.current_school_id()
 and (q.status='published' or q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))));
drop policy if exists quiz_questions_teacher_write on public.quiz_questions;
create policy quiz_questions_teacher_write on public.quiz_questions for all to authenticated
using(exists(select 1 from public.quizzes q where q.id=quiz_id and q.school_id=public.current_school_id() and q.status='draft'
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal'))))
with check(exists(select 1 from public.quizzes q where q.id=quiz_id and q.school_id=public.current_school_id() and q.status='draft'
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal'))));
drop policy if exists quiz_answer_keys_teacher_read on public.quiz_answer_keys;
create policy quiz_answer_keys_teacher_read on public.quiz_answer_keys for select to authenticated
using(exists(select 1 from public.quiz_questions qq join public.quizzes q on q.id=qq.quiz_id
 where qq.id=question_id and q.school_id=public.current_school_id()
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))));
drop policy if exists quiz_answer_keys_teacher_only on public.quiz_answer_keys;
create policy quiz_answer_keys_teacher_only on public.quiz_answer_keys for all to authenticated
using(exists(select 1 from public.quiz_questions qq join public.quizzes q on q.id=qq.quiz_id
 where qq.id=question_id and q.school_id=public.current_school_id() and q.status='draft'
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))))
with check(exists(select 1 from public.quiz_questions qq join public.quizzes q on q.id=qq.quiz_id
 where qq.id=question_id and q.school_id=public.current_school_id() and q.status='draft'
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal'))));
drop policy if exists quiz_responses_read_scoped on public.quiz_responses;
create policy quiz_responses_read_scoped on public.quiz_responses for select to authenticated
using(exists(select 1 from public.quiz_attempts a join public.quizzes q on q.id=a.quiz_id where a.id=attempt_id
 and a.school_id=public.current_school_id() and (a.student_id=auth.uid() or q.created_by=auth.uid()
 or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))));
drop policy if exists quiz_responses_student_insert on public.quiz_responses;
create policy quiz_responses_student_insert on public.quiz_responses for insert to authenticated
with check(exists(select 1 from public.quiz_attempts a join public.quizzes q on q.id=a.quiz_id where a.id=attempt_id
 and a.student_id=auth.uid() and a.status='in_progress' and q.status='published' and a.school_id=public.current_school_id()));
drop policy if exists quiz_responses_no_student_update on public.quiz_responses;
create policy quiz_responses_no_student_update on public.quiz_responses for update to authenticated using(false) with check(false);
drop policy if exists quiz_review_events_read_staff on public.quiz_review_events;
create policy quiz_review_events_read_staff on public.quiz_review_events for select to authenticated
using(school_id=public.current_school_id() and public.current_app_role() in ('admin','vice_principal','teacher','academic_supervisor'));
drop policy if exists quiz_review_events_insert_system on public.quiz_review_events;
create policy quiz_review_events_insert_system on public.quiz_review_events for insert to authenticated
with check(school_id=public.current_school_id() and actor_id=auth.uid() and public.current_app_role() in ('admin','vice_principal','teacher','academic_supervisor'));

-- Remove permissive legacy policies; permissive RLS policies are OR-combined.
drop policy if exists answer_keys_staff_only on public.quiz_answer_keys;
drop policy if exists questions_read_school on public.quiz_questions;
drop policy if exists questions_staff_manage on public.quiz_questions;
drop policy if exists responses_read_own_or_staff on public.quiz_responses;
drop policy if exists responses_insert_own on public.quiz_responses;
drop policy if exists quiz_responses_student_insert on public.quiz_responses;
drop policy if exists attempts_read_own_or_staff on public.quiz_attempts;
drop policy if exists quizzes_staff_update on public.quizzes;
create policy quizzes_staff_update_scoped on public.quizzes for update to authenticated
using(school_id=public.current_school_id() and ((created_by=auth.uid() and public.current_app_role()='teacher') or public.current_app_role() in ('admin','vice_principal')))
with check(school_id=public.current_school_id() and ((created_by=auth.uid() and public.current_app_role()='teacher') or public.current_app_role() in ('admin','vice_principal')));
create policy attempts_read_own_or_scoped_staff on public.quiz_attempts for select to authenticated
using(student_id=auth.uid() or exists(select 1 from public.quizzes q where q.id=quiz_id and q.school_id=public.current_school_id()
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))));
drop policy if exists quiz_review_events_read_staff on public.quiz_review_events;
create policy quiz_review_events_read_staff on public.quiz_review_events for select to authenticated
using(school_id=public.current_school_id() and exists(select 1 from public.quiz_attempts a join public.quizzes q on q.id=a.quiz_id
 where a.id=attempt_id and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))));
revoke insert,update,delete on public.quiz_review_events from authenticated;

-- Students must never read auto-correction details before teacher approval.
drop policy if exists quiz_responses_read_scoped on public.quiz_responses;
create policy quiz_responses_read_scoped on public.quiz_responses for select to authenticated
using(exists(select 1 from public.quiz_attempts a join public.quizzes q on q.id=a.quiz_id
 where a.id=attempt_id and a.school_id=public.current_school_id()
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))));
create or replace function public.get_student_quiz_attempts()
returns table(attempt_id uuid,quiz_id uuid,status text,review_status text,reviewed_score numeric,teacher_feedback text,submitted_at timestamptz,created_at timestamptz)
language plpgsql security definer set search_path=public as $
begin
 if auth.uid() is null or public.current_app_role()<>'student' then raise exception 'Student authentication required'; end if;
 return query select a.id,a.quiz_id,a.status,a.review_status,
  case when a.review_status='approved' then a.reviewed_score else null end,
  case when a.review_status='approved' then a.teacher_feedback else null end,
  a.submitted_at,a.created_at
 from public.quiz_attempts a where a.student_id=auth.uid() and a.school_id=public.current_school_id()
 order by a.created_at desc;
end; $;
revoke all on function public.get_student_quiz_attempts() from public,anon;
grant execute on function public.get_student_quiz_attempts() to authenticated;
revoke select on public.quiz_attempts from authenticated;
grant select(id) on public.quiz_attempts to authenticated;

revoke update on public.quiz_attempts from authenticated;
revoke all on function public.submit_quiz_attempt(uuid,jsonb) from public,anon,authenticated;
revoke insert,update,delete on public.quiz_responses from authenticated;

create or replace function public.submit_quiz_attempt(p_attempt_id uuid,p_answers jsonb,p_time_spent_seconds integer)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_attempt public.quiz_attempts%rowtype; v_quiz public.quizzes%rowtype; v_answer jsonb;
 v_question_id uuid; v_selected integer; v_correct integer; v_points numeric(7,2); v_total numeric(7,2); v_score numeric(7,2);
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_attempt from public.quiz_attempts where id=p_attempt_id for update;
 if not found or v_attempt.student_id<>auth.uid() then raise exception 'Attempt not found'; end if;
 if v_attempt.status<>'in_progress' then raise exception 'Attempt already submitted'; end if;
 select * into v_quiz from public.quizzes where id=v_attempt.quiz_id and school_id=v_attempt.school_id;
 if not found or v_quiz.status<>'published' then raise exception 'Quiz is not available'; end if;
 if now()>v_attempt.started_at+make_interval(mins=>v_quiz.duration_minutes)+interval '60 seconds' then raise exception 'Exam time has expired'; end if;
 if jsonb_typeof(p_answers)<>'array' then raise exception 'Answers must be an array'; end if;
 delete from public.quiz_responses where attempt_id=p_attempt_id;
 for v_answer in select value from jsonb_array_elements(p_answers) loop
  v_question_id:=(v_answer->>'question_id')::uuid; v_selected:=(v_answer->>'selected_option')::integer;
  if v_selected<0 or v_selected>3 then raise exception 'Invalid answer option'; end if;
  select ak.correct_option_index,qq.points into v_correct,v_points from public.quiz_questions qq
   join public.quiz_answer_keys ak on ak.question_id=qq.id where qq.id=v_question_id and qq.quiz_id=v_quiz.id;
  if not found then raise exception 'Question does not belong to this quiz'; end if;
  insert into public.quiz_responses(attempt_id,question_id,selected_option_index,is_correct,points_awarded,answered_at)
   values(p_attempt_id,v_question_id,v_selected,v_selected=v_correct,case when v_selected=v_correct then v_points else 0 end,now());
 end loop;
 select coalesce(sum(points),0) into v_total from public.quiz_questions where quiz_id=v_quiz.id;
 select coalesce(sum(points_awarded),0) into v_score from public.quiz_responses where attempt_id=p_attempt_id;
 update public.quiz_attempts set submitted_at=now(),score=case when v_total>0 then round((v_score/v_total)*100,2) else 0 end,
  auto_score=case when v_total>0 then round((v_score/v_total)*100,2) else 0 end,total_points=v_total,
  time_spent_seconds=greatest(0,least(coalesce(p_time_spent_seconds,0),v_quiz.duration_minutes*60)),status='submitted',review_status='pending'
  where id=p_attempt_id;
 return jsonb_build_object('submitted',true,'review_status','pending','message','تم تسليم الاختبار وهو بانتظار مراجعة المعلم');
end; $$;

create or replace function public.review_quiz_attempt(p_attempt_id uuid,p_final_score numeric,p_feedback text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_attempt public.quiz_attempts%rowtype; v_quiz public.quizzes%rowtype; v_old_score numeric(7,2);
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_attempt from public.quiz_attempts where id=p_attempt_id for update;
 if not found then raise exception 'Attempt not found'; end if;
 select * into v_quiz from public.quizzes where id=v_attempt.quiz_id and school_id=v_attempt.school_id;
 if not found or v_attempt.school_id<>public.current_school_id() then raise exception 'Attempt is outside your school'; end if;
 if public.current_app_role() not in ('teacher','admin','vice_principal','academic_supervisor') then raise exception 'Not authorized'; end if;
 if public.current_app_role()='teacher' and v_quiz.created_by<>auth.uid() then raise exception 'Only the quiz teacher may review this attempt'; end if;
 if v_attempt.status not in ('submitted','graded') then raise exception 'Attempt is not ready for review'; end if;
 if p_final_score<0 or p_final_score>100 then raise exception 'Score must be between 0 and 100'; end if;
 v_old_score:=v_attempt.score;
 update public.quiz_attempts set reviewed_score=round(p_final_score,2),score=round(p_final_score,2),
  teacher_feedback=nullif(trim(coalesce(p_feedback,'')),''),reviewed_by=auth.uid(),reviewed_at=now(),review_status='approved',status='graded'
  where id=p_attempt_id;
 if v_quiz.class_id is not null and v_quiz.subject_id is not null then
  insert into public.grade_records(school_id,student_id,class_id,subject_id,assessment_name,score,max_score,notes,entered_by,approved_by,approved_at,source_attempt_id)
  values(v_attempt.school_id,v_attempt.student_id,v_quiz.class_id,v_quiz.subject_id,v_quiz.title,round(p_final_score,2),100,
   nullif(trim(coalesce(p_feedback,'')),''),v_quiz.created_by,auth.uid(),now(),p_attempt_id)
  on conflict(source_attempt_id) where source_attempt_id is not null do update set score=excluded.score,notes=excluded.notes,
   approved_by=excluded.approved_by,approved_at=excluded.approved_at;
 end if;
 insert into public.quiz_review_events(school_id,attempt_id,actor_id,action,previous_score,new_score,note)
 values(v_attempt.school_id,p_attempt_id,auth.uid(),case when v_old_score is distinct from p_final_score then 'score_adjusted' else 'approved' end,
  v_old_score,round(p_final_score,2),p_feedback);
 insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id)
 values(v_attempt.school_id,v_attempt.student_id,'تم اعتماد نتيجة الاختبار','تمت مراجعة اختبار '||v_quiz.title||
  ' واعتماد نتيجتك: '||round(p_final_score,2)||' من 100.','grade','quiz_attempts',p_attempt_id);
 return jsonb_build_object('approved',true,'score',round(p_final_score,2));
end; $$;

create or replace function public.get_quiz_review_queue(p_quiz_ids uuid[])
returns table(attempt_id uuid,student_id uuid,student_name text,quiz_id uuid,quiz_title text,score numeric,auto_score numeric,reviewed_score numeric,status text,review_status text,submitted_at timestamptz)
language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if public.current_app_role() not in ('teacher','admin','vice_principal','academic_supervisor') then raise exception 'Not authorized'; end if;
 return query select a.id,a.student_id,p.full_name,a.quiz_id,q.title,a.score,a.auto_score,a.reviewed_score,a.status,a.review_status,a.submitted_at
 from public.quiz_attempts a join public.quizzes q on q.id=a.quiz_id join public.profiles p on p.id=a.student_id
 where a.school_id=public.current_school_id() and q.id=any(p_quiz_ids)
 and (q.created_by=auth.uid() or public.current_app_role() in ('admin','vice_principal','academic_supervisor'))
 and a.status in ('submitted','graded') order by a.submitted_at desc;
end; $$;

revoke all on function public.submit_quiz_attempt(uuid,jsonb,integer) from public,anon;
grant execute on function public.submit_quiz_attempt(uuid,jsonb,integer) to authenticated;
revoke all on function public.review_quiz_attempt(uuid,numeric,text) from public,anon;
grant execute on function public.review_quiz_attempt(uuid,numeric,text) to authenticated;
revoke all on function public.get_quiz_review_queue(uuid[]) from public,anon;
grant execute on function public.get_quiz_review_queue(uuid[]) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('exam-source-files','exam-source-files',false,20971520,array['application/pdf'])
on conflict(id) do update set public=false,file_size_limit=20971520,allowed_mime_types=array['application/pdf'];
drop policy if exists exam_source_teacher_upload on storage.objects;
create policy exam_source_teacher_upload on storage.objects for insert to authenticated
with check(bucket_id='exam-source-files' and (storage.foldername(name))[1]=public.current_school_id()::text
 and (storage.foldername(name))[2]=auth.uid()::text and public.current_app_role() in ('teacher','admin','vice_principal'));
drop policy if exists exam_source_teacher_read on storage.objects;
create policy exam_source_teacher_read on storage.objects for select to authenticated
using(bucket_id='exam-source-files' and (storage.foldername(name))[1]=public.current_school_id()::text
 and ((storage.foldername(name))[2]=auth.uid()::text or public.current_app_role() in ('admin','vice_principal','academic_supervisor')));
