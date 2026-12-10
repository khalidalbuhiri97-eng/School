-- Global platform identity and public contact settings.
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  description text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from public, anon, authenticated;
grant select on public.platform_settings to anon, authenticated;
grant all on public.platform_settings to service_role;
drop policy if exists platform_settings_public_read on public.platform_settings;
create policy platform_settings_public_read on public.platform_settings
for select to anon, authenticated
using (key in ('platform_name','support_email','support_phone','announcement_banner'));

insert into public.platform_settings(key,value,description) values
 ('platform_name','"منصة التعليم"'::jsonb,'اسم المنصة المعروض للمستخدمين'),
 ('support_email','""'::jsonb,'بريد الدعم الفني'),
 ('support_phone','""'::jsonb,'هاتف الدعم الفني'),
 ('announcement_banner','""'::jsonb,'رسالة عامة تظهر في صفحة الدخول')
on conflict (key) do nothing;