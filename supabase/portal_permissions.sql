-- CareerNexus portal permissions and in-app notifications
-- Run once in Supabase SQL Editor after schema.sql.

-- Administrators and placement officers need visibility into partner companies.
drop policy if exists "staff read all companies" on public.companies;
create policy "staff read all companies" on public.companies
for select to authenticated
using (public.current_user_role() in ('placement_officer','admin'));

-- Only administrators can approve/reject a company. The existing trigger enforces this too.
drop policy if exists "admin updates company verification" on public.companies;
create policy "admin updates company verification" on public.companies
for update to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

-- Recruiters may see only the student profiles attached to applications for their own jobs.
drop policy if exists "recruiter reads own applicants" on public.profiles;
create policy "recruiter reads own applicants" on public.profiles
for select to authenticated
using (
  exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    join public.companies c on c.id = j.company_id
    where a.student_user_id = profiles.id
      and c.owner_user_id = (select auth.uid())
  )
);

-- Recruiters and placement officers can create notifications only for users associated
-- with a job/application they are authorized to manage.
drop policy if exists "staff creates relevant notifications" on public.notifications;
create policy "staff creates relevant notifications" on public.notifications
for insert to authenticated
with check (
  public.current_user_role() in ('admin','placement_officer')
  or exists (
    select 1 from public.applications a
    join public.jobs j on j.id = a.job_id
    join public.companies c on c.id = j.company_id
    where a.student_user_id = notifications.user_id
      and c.owner_user_id = (select auth.uid())
  )
);

-- Notify students when their application status changes.
create or replace function public.notify_application_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  job_title text;
begin
  if new.status is distinct from old.status then
    select j.title into job_title from public.jobs j where j.id = new.job_id;
    insert into public.notifications(user_id,message)
    values(new.student_user_id, 'Your application for ' || coalesce(job_title,'a job') ||
      ' is now ' || replace(new.status,'_',' ') || '.');
  end if;
  return new;
end;
$$;

drop trigger if exists application_status_notification on public.applications;
create trigger application_status_notification
after update of status on public.applications
for each row execute procedure public.notify_application_status_change();

-- Notify students when an assessment is assigned.
create or replace function public.notify_assessment_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications(user_id,message)
  values(new.student_user_id, 'A new assessment has been assigned: ' || new.title || '.');
  return new;
end;
$$;

drop trigger if exists assessment_notification on public.assessments;
create trigger assessment_notification
after insert on public.assessments
for each row execute procedure public.notify_assessment_assigned();

-- Notify students when an interview is scheduled.
create or replace function public.notify_interview_scheduled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient uuid;
  role_title text;
begin
  select a.student_user_id, j.title into recipient, role_title
  from public.applications a join public.jobs j on j.id = a.job_id
  where a.id = new.application_id;
  if recipient is not null then
    insert into public.notifications(user_id,message)
    values(recipient, 'An interview for ' || coalesce(role_title,'your application') ||
      ' has been scheduled for ' || to_char(new.scheduled_at, 'DD Mon YYYY HH24:MI') || '.');
  end if;
  return new;
end;
$$;

drop trigger if exists interview_notification on public.interviews;
create trigger interview_notification
after insert on public.interviews
for each row execute procedure public.notify_interview_scheduled();

-- Allow trusted placement staff to assign assessments and schedule interviews too.
drop policy if exists "placement staff assigns assessments" on public.assessments;
create policy "placement staff assigns assessments" on public.assessments
for insert to authenticated
with check (public.current_user_role() in ('placement_officer','admin'));

drop policy if exists "placement staff schedules interviews" on public.interviews;
create policy "placement staff schedules interviews" on public.interviews
for insert to authenticated
with check (public.current_user_role() in ('placement_officer','admin'));
