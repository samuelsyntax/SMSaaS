# SMSaaS

SMSaaS is a multi-tenant school management system. The platform administrator can create institution portals. Each portal has its own accounts and academic records.

## Run locally

Use Node.js 20.6 or newer, npm, and a running Docker engine with Docker Compose v2. From the repository root:

```sh
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run prisma:generate
npm run local:setup
npm run dev:local
```

`local:setup` creates an ignored `backend/.env.local`, uses the development PostgreSQL instance on loopback port 55432 or starts it with Compose, applies the migrations and seeds demo data. The Compose database volume survives restarts. The setup command always targets that loopback database.

- [SMSaaS](http://localhost:3000)
- [API and Swagger](http://127.0.0.1:3001/api/docs)

The seed accounts below are for the local disposable database. They all use the password `admin123`.

| Role | Email |
| --- | --- |
| Platform administrator | `superadmin@sms.com` |
| School administrator | `admin@demoschool.edu` |
| Teacher | `teacher@demoschool.edu` |
| Student | `student1@demoschool.edu` |

To use an existing PostgreSQL installation instead, create an empty local database, copy `backend/.env.example` to `backend/.env.local` and supply matching local `DATABASE_URL` and `DIRECT_URL` values and a unique `JWT_SECRET`. Run `npm --prefix backend run db:local:migrate`, then `npm --prefix backend run db:local:seed` and `npm run dev:local`. A database initialized before the first checked-in migration requires baselining before applying migration history.

## Create a portal

1. Sign in as the platform administrator and open **Schools**.
2. Select **Add School**. Enter institution details, the first administrator's credentials and the academic year.
3. Set the start and end dates and select semesters, trimesters or quarters. The system divides the date range evenly to produce the initial terms.
4. Select **Create portal**. Sign out and sign in with the new administrator's credentials to open the school workspace.
5. Add classes, subjects and student records. In **Students**, use **Enroll student** beside a learner to select a class and academic year.
6. In **Attendance**, select a date and class, load the roster and save the register.
7. Use **Exams** to schedule an assessment against a subject and academic year. In **Grades**, select the exam and class, enter marks, save them and publish the exam grades.
8. In **Fees & Payments**, create an invoice for a student and record a full or partial payment. Use the student's account to view their published grades and invoices.

Archiving a portal disables member sign-in and retains its records. Users with sessions created before the token audience change need to sign in again.

## Architecture and current scope

The Next.js and Material UI frontend calls the NestJS API through a local proxy. NestJS enforces role and school scope and Prisma persists data in PostgreSQL. Portal setup writes the school, first administrator, year and terms atomically. The current application uses application-side tenant checks. Full tenant isolation across every academic and finance workflow still requires verification.

The checked-in modules cover students, teachers, classes, subjects, enrollment, attendance, exams, grades, fees, payments and reports. Several were built around a single demo institution. Multi-campus and higher-education workflows, localized currency and terminology, imports, integrations, and a production access and privacy review are open work. The local scope uses demo records.

## Verify

```sh
npm run backend:build
npm --prefix backend test -- --runInBand
cd frontend
npx tsc --noEmit --incremental false
npx playwright install chromium
npx playwright test portal-workflow.spec.ts --project=chromium --workers=1
```

Run the browser test with both application servers running and the local database seeded. It creates an isolated test institution and archives it afterward. The broader API integration suite is in `backend/test`. Run it against a dedicated seeded local database because several suites write records. Some older browser specs still use selectors and fields from earlier versions of the UI.

### University-scale simulation

The simulation uses the Federal University of Technology, Akure's published schools and programmes as the basis for a synthetic university of 24,000 students. It uses fictional account names, course codes, attendance and fee records. Portal behavior and timing are measured on the local machine. [FUTA academic schools](https://schools.futa.edu.ng/) · [FUTA School of Computing](https://soc.futa.edu.ng/) · [FUTA enrollment and payment guidance](https://firarsapp.futa.edu.ng/apps/admissions)

After starting the development PostgreSQL instance, build the Nest API and run this command from `backend`.

```sh
node --env-file=.env.local scripts/futa-simulation.cjs
```

The script starts a temporary API on port 3011 and creates a standalone database named `sms_futa_…` on the local PostgreSQL instance. It verifies tenant isolation, enrollment, attendance, grade publication and payment balances, then writes timings to `.local/futa-simulation-results.json`. The database is retained for inspection.

The first run provisioned 24,001 learners and 490 lecturers across 693 cohorts, with 24,035 attendance records. The measured portion performed 160 HTTP requests with 12 concurrent work items. Local p50 was 298 ms and p95 was 1,072 ms. The test mapped programmes and levels to existing cohorts. FUTA-style course approval, full-payment registration gates, transcript processing and department-level staff permissions are separate workflows.

### Portal customization

On the `portal-customization-ai` branch, school administrators can open **Portal settings** to request changes to the theme, title, welcome message, module labels, enabled features and student intake fields. A preview shows the proposed settings before they can be published. Publishing updates the current institution's configuration. Restoring a previous version creates a new revision and retains existing data.

The API enforces optional attendance, grade and billing capabilities and validates student intake fields against the institution's published configuration. Requests cannot generate application code or alter access roles. Configuration fields and supplied request text are the inputs to the planner. Student records are never retrieved for a proposal.

For hosted AI on a free plan, create a Groq API key and add `PORTAL_AI_PROVIDER=groq` and `GROQ_API_KEY` to `backend/.env.local`, then restart the backend. The adapter defaults to `openai/gpt-oss-20b`. Set `GROQ_MODEL` to use another model that supports strict structured outputs. The planner sends the admin's request and current portal configuration to the selected provider. [Groq API key setup](https://console.groq.com/docs/quickstart) · [Groq rate limits](https://console.groq.com/docs/rate-limits) · [Groq structured outputs](https://console.groq.com/docs/structured-outputs)

Use `PORTAL_AI_PROVIDER=openai` with `OPENAI_API_KEY` to select OpenAI. `PORTAL_AI_MODEL` overrides its default `gpt-5-mini`. Without an explicit selection, the backend tries the configured providers in order of Groq then OpenAI. Set `PORTAL_AI_PROVIDER=local` to run previews offline. A missing provider key or a Groq rate limit also makes local rules available for the supported example requests. All provider responses go through the same configuration validation and require admin review before publishing.

For a school-level rollback, restore a version from **Version history**. To remove the feature from the deployment, run the `smsaas-local-portal` branch. The feature branch migration adds configuration storage and student metadata, so switching branches does not require dropping those records.

Run `npx playwright test portal-customization.spec.ts --project=chromium --workers=1` from `frontend` with the local servers running and the backend set to `PORTAL_AI_PROVIDER=local`. The backend suite exercises both hosted provider contracts with mocked responses.
The script starts a temporary API on port 3011 and creates a standalone database named `sms_futa_…` on the local PostgreSQL instance. Set `FUTA_SIM_PORT` to use a different local port. It verifies tenant isolation, enrollment, attendance, grade publication and payment balances. The database is retained for inspection.

### University course registration

This workflow lives on the `university-course-registration` branch. It uses the same institution accounts, subjects, academic terms, enrollments and invoices as the core portal.

1. As a school administrator, open **Course Registration**. Set the credit limit and optionally require term fees to be paid in full.
2. Add a department, assign enrolled students and appoint lecturers as reviewers. Select the department and term and offer courses from the institution’s subjects.
3. Open the term’s registration window. When the fee requirement is on, create tuition invoices through **Fees & Payments** and select the matching **Registration term**. General invoices and bills from another term do not affect clearance.
4. Students select courses within the credit limit and submit them. Assigned reviewers can approve or return a submission with a comment. Students can revise a returned submission while registration is open and print an approved registration.

The API checks the institution, department, active enrollment, credit limit and applicable invoices. If payment is required, a term needs at least one active invoice and every active invoice assigned to the term must be paid in full. The approval step checks eligibility again. Registration uses locally recorded payments. Late-registration fees, course prerequisites and post-approval add/drop workflows are outside this stage. [FUTA registration guidance](https://firarsapp.futa.edu.ng/apps/admissions) · [FUTA student handbook](https://futa.edu.ng/futacms/fileuploads/Final_FUTA_Students_Handbook.pdf#page=84)

Run `npx playwright test course-registration.spec.ts --project=chromium --workers=1` from `frontend` against the running local app. Set `PLAYWRIGHT_BASE_URL` if the preview uses a port other than 3000. On this branch the university simulation also exercises fee-gated registration and lecturer approval across its synthetic departments and writes `.local/futa-registration-results.json`.

The course-registration run approved one registration in each of 49 departments against the 24,001-learner dataset. With eight concurrent work items it recorded 394 HTTP requests at a 398 ms local p95. Billing, enrollment, and registration writes coordinate on the affected student row so their checks stay consistent during concurrent requests.
