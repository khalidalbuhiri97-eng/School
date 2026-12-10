alter table public.schools
  add column if not exists is_listed boolean not null default false,
  add column if not exists public_description text,
  add column if not exists city text,
  add column if not exists website text;
create index if not exists schools_public_directory_idx on public.schools(is_listed,name) where is_active=true;
drop policy if exists schools_public_directory_read on public.schools;
create policy schools_public_directory_read on public.schools for select to authenticated using(is_active=true and is_listed=true);
drop policy if exists conversations_create_same_school on public.conversations;
create policy conversations_create_same_school on public.conversations for insert to authenticated with check(school_id=public.current_school_id() and created_by=auth.uid());
drop policy if exists conversation_members_add_by_creator on public.conversation_members;
create policy conversation_members_add_by_creator on public.conversation_members for insert to authenticated with check(
 exists(select 1 from public.conversations c join public.profiles p on p.id=conversation_members.user_id where c.id=conversation_members.conversation_id and c.created_by=auth.uid() and p.school_id=c.school_id and p.is_active=true and coalesce(p.is_suspended,false)=false)
);
drop policy if exists lessons_staff_insert on public.lessons;
create policy lessons_staff_insert on public.lessons for insert to authenticated with check(school_id=public.current_school_id() and teacher_id=auth.uid() and (public.current_app_role() in ('admin','teacher') or public.has_school_permission('manage_lessons')));
drop policy if exists lessons_staff_update on public.lessons;
create policy lessons_staff_update on public.lessons for update to authenticated using(school_id=public.current_school_id() and (public.current_app_role() in ('admin','teacher') or public.has_school_permission('manage_lessons'))) with check(school_id=public.current_school_id());
create table if not exists public.school_contact_requests(
 id uuid primary key default gen_random_uuid(),
 from_school_id uuid not null references public.schools(id) on delete cascade,
 to_school_id uuid not null references public.schools(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade,
 subject text not null,message text not null,response text,
 status text not null default 'new' check(status in ('new','read','replied','closed')),
 responded_by uuid references public.profiles(id) on delete set null,responded_at timestamptz,
 created_at timestamptz not null default now(),check(from_school_id<>to_school_id),
 check(length(trim(subject)) between 3 and 160),check(length(trim(message)) between 5 and 5000)
);
create index if not exists school_contact_inbox_idx on public.school_contact_requests(to_school_id,status,created_at desc);
create index if not exists school_contact_sender_idx on public.school_contact_requests(sender_id,created_at desc);
alter table public.school_contact_requests enable row level security;
create policy school_contact_sender_read on public.school_contact_requests for select to authenticated using(sender_id=auth.uid());
create policy school_contact_sender_insert on public.school_contact_requests for insert to authenticated with check(sender_id=auth.uid() and from_school_id=public.current_school_id() and exists(select 1 from public.schools s where s.id=to_school_id and s.is_active and s.is_listed));
create policy school_contact_recipient_read on public.school_contact_requests for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.school_id=to_school_id and p.role='admin'));
create policy school_contact_recipient_update on public.school_contact_requests for update to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.school_id=to_school_id and p.role='admin')) with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.school_id=to_school_id and p.role='admin'));
create or replace function public.notify_conversation_message() returns trigger language plpgsql security definer set search_path='' as $$
declare v_school uuid; v_sender text;
begin
 select c.school_id into v_school from public.conversations c where c.id=new.conversation_id;
 select p.full_name into v_sender from public.profiles p where p.id=new.sender_id;
 insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id)
 select v_school,cm.user_id,'رسالة جديدة',coalesce(v_sender,'عضو المدرسة')||': '||left(new.body,180),'message','conversations',new.conversation_id
 from public.conversation_members cm where cm.conversation_id=new.conversation_id and cm.user_id<>new.sender_id;
 return new;
end;$$;
drop trigger if exists messages_notify_members on public.messages;
create trigger messages_notify_members after insert on public.messages for each row execute function public.notify_conversation_message();
create or replace function public.notify_published_lesson() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.is_published=true and (tg_op='INSERT' or coalesce(old.is_published,false)=false) then
  insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id)
  select new.school_id,ce.student_id,'محاضرة جديدة: '||new.title,'أضاف المعلم محاضرة جديدة إلى مقررك. افتح قسم الدروس لمشاهدتها.','lesson','lessons',new.id
  from public.class_enrollments ce where ce.school_id=new.school_id and ce.class_id=new.class_id;
 end if;return new;
end;$$;
drop trigger if exists lessons_notify_students on public.lessons;
create trigger lessons_notify_students after insert or update of is_published on public.lessons for each row execute function public.notify_published_lesson();
create or replace function public.search_school_directory(p_query text default null)
returns table(school_id uuid,school_name text,city text,address text,website text,description text,class_count bigint,student_count bigint)
language sql stable security definer set search_path='' as $$
 select s.id,s.name,s.city,s.address,s.website,s.public_description,
 (select count(*) from public.classes c where c.school_id=s.id and c.is_active=true),
 (select count(*) from public.profiles p where p.school_id=s.id and p.role='student' and p.is_active=true and coalesce(p.is_suspended,false)=false)
 from public.schools s where s.is_active=true and s.is_listed=true
 and (p_query is null or trim(p_query)='' or s.name ilike '%'||trim(p_query)||'%' or coalesce(s.city,'') ilike '%'||trim(p_query)||'%')
 order by s.name limit 100;$$;
revoke all on function public.search_school_directory(text) from public;
grant execute on function public.search_school_directory(text) to authenticated;
create or replace function public.set_school_directory_visibility(p_is_listed boolean,p_description text default null,p_city text default null,p_website text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_school uuid;
begin
 select p.school_id into v_school from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_active=true and coalesce(p.is_suspended,false)=false;
 if v_school is null then raise exception 'صلاحية مدير المدرسة مطلوبة';end if;
 update public.schools set is_listed=p_is_listed,public_description=nullif(trim(p_description),''),city=nullif(trim(p_city),''),website=nullif(trim(p_website),''),updated_at=now() where id=v_school;
end;$$;
revoke all on function public.set_school_directory_visibility(boolean,text,text,text) from public;
grant execute on function public.set_school_directory_visibility(boolean,text,text,text) to authenticated;
create or replace function public.list_school_contacts()
returns table(user_id uuid,full_name text,role text,grade_level text) language sql stable security definer set search_path='' as $$
 select p.id,p.full_name,p.role,p.grade_level from public.profiles p
 where p.school_id=public.current_school_id() and p.id<>auth.uid() and p.is_active=true and coalesce(p.is_suspended,false)=false
 order by p.full_name limit 500;$$;
revoke all on function public.list_school_contacts() from public;
grant execute on function public.list_school_contacts() to authenticated;
create or replace function public.update_school_profile(p_name text,p_address text,p_phone text,p_email text,p_logo_path text)
returns void language plpgsql security definer set search_path='' as $$
declare v_school uuid;
begin
 select p.school_id into v_school from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_active=true and coalesce(p.is_suspended,false)=false;
 if v_school is null then raise exception 'صلاحية مدير المدرسة مطلوبة';end if;
 if length(trim(coalesce(p_name,'')))<3 then raise exception 'اسم المدرسة غير صالح';end if;
 update public.schools set name=trim(p_name),address=nullif(trim(p_address),''),phone=nullif(trim(p_phone),''),email=nullif(trim(p_email),''),logo_path=nullif(trim(p_logo_path),''),updated_at=now() where id=v_school;
end;$$;
revoke all on function public.update_school_profile(text,text,text,text,text) from public;
grant execute on function public.update_school_profile(text,text,text,text,text) to authenticated;

drop policy if exists lessons_read_school on public.lessons;
create policy lessons_read_school on public.lessons for select to authenticated using (
 school_id=public.current_school_id() and (
 public.current_app_role() in ('admin','teacher','vice_principal','academic_supervisor','registrar','secretary')
 or public.has_school_permission('manage_lessons')
 or (is_published=true and class_id is not null and exists(select 1 from public.class_enrollments ce where ce.school_id=lessons.school_id and ce.class_id=lessons.class_id and ce.student_id=auth.uid()))
 )
);

drop policy if exists lessons_staff_insert on public.lessons;
create policy lessons_staff_insert on public.lessons for insert to authenticated with check (
 school_id=public.current_school_id() and teacher_id=auth.uid()
 and (public.current_app_role()='admin' or public.has_school_permission('manage_lessons')
 or (public.current_app_role()='teacher' and exists(select 1 from public.teacher_assignments ta where ta.school_id=lessons.school_id and ta.teacher_id=auth.uid() and ta.class_id=lessons.class_id and (lessons.subject_id is null or ta.subject_id=lessons.subject_id)))
);
drop policy if exists lessons_staff_update on public.lessons;
create policy lessons_staff_update on public.lessons for update to authenticated using (
 school_id=public.current_school_id() and (public.current_app_role()='admin' or public.has_school_permission('manage_lessons') or teacher_id=auth.uid())
) with check(school_id=public.current_school_id());

create or replace function public.notify_school_contact_request() returns trigger language plpgsql security definer set search_path='' as $$
declare v_manager uuid; v_school_name text;
begin
 if tg_op='INSERT' then
  select p.id into v_manager from public.profiles p where p.school_id=new.to_school_id and p.role='admin' and p.is_active=true and coalesce(p.is_suspended,false)=false limit 1;
  select s.name into v_school_name from public.schools s where s.id=new.from_school_id;
  if v_manager is not null then insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id) values(new.to_school_id,v_manager,'رسالة من مدرسة أخرى',coalesce(v_school_name,'مدرسة')||': '||new.subject,'school_contact','school_contact_requests',new.id);end if;
 elsif tg_op='UPDATE' and new.response is distinct from old.response and new.response is not null then
  insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id) values(new.from_school_id,new.sender_id,'رد من إدارة المدرسة',left(new.response,240),'school_contact_reply','school_contact_requests',new.id);
 end if;return new;
end;$$;
drop trigger if exists school_contact_notify on public.school_contact_requests;
create trigger school_contact_notify after insert or update of response on public.school_contact_requests for each row execute function public.notify_school_contact_request();
do $$ begin if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='school_contact_requests') then alter publication supabase_realtime add table public.school_contact_requests; end if; end$$;

drop policy if exists profiles_admin_read_school on public.profiles;
create policy profiles_admin_read_school on public.profiles for select to authenticated using (
 school_id=public.current_school_id() and (public.current_app_role()='admin' or public.has_school_permission('manage_staff') or public.has_school_permission('manage_students') or public.has_school_permission('view_students'))
);
drop policy if exists attendance_records_read_scoped on public.attendance_records;
create policy attendance_records_read_scoped on public.attendance_records for select to authenticated using (
 school_id=public.current_school_id() and (
 public.current_app_role() in ('admin','vice_principal','secretary','academic_supervisor','registrar','teacher')
 or public.has_school_permission('view_attendance') or student_id=auth.uid()
 or exists(select 1 from public.student_guardians sg where sg.school_id=attendance_records.school_id and sg.student_id=attendance_records.student_id and sg.guardian_id=auth.uid() and sg.can_view_attendance)
 )
);
create or replace function public.set_school_directory_visibility(p_is_listed boolean,p_description text default null,p_city text default null,p_website text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_school uuid;
begin
 select p.school_id into v_school from public.profiles p where p.id=auth.uid() and p.is_active=true and coalesce(p.is_suspended,false)=false and (p.role='admin' or public.has_school_permission('manage_school_profile'));
 if v_school is null then raise exception 'صلاحية تخصيص المدرسة مطلوبة';end if;
 update public.schools set is_listed=p_is_listed,public_description=nullif(trim(p_description),''),city=nullif(trim(p_city),''),website=nullif(trim(p_website),''),updated_at=now() where id=v_school;
end;$$;
revoke all on function public.set_school_directory_visibility(boolean,text,text,text) from public;
grant execute on function public.set_school_directory_visibility(boolean,text,text,text) to authenticated;
create or replace function public.update_school_profile(p_name text,p_address text,p_phone text,p_email text,p_logo_path text)
returns void language plpgsql security definer set search_path='' as $$
declare v_school uuid;
begin
 select p.school_id into v_school from public.profiles p where p.id=auth.uid() and p.is_active=true and coalesce(p.is_suspended,false)=false and (p.role='admin' or public.has_school_permission('manage_school_profile'));
 if v_school is null then raise exception 'صلاحية تخصيص المدرسة مطلوبة';end if;
 if length(trim(coalesce(p_name,'')))<3 then raise exception 'اسم المدرسة غير صالح';end if;
 update public.schools set name=trim(p_name),address=nullif(trim(p_address),''),phone=nullif(trim(p_phone),''),email=nullif(trim(p_email),''),logo_path=nullif(trim(p_logo_path),''),updated_at=now() where id=v_school;
end;$$;
revoke all on function public.update_school_profile(text,text,text,text,text) from public;
grant execute on function public.update_school_profile(text,text,text,text,text) to authenticated;

create or replace function public.update_own_profile(p_full_name text,p_phone text default null,p_avatar_path text default null,p_grade_level text default null,p_academic_track text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'يجب تسجيل الدخول';end if;
 if length(trim(coalesce(p_full_name,'')))<3 then raise exception 'الاسم يجب أن يتكون من ثلاثة أحرف على الأقل';end if;
 update public.profiles set full_name=trim(p_full_name),phone=nullif(trim(p_phone),''),avatar_path=nullif(trim(p_avatar_path),''),
 grade_level=case when role='student' then nullif(trim(p_grade_level),'') else grade_level end,
 academic_track=case when role='student' then nullif(trim(p_academic_track),'') else academic_track end,updated_at=now() where id=auth.uid();
end;$$;
revoke all on function public.update_own_profile(text,text,text,text,text) from public;
grant execute on function public.update_own_profile(text,text,text,text,text) to authenticated;

create or replace function public.protect_profile_authority_fields() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid()=old.id and coalesce(auth.role(),'')<>'service_role' then
  if new.role is distinct from old.role or new.school_id is distinct from old.school_id
   or new.is_active is distinct from old.is_active or new.is_suspended is distinct from old.is_suspended
   or new.suspended_until is distinct from old.suspended_until or new.suspension_reason is distinct from old.suspension_reason then
   raise exception 'لا يمكن تعديل الدور أو حالة الحساب أو المدرسة من إعدادات الملف الشخصي';
  end if;
 end if;return new;
end;$$;
drop trigger if exists protect_profile_authority_fields on public.profiles;
create trigger protect_profile_authority_fields before update on public.profiles for each row execute function public.protect_profile_authority_fields();

revoke all on function public.list_school_contacts() from public,anon;
grant execute on function public.list_school_contacts() to authenticated;
revoke all on function public.search_school_directory(text) from public,anon;
grant execute on function public.search_school_directory(text) to authenticated;
revoke all on function public.set_school_directory_visibility(boolean,text,text,text) from public,anon;
grant execute on function public.set_school_directory_visibility(boolean,text,text,text) to authenticated;
revoke all on function public.update_school_profile(text,text,text,text,text) from public,anon;
grant execute on function public.update_school_profile(text,text,text,text,text) to authenticated;
revoke all on function public.update_own_profile(text,text,text,text,text) from public,anon;
grant execute on function public.update_own_profile(text,text,text,text,text) to authenticated;
revoke all on function public.notify_conversation_message() from public,anon,authenticated;
revoke all on function public.notify_published_lesson() from public,anon,authenticated;
revoke all on function public.notify_school_contact_request() from public,anon,authenticated;
revoke all on function public.protect_profile_authority_fields() from public,anon,authenticated;

drop function if exists public.search_school_directory(text);
create function public.search_school_directory(p_query text default null)
returns table(school_id uuid,school_name text,logo_path text,city text,address text,website text,description text,class_count bigint,student_count bigint,academic_average numeric,attendance_rate numeric)
language sql stable security definer set search_path='' as $$
 select s.id,s.name,s.logo_path,s.city,s.address,s.website,s.public_description,
 (select count(*) from public.classes c where c.school_id=s.id and c.is_active=true),
 (select count(*) from public.profiles p where p.school_id=s.id and p.role='student' and p.is_active=true and coalesce(p.is_suspended,false)=false),
 (select round(avg(case when gr.max_score>0 then gr.score/gr.max_score*100 end),1) from public.grade_records gr where gr.school_id=s.id and gr.approved_at is not null),
 (select round(100.0*count(*) filter(where ar.status='present')/nullif(count(*),0),1) from public.attendance_records ar where ar.school_id=s.id)
 from public.schools s where s.is_active=true and s.is_listed=true
 and (p_query is null or trim(p_query)='' or s.name ilike '%'||trim(p_query)||'%' or coalesce(s.city,'') ilike '%'||trim(p_query)||'%')
 order by s.name limit 100;
$$;
revoke all on function public.search_school_directory(text) from public,anon;
grant execute on function public.search_school_directory(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('school-logos','school-logos',true,5242880,array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists school_logo_upload on storage.objects;
create policy school_logo_upload on storage.objects for insert to authenticated with check(bucket_id='school-logos' and (storage.foldername(name))[1]=(public.current_school_id())::text and (public.current_app_role()='admin' or public.has_school_permission('manage_school_profile')));
drop policy if exists school_logo_update on storage.objects;
create policy school_logo_update on storage.objects for update to authenticated using(bucket_id='school-logos' and (storage.foldername(name))[1]=(public.current_school_id())::text and (public.current_app_role()='admin' or public.has_school_permission('manage_school_profile'))) with check(bucket_id='school-logos' and (storage.foldername(name))[1]=(public.current_school_id())::text and (public.current_app_role()='admin' or public.has_school_permission('manage_school_profile')));
drop policy if exists school_logo_delete on storage.objects;
create policy school_logo_delete on storage.objects for delete to authenticated using(bucket_id='school-logos' and (storage.foldername(name))[1]=(public.current_school_id())::text and (public.current_app_role()='admin' or public.has_school_permission('manage_school_profile')));

drop policy if exists profiles_admin_read_school on public.profiles;
create policy profiles_admin_read_school on public.profiles for select to authenticated using (
 school_id=public.current_school_id() and (public.current_app_role()='admin' or public.has_school_permission('manage_staff') or public.has_school_permission('manage_students') or public.has_school_permission('view_students') or public.has_school_permission('manage_attendance') or public.has_school_permission('view_attendance'))
);

create or replace function public.update_own_profile(p_full_name text,p_phone text default null,p_avatar_path text default null,p_grade_level text default null,p_academic_track text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'يجب تسجيل الدخول';end if;
 if length(trim(coalesce(p_full_name,'')))<3 then raise exception 'الاسم يجب أن يتكون من ثلاثة أحرف على الأقل';end if;
 update public.profiles set full_name=trim(p_full_name),phone=nullif(trim(p_phone),''),avatar_path=nullif(trim(p_avatar_path),''),updated_at=now() where id=auth.uid();
end;$$;
revoke all on function public.update_own_profile(text,text,text,text,text) from public,anon;
grant execute on function public.update_own_profile(text,text,text,text,text) to authenticated;

alter table public.school_contact_requests add column if not exists from_school_name text;
create or replace function public.notify_school_contact_request() returns trigger language plpgsql security definer set search_path='' as $$
declare v_manager uuid; v_school_name text;
begin
 if tg_op='INSERT' then
  select p.id into v_manager from public.profiles p where p.school_id=new.to_school_id and p.role='admin' and p.is_active=true and coalesce(p.is_suspended,false)=false limit 1;
  select s.name into v_school_name from public.schools s where s.id=new.from_school_id;
  update public.school_contact_requests set from_school_name=v_school_name where id=new.id;
  if v_manager is not null then insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id) values(new.to_school_id,v_manager,'رسالة من مدرسة أخرى',coalesce(v_school_name,'مدرسة')||': '||new.subject,'school_contact','school_contact_requests',new.id);end if;
 elsif tg_op='UPDATE' and new.response is distinct from old.response and new.response is not null then
  insert into public.notifications(school_id,user_id,title,body,notification_type,related_table,related_id) values(new.from_school_id,new.sender_id,'رد من إدارة المدرسة',left(new.response,240),'school_contact_reply','school_contact_requests',new.id);
 end if;return new;
end;$$;
revoke all on function public.notify_school_contact_request() from public,anon,authenticated;
