# CareerNexus — Supabase setup

CareerNexus uses GitHub Pages for the frontend and Supabase Auth, Postgres and Row Level Security for account and placement data.

## 1. Database setup

1. Open the Supabase project SQL Editor.
2. Run the complete `supabase/schema.sql` file once.
3. Then run the complete `supabase/portal_permissions.sql` file. This second migration adds recruiter applicant visibility, administrator company approval permissions and automatic student notifications.
4. Keep Row Level Security enabled on all public tables.

## 2. Authentication

1. In Authentication → Providers → Email, enable Email sign-in.
2. Configure the Site URL and redirect URLs to include the deployed CareerNexus GitHub Pages URL.
3. Supabase's built-in email sender has strict rate limits. For real student signups, configure a custom SMTP provider in Supabase Authentication settings.
4. Do not repeatedly retry signup after an email rate-limit error.

## 3. First administrator and staff roles

New signups are always assigned the `student` role. Do not add a role selector to public signup.

After the intended staff member has signed up and their identity has been verified, assign the role in Supabase SQL Editor. Example:

```sql
update public.profiles
set role = 'admin'
where email = 'verified-admin@example.com';

-- Other trusted roles:
-- update public.profiles set role = 'placement_officer' where email = 'verified-officer@example.com';
-- update public.profiles set role = 'recruiter' where email = 'verified-recruiter@example.com';
```

Replace the example email with the verified account email. Run role assignments only from the trusted Supabase SQL Editor; public users cannot promote themselves.

## 4. Recruiter onboarding

1. Assign the verified user the `recruiter` role.
2. The recruiter signs in and registers their company.
3. A Super Admin reviews and approves the company.
4. After approval, the recruiter can publish jobs.
5. Students can browse published jobs and apply once per job.
6. Recruiters can review applicants for their own company jobs and update application statuses.
7. Status changes, assessment assignments and interview scheduling create student notifications when those database actions are performed.

## 5. Deployment

The frontend is deployed through GitHub Pages from the repository's configured Pages branch/folder. Changes committed to the default branch are published by GitHub Pages after its deployment finishes.

- Website: https://soniyareddy2468.github.io/career-nexus/
- Repository: https://github.com/Soniyareddy2468/career-nexus

## 6. Verification checklist

Test using separate student, recruiter, placement-officer and admin accounts:

- Student signup creates a profile with role `student`.
- Student sign-in opens the student dashboard.
- Recruiter sign-in opens the recruiter portal.
- Placement officer and admin sign-in open the same portal with permissions determined by their database role.
- Recruiter company registration creates a pending company.
- Admin can approve/reject pending companies.
- Recruiter can publish jobs only for an approved company.
- Student can apply once to a published job.
- Recruiter can view applicants only for their own jobs.
- Placement staff can review placement records.
- Student application status changes generate notifications.

## Important

The source code and SQL migrations are committed, but this project has not been authenticated and end-to-end tested against your live Supabase account from this chat. You must run the second SQL migration, configure email delivery, and test with the separate role accounts before using real student data. Never add a Supabase service-role key or database password to frontend files.
