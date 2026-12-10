alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
check (role = any (array['admin','vice_principal','secretary','academic_supervisor','registrar','teacher','student','parent']::text[]));

create table if not exists public.school_invitations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  token_hash text not null unique,
  role text not null check (role in ('teacher','vice_principal','secretary','academic_supervisor','registrar','student','parent')),
  class_id uuid references public.classes(id) on delete set null,
  grade_level text,
  academic_track text,
  email_restriction text,
  permissions jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.profiles(id) on delete restrict,
  expires_at timestamptz not null,
  max_uses integer not null default 1 check (max_uses between 1 and 500),
  uses_count integer not null default 0 check (uses_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (role <> 'student' or class_id is not null)
);
create index if not exists school_invitations_school_created_idx
  on public.school_invitations(school_id, created_at desc);
create index if not exists school_invitations_active_idx
  on public.school_invitations(token_hash, expires_at)
  where revoked_at is null;
alter table public.school_invitations enable row level security;
revoke all on public.school_invitations from anon, authenticated;
grant all on public.school_invitations to service_role;
