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

The script starts a temporary API on port 3011 and creates a standalone database named `sms_futa_…` on the local PostgreSQL instance. Set `FUTA_SIM_PORT` to use a different local port. It verifies tenant isolation, enrollment, attendance, grade publication, payment balances, fee-gated registration and department approval. Timings are written to `.local/futa-registration-results.json`. The database is retained for inspection.

### Portal customization

School administrators can open **Portal settings** and make changes in the **Portal designer**. It supports presets, custom colors, a monogram, a welcome banner, navigation placement, dashboard order, module names, enabled modules and student intake fields. Review and publish changes for the current institution. Use **Version history** to restore prior settings. The designer and publishing workflow run without an AI provider.

Add, reorder or remove **Custom sections** in the designer. Sections can display instructions, link to an enabled module, and contain a personal checklist. Choose an audience for each section. Admins can preview every section in their institution. Removing a section hides its route and keeps previously saved progress available if that revision is restored.

The API enforces optional attendance, grade, billing and course registration capabilities and validates intake fields against the institution's published configuration. The AI assistant can propose the same supported settings and sections for admin review. The provider receives the current configuration and request text.

For hosted AI on a free plan, create a Groq API key and add `PORTAL_AI_PROVIDER=groq` and `GROQ_API_KEY` to `backend/.env.local`, then restart the backend. The adapter defaults to `openai/gpt-oss-20b`. Set `GROQ_MODEL` to use another model that supports strict structured outputs. The planner sends the admin's request and current portal configuration to the selected provider. [Groq API key setup](https://console.groq.com/docs/quickstart) · [Groq rate limits](https://console.groq.com/docs/rate-limits) · [Groq structured outputs](https://console.groq.com/docs/structured-outputs)

Use `PORTAL_AI_PROVIDER=openai` with `OPENAI_API_KEY` to select OpenAI. `PORTAL_AI_MODEL` overrides its default `gpt-5-mini`. Without an explicit selection, the backend tries the configured providers in order of Groq then OpenAI. Set `PORTAL_AI_PROVIDER=local` to run previews offline. A missing provider key or a Groq rate limit also makes local rules available for the supported example requests. All provider responses go through the same configuration validation and require admin review before publishing.

Run `npx playwright test institution-portals-demo.spec.ts --project=chromium --workers=1` to test design, publication and restoration without contacting AI. Use `PORTAL_AI_PROVIDER=local` for the separate `portal-customization.spec.ts` rules-planner test. The backend suite exercises both hosted provider contracts with mocked responses.

### Primary, secondary and university demo portals

Run `node scripts/institution-portals-demo.cjs` from `backend` against the running, seeded local app. Supply the local platform administrator password via `PORTAL_DEMO_ADMIN_PASSWORD`. Set `PORTAL_DEMO_SKIP_AI=1` for an offline run. Otherwise the secondary portal uses a live Groq proposal before its design is published. The script retains the three verified portals and writes their fictional account directory to an ignored `.local/institution-portals-*.json` file.

- **Lagoon Grove Primary** models six year groups, learning areas, class attendance, progress, and family billing. It includes a guardian-only welcome checklist. [Corona Schools primary programme](https://coronaschools.org/victoria-island/)
- **Cedar Ridge College** models junior and senior secondary forms at a boarding school. It includes attendance, term assessment results, a boarding handbook and an exam checklist. [Loyola Jesuit College](https://loyolajesuit.org/)
- **Akure Institute of Technology** models a technology university's departments and course offerings. Learners can see term clearance, submit course selections and print approved registration. Reviewers can handle submissions through a departmental queue. [FUTA academic schools](https://schools.futa.edu.ng/) · [FUTA registration guidance](https://firarsapp.futa.edu.ng/apps/admissions)

Set `PORTAL_DEMO_REPORT` to the path of the account directory before running `institution-portals-demo.spec.ts` to verify the demo accounts in the browser.

### University course registration

Course registration is off by default. Enable it in **Portal settings** and publish your design. It uses the same institution accounts, subjects, academic terms, enrollments and invoices as the rest of the portal.

1. As a school administrator, open **Course Registration**. Set the credit limit and optionally require term fees to be paid in full.
2. Add a department, assign enrolled students and appoint lecturers as reviewers. Select the department and term and offer courses from the institution’s subjects.
3. Open the term’s registration window. When the fee requirement is on, create tuition invoices through **Fees & Payments** and select the matching **Registration term**. General invoices and bills from another term do not affect clearance.
4. Students select courses within the credit limit and submit them. Assigned reviewers can approve or return a submission with a comment. Students can revise a returned submission while registration is open and print an approved registration.

The API checks the institution, department, active enrollment, credit limit and applicable invoices. If payment is required, a term needs at least one active invoice and every active invoice assigned to the term must be paid in full. The approval step checks eligibility again. Registration uses locally recorded payments. Late-registration fees, course prerequisites and post-approval add/drop workflows are outside this stage. [FUTA registration guidance](https://firarsapp.futa.edu.ng/apps/admissions) · [FUTA student handbook](https://futa.edu.ng/futacms/fileuploads/Final_FUTA_Students_Handbook.pdf#page=84)

Run `npx playwright test course-registration.spec.ts --project=chromium --workers=1` from `frontend` against the running local app. Set `PLAYWRIGHT_BASE_URL` if the preview uses a port other than 3000. On this branch the university simulation also exercises fee-gated registration and lecturer approval across its synthetic departments and writes `.local/futa-registration-results.json`.

Billing, enrollment, and registration writes coordinate on the affected student row so their checks stay consistent during concurrent requests.
