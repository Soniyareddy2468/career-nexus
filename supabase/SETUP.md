# CareerNexus — Supabase setup

CareerNexus uses GitHub Pages for the frontend and Supabase Auth, Postgres and Row Level Security for account and placement data.

## 1. Database setup

Run these files in the Supabase SQL Editor in this order:

1. `supabase/schema.sql` — creates the database tables, signup trigger and base Row Level Security policies. Run once.
2. `supabase/portal_permissions.sql` — adds recruiter applicant visibility, staff permissions and notifications. Safe to rerun.
3. `supabase/migrations/20261217_production_hardening.sql` — adds missing staff permissions and automatic notifications. Safe to rerun.\n4. `supabase/migrations/20261218_operational_readiness.sql` — adds active-backlog eligibility, application audit history, secure assessment submissions and approved-company publishing checks. Safe to rerun.

Do not disable Row Level Security on public tables.

## 2. Authentication and email limits

1. In Supabase **Authentication → Providers → Email**, enable Email sign-in.
2. In **Authentication → URL Configuration**, set the Site URL to `https://soniyareddy2468.github.io/career-nexus/` and add that URL (and the password-reset redirect URL) to the allowed redirect URLs.
3. The default Supabase email sender has strict rate limits. Configure a custom SMTP provider under **Authentication → SMTP Settings** before inviting many students or using password reset.
4. If the email limit has already been reached, stop retrying signups. Wait for the limit to reset or configure SMTP.

## 3. First administrator and staff roles

Public signup intentionally creates student accounts only. After the intended staff member has signed up and their identity has been verified, assign their role in Supabase SQL Editor:

```sql
update public.profiles set role = 'admin'
where email = 'verified-admin@example.com';

update public.profiles set role = 'placement_officer'
where email = 'verified-officer@example.com';

update public.profiles set role = 'recruiter'
where email = 'verified-recruiter@example.com';
```

Replace the example emails with real, verified account emails. Run role assignments only from the trusted Supabase SQL Editor. Never expose a service-role key in browser code.

## 4. Recruiter onboarding

1. Assign the verified account the `recruiter` role.
2. The recruiter signs in and registers their company.
3. A Super Admin reviews and approves/rejects the pending company.
4. After approval, the recruiter can publish jobs and internships.
5. Students can browse published jobs and apply once per job.
6. Recruiters can review applicants for their own company jobs and update application statuses.
7. Assessment assignment, interview scheduling, new applications and application status changes create in-app notifications.

## 5. Deploy

The frontend is hosted on GitHub Pages. Commits to the configured Pages branch publish after the Pages deployment finishes.

- Website: https://soniyareddy2468.github.io/career-nexus/
- Repository: https://github.com/Soniyareddy2468/career-nexus

## 6. Verification checklist

Use separate test accounts for student, recruiter, placement officer and admin:

- Student signup creates a `student` profile.
- Student login opens the student dashboard.
- Recruiter login opens the recruiter portal.
- Placement officer/admin login opens the staff portal with permissions based on the database role.
- Recruiter can register a company; it starts as pending.
- Admin can see and approve/reject pending companies.
- Recruiter can publish jobs only for an approved company.
- Student can apply to a published job only once.
- Recruiter can see applicants for its own company jobs, not other companies.
- Placement staff can view student records and review applications.
- New applications, status changes, assessments and interviews generate notifications.

## Important limitations

NexusAI currently provides guided, rule-based career assistance; it is not a hosted generative AI service. Resume generation is a browser-based document utility and the skill-gap analyzer compares profile skills against transparent role checklists; neither is an accredited ATS score or hiring prediction. The landing page does not publish fabricated placement statistics.

The project files are updated in GitHub, but a live end-to-end test against your Supabase account still requires you to run the SQL migrations, configure email delivery and test with the four account roles.
