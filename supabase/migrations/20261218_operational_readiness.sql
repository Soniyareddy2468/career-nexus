-- CareerNexus operational readiness migration
-- Run after schema.sql, portal_permissions.sql and 20261217_production_hardening.sql.
-- Safe to rerun. Does not delete existing user or placement data.

alter table public.profiles
  add column if not exists active_backlogs integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_active_backlogs_nonnegative'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_active_backlogs_nonnegative
      check (active_backlogs is null or active_backlogs >= 0);
  end if;
end $$;

alter table public.jobs
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_jobs_company_status on public.jobs(company_id, status);
create index if not exists idx_assessments_student_due on public.assessments(student_user_id, due_at);
create index if not exists idx_interviews_scheduled on public.interviews(scheduled_at, status);

-- A student cannot rewrite the identity or job attached to an existing application.
create or replace function public.protect_application_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.student_user_id is distinct from old.student_user_id
     or new.job_id is distinct from old.job_id
     or new.applied_at is distinct from old.applied_at then
    raise exception 'Application ownership, job and submission date cannot be changed.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_application_identity_trigger on public.applications;
create trigger protect_application_identity_trigger
before update on public.applications
for each row execute function public.protect_application_identity();

-- Immutable application history for audit and dispute resolution.
create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  old_status text,
  new_status text not null,
  event_note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_application_events_application
  on public.application_events(application_id, created_at desc);
alter table public.application_events enable row level security;
revoke all on table public.application_events from anon, authenticated;
grant select on table public.application_events to authenticated;

drop policy if exists "read relevant application events" on public.application_events;
create policy "read relevant application events" on public.application_events
for select to authenticated
using (
  exists (
    select 1 from public.applications a
    where a.id = application_id
      and (
        a.student_user_id = (select auth.uid())
        or exists (
          select 1 from public.jobs j
          join public.companies c on c.id = j.company_id
          where j.id = a.job_id and c.owner_user_id = (select auth.uid())
        )
      )
  )
  or public.current_user_role() in ('placement_officer','admin')
);

create or replace function public.record_application_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.application_events(application_id, actor_user_id, old_status, new_status, event_note)
    values(new.id, auth.uid(), null, new.status, 'Application submitted');
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into public.application_events(application_id, actor_user_id, old_status, new_status, event_note)
    values(new.id, auth.uid(), old.status, new.status, 'Application status changed');
  end if;
  return new;
end;
$$;
revoke execute on function public.record_application_event() from public, anon, authenticated;

drop trigger if exists application_event_insert on public.applications;
create trigger application_event_insert
after insert on public.applications
for each row execute function public.record_application_event();

drop trigger if exists application_event_status_update on public.applications;
create trigger application_event_status_update
after update of status on public.applications
for each row execute function public.record_application_event();

-- Assessment submissions are separate from the recruiter-owned assessment definition.
create table if not exists public.assessment_submissions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  submission_url text not null,
  notes text,
  submitted_at timestamptz not null default now(),
  unique(assessment_id, student_user_id)
);
create index if not exists idx_assessment_submissions_student
  on public.assessment_submissions(student_user_id, submitted_at desc);
alter table public.assessment_submissions enable row level security;

drop policy if exists "read relevant assessment submissions" on public.assessment_submissions;
create policy "read relevant assessment submissions" on public.assessment_submissions
for select to authenticated
using (
  student_user_id = (select auth.uid())
  or exists (
    select 1 from public.assessments x
    join public.jobs j on j.id = x.job_id
    join public.companies c on c.id = j.company_id
    where x.id = assessment_id and c.owner_user_id = (select auth.uid())
  )
  or public.current_user_role() in ('placement_officer','admin')
);

drop policy if exists "student submits own assigned assessment" on public.assessment_submissions;
create policy "student submits own assigned assessment" on public.assessment_submissions
for insert to authenticated
with check (
  student_user_id = (select auth.uid())
  and public.current_user_role() = 'student'
  and exists (
    select 1 from public.assessments x
    where x.id = assessment_id
      and x.student_user_id = (select auth.uid())
      and (x.due_at is null or x.due_at >= now())
      and x.status in ('assigned','in_progress')
  )
);

-- A submission is final and cannot be overwritten from the browser.
revoke update, delete on public.assessment_submissions from anon, authenticated;

create or replace function public.mark_assessment_submitted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.assessments
  set status = 'completed'
  where id = new.assessment_id and student_user_id = new.student_user_id;
  return new;
end;
$$;
revoke execute on function public.mark_assessment_submitted() from public, anon, authenticated;

drop trigger if exists mark_assessment_submitted_trigger on public.assessment_submissions;
create trigger mark_assessment_submitted_trigger
after insert on public.assessment_submissions
for each row execute function public.mark_assessment_submitted();


-- Do not allow a recruiter to publish jobs for an unapproved company.
create or replace function public.guard_job_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and not exists (
    select 1 from public.companies c
    where c.id = new.company_id and c.verification_status = 'approved'
  ) then
    raise exception 'A company must be approved before its jobs can be published.';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_job_publication() from public, anon, authenticated;

drop trigger if exists guard_job_publication_trigger on public.jobs;
create trigger guard_job_publication_trigger
before insert or update of status, company_id on public.jobs
for each row execute function public.guard_job_publication();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'jobs_max_backlogs_nonnegative'
      and conrelid = 'public.jobs'::regclass
  ) then
    alter table public.jobs
      add constraint jobs_max_backlogs_nonnegative check (max_backlogs >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'jobs_min_cgpa_valid'
      and conrelid = 'public.jobs'::regclass
  ) then
    alter table public.jobs
      add constraint jobs_min_cgpa_valid check (min_cgpa is null or (min_cgpa >= 0 and min_cgpa <= 10));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'jobs_salary_range_valid'
      and conrelid = 'public.jobs'::regclass
  ) then
    alter table public.jobs
      add constraint jobs_salary_range_valid check (
        (salary_min is null or salary_min >= 0)
        and (salary_max is null or salary_max >= 0)
        and (salary_min is null or salary_max is null or salary_min <= salary_max)
      );
  end if;
end $$;

revoke all on table public.assessment_submissions from anon;
grant select, insert on table public.assessment_submissions to authenticated;

-- Keep job modification timestamps current.
create or replace function public.touch_job_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists touch_job_updated_at_trigger on public.jobs;
create trigger touch_job_updated_at_trigger
before update on public.jobs
for each row execute function public.touch_job_updated_at();
