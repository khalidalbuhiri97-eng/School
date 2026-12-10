-- Enforce grade approval permissions in the database.
drop policy if exists grade_records_update_staff on public.grade_records;
revoke update on public.grade_records from authenticated;
create or replace function public.approve_grade_record(p_grade_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_grade public.grade_records%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required';end if;
 select * into v_grade from public.grade_records where id=p_grade_id for update;
 if not found or v_grade.school_id<>public.current_school_id() then raise exception 'Grade record not found';end if;
 if v_grade.approved_at is not null then return jsonb_build_object('approved',true,'already_approved',true);end if;
 if not (public.current_app_role() in ('admin','vice_principal','academic_supervisor') or public.has_school_permission('approve_grades')) then
  raise exception 'You are not authorized to approve grades';
 end if;
 if public.current_app_role()='teacher' and v_grade.entered_by=auth.uid() then raise exception 'A teacher cannot approve their own submitted grade';end if;
 update public.grade_records set approved_by=auth.uid(),approved_at=now() where id=p_grade_id;
 insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id)
 values(v_grade.school_id,v_grade.student_id,'تم اعتماد درجة تقييم','تم اعتماد درجة '||v_grade.assessment_name||' وأضيفت إلى مجموع المقرر.','grade','grade_records',p_grade_id);
 return jsonb_build_object('approved',true);
end;$$;
revoke all on function public.approve_grade_record(uuid) from public,anon;
grant execute on function public.approve_grade_record(uuid) to authenticated;
