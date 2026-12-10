-- Central platform administration dashboard and guarded platform operations.
-- Security-definer functions validate platform_admins membership on every call.
create or replace function public.platform_dashboard_snapshot()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_result jsonb;
begin
 if v_uid is null or not exists(select 1 from public.platform_admins pa where pa.user_id=v_uid) then raise exception 'غير مصرح: هذه الخدمة لمسؤول منصة التعليم فقط.' using errcode='42501'; end if;
 select jsonb_build_object(
  'metrics',jsonb_build_object(
   'schools',(select count(*) from public.schools),'active_schools',(select count(*) from public.schools where is_active),'inactive_schools',(select count(*) from public.schools where not is_active),
   'users',(select count(*) from public.profiles),'active_users',(select count(*) from public.profiles where is_active and not is_suspended),'suspended_users',(select count(*) from public.profiles where is_suspended or not is_active),
   'students',(select count(*) from public.profiles where role='student'),'teachers',(select count(*) from public.profiles where role='teacher'),'school_admins',(select count(*) from public.profiles where role='admin'),
   'classes',(select count(*) from public.classes),'subjects',(select count(*) from public.subjects),'quizzes',(select count(*) from public.quizzes),'quiz_attempts',(select count(*) from public.quiz_attempts),
   'grade_records',(select count(*) from public.grade_records),'announcements',(select count(*) from public.announcements),'library_items',(select count(*) from public.learning_library_items),'timetable_entries',(select count(*) from public.class_schedules)),
  'schools',coalesce((select jsonb_agg(to_jsonb(sx) order by sx.created_at desc) from (
   select s.id,s.name,s.city,s.address,s.phone,s.email,s.is_active,s.is_listed,s.created_at,
    (select count(*) from public.profiles p where p.school_id=s.id) users_count,
    (select count(*) from public.profiles p where p.school_id=s.id and p.role='student') students_count,
    (select count(*) from public.profiles p where p.school_id=s.id and p.role='teacher') teachers_count,
    (select count(*) from public.classes c where c.school_id=s.id) classes_count from public.schools s) sx),'[]'::jsonb),
  'users',coalesce((select jsonb_agg(to_jsonb(ux) order by ux.created_at desc) from (
   select p.id,p.full_name,p.role,p.school_id,s.name school_name,p.phone,p.is_active,p.is_suspended,p.created_at from public.profiles p left join public.schools s on s.id=p.school_id order by p.created_at desc limit 200) ux),'[]'::jsonb),
  'recent_activity',coalesce((select jsonb_agg(to_jsonb(ax) order by ax.created_at desc) from (
   select a.id,a.action,a.entity_table,a.entity_id,a.metadata,a.created_at,p.full_name actor_name,s.name school_name from public.audit_logs a left join public.profiles p on p.id=a.actor_id left join public.schools s on s.id=a.school_id order by a.created_at desc limit 20) ax),'[]'::jsonb)
 ) into v_result; return v_result;
end; $$;

create or replace function public.platform_set_school_status(p_school_id uuid,p_is_active boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_uid uuid:=auth.uid(); v_school public.schools%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.platform_admins pa where pa.user_id=v_uid) then raise exception 'غير مصرح: هذه العملية لمسؤول المنصة فقط.' using errcode='42501'; end if;
 update public.schools set is_active=p_is_active,updated_at=now() where id=p_school_id returning * into v_school;
 if not found then raise exception 'المدرسة غير موجودة.' using errcode='P0002'; end if;
 insert into public.audit_logs(school_id,actor_id,action,entity_table,entity_id,metadata) values(v_school.id,v_uid,case when p_is_active then 'platform_school_activated' else 'platform_school_deactivated' end,'schools',v_school.id,jsonb_build_object('school_name',v_school.name,'is_active',p_is_active));
 return jsonb_build_object('id',v_school.id,'name',v_school.name,'is_active',v_school.is_active);
end; $$;

create or replace function public.platform_set_profile_status(p_user_id uuid,p_is_active boolean,p_is_suspended boolean,p_reason text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_uid uuid:=auth.uid(); v_profile public.profiles%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.platform_admins pa where pa.user_id=v_uid) then raise exception 'غير مصرح: هذه العملية لمسؤول المنصة فقط.' using errcode='42501'; end if;
 if p_user_id=v_uid then raise exception 'لا يمكنك تغيير حالة حسابك من هذه الشاشة.' using errcode='42501'; end if;
 if exists(select 1 from public.platform_admins pa where pa.user_id=p_user_id) then raise exception 'لا يمكن تعليق حساب مسؤول منصة من هذه الشاشة.' using errcode='42501'; end if;
 update public.profiles set is_active=p_is_active,is_suspended=p_is_suspended,suspension_reason=case when p_is_suspended then nullif(trim(coalesce(p_reason,'')),'') else null end,updated_at=now()
 where id=p_user_id returning * into v_profile;
 if not found then raise exception 'المستخدم غير موجود.' using errcode='P0002'; end if;
 insert into public.audit_logs(school_id,actor_id,action,entity_table,entity_id,metadata) values(v_profile.school_id,v_uid,'platform_user_status_changed','profiles',v_profile.id,jsonb_build_object('full_name',v_profile.full_name,'is_active',p_is_active,'is_suspended',p_is_suspended,'reason',p_reason));
 return jsonb_build_object('id',v_profile.id,'full_name',v_profile.full_name,'is_active',v_profile.is_active,'is_suspended',v_profile.is_suspended);
end; $$;

revoke all on function public.platform_dashboard_snapshot() from public,anon,authenticated;
revoke all on function public.platform_set_school_status(uuid,boolean) from public,anon,authenticated;
revoke all on function public.platform_set_profile_status(uuid,boolean,boolean,text) from public,anon,authenticated;
grant execute on function public.platform_dashboard_snapshot() to authenticated;
grant execute on function public.platform_set_school_status(uuid,boolean) to authenticated;
grant execute on function public.platform_set_profile_status(uuid,boolean,boolean,text) to authenticated;
