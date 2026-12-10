-- Reject malformed and null MCQ selections at the trusted grading boundary.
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
 if not exists(select 1 from public.class_enrollments ce where ce.school_id=v_quiz.school_id and ce.class_id=v_quiz.class_id and ce.student_id=auth.uid()) then raise exception 'Student is not enrolled in this class'; end if;
 if now()>v_attempt.started_at+make_interval(mins=>v_quiz.duration_minutes)+interval '60 seconds' then raise exception 'Exam time has expired'; end if;
 if jsonb_typeof(p_answers)<>'array' then raise exception 'Answers must be an array'; end if;
 delete from public.quiz_responses where attempt_id=p_attempt_id;
 for v_answer in select value from jsonb_array_elements(p_answers) loop
  v_question_id:=(v_answer->>'question_id')::uuid; v_selected:=(v_answer->>'selected_option')::integer;
  if v_selected is null or v_selected< -1 or v_selected>3 then raise exception 'Invalid answer option'; end if;
  select ak.correct_option_index,qq.points into v_correct,v_points from public.quiz_questions qq
   join public.quiz_answer_keys ak on ak.question_id=qq.id where qq.id=v_question_id and qq.quiz_id=v_quiz.id;
  if not found then raise exception 'Question does not belong to this quiz'; end if;
  insert into public.quiz_responses(attempt_id,question_id,selected_option_index,is_correct,points_awarded,answered_at)
   values(p_attempt_id,v_question_id,v_selected,v_selected>=0 and v_selected=v_correct,case when v_selected>=0 and v_selected=v_correct then v_points else 0 end,now());
 end loop;
 select coalesce(sum(points),0) into v_total from public.quiz_questions where quiz_id=v_quiz.id;
 select coalesce(sum(points_awarded),0) into v_score from public.quiz_responses where attempt_id=p_attempt_id;
 update public.quiz_attempts set submitted_at=now(),score=case when v_total>0 then round((v_score/v_total)*100,2) else 0 end,
  auto_score=case when v_total>0 then round((v_score/v_total)*100,2) else 0 end,total_points=v_total,
  time_spent_seconds=greatest(0,least(coalesce(p_time_spent_seconds,0),v_quiz.duration_minutes*60)),status='submitted',review_status='pending'
  where id=p_attempt_id;
 return jsonb_build_object('submitted',true,'review_status','pending','message','تم تسليم الاختبار وهو بانتظار مراجعة المعلم');
end; $$;
revoke all on function public.submit_quiz_attempt(uuid,jsonb,integer) from public,anon;
grant execute on function public.submit_quiz_attempt(uuid,jsonb,integer) to authenticated;