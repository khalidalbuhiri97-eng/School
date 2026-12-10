drop policy if exists class_schedules_delete_admin on public.class_schedules;
create policy class_schedules_delete_admin on public.class_schedules
for delete to authenticated using (
  school_id = (select public.current_school_id())
  and (
    (select public.current_app_role()) in ('admin','vice_principal','academic_supervisor')
    or (select public.has_school_permission('manage_schedule'))
  )
);