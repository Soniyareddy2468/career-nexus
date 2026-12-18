# CareerNexus

**Connecting Students, Skills & Opportunities.**

CareerNexus is a campus placement management platform connecting students, recruiters and placement teams through one shared workflow.

## Current modules

- **Authentication:** Supabase email/password sign-in, student-only public signup, password reset and role-based redirects.
- **Student workspace:** Live student profile, published job/internship listings, eligibility matching, applications, assessments, interviews, notifications and profile completion.
- **Recruiter workspace:** Company registration, job publishing after company approval, applicant review, application status updates, CSV export, assessment assignment and interview scheduling.
- **Placement Officer workspace:** Student directory, placement pipeline, application review, assessments, interviews and analytics.
- **Super Admin workspace:** Company verification, partner company oversight and placement operations.
- **NexusAI:** Rule-based placement guidance demo.
- **Responsive frontend:** Desktop, tablet and mobile layouts.

## Operational readiness\n\n- No fabricated placement statistics or sample job vacancies are shown as live data.\n- Student navigation and job discovery use Supabase records only.\n- Academic eligibility includes active backlogs when the operational migration is applied.\n- Application status history is recorded in an audit table.\n- Assessment submissions are stored separately from assessment assignments and are final once submitted.\n- Role-based access relies on Supabase Auth and Row Level Security; verify with separate test accounts before onboarding real institutions.\n\n## Technology

- HTML, CSS and JavaScript
- Supabase Auth
- Supabase PostgreSQL
- Supabase Row Level Security (RLS)
- GitHub Pages

## Setup

Follow [Supabase setup instructions](supabase/SETUP.md). Run the SQL files in this order:

1. `supabase/schema.sql`
2. `supabase/portal_permissions.sql`
3. `supabase/migrations/20261217_production_hardening.sql`\n4. `supabase/migrations/20261218_operational_readiness.sql`

Then configure the Supabase Auth Site URL/redirect URLs and custom SMTP. Create verified staff accounts and assign their roles from the Supabase SQL Editor. Public signups are student-only by design.

## Live project

- Website: https://soniyareddy2468.github.io/career-nexus/
- Recruiter / Placement Officer / Super Admin portal: https://soniyareddy2468.github.io/career-nexus/portal.html
- GitHub repository: https://github.com/Soniyareddy2468/career-nexus

## Honest implementation notes

The Supabase-backed student and staff workflows are implemented in the frontend. The database migrations must be applied to the live Supabase project before all permissions and notifications work as intended. Live end-to-end verification with separate student, recruiter, placement-officer and admin accounts remains necessary.

NexusAI currently returns rule-based demo guidance; it is not connected to a hosted LLM. Resume and skill-gap screens are frontend utilities, not a verified third-party ATS scoring service. Landing-page placement metrics and example company/job data are illustrative sample content, not verified institutional results.

Never put a Supabase service-role key, database password or SMTP credentials in frontend files.
