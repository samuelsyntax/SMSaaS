# SMSaaS

SMSaaS is a multi-tenant school management system. The platform administrator can create institution portals. Each portal has its own accounts and academic records.

## Run locally

Use Node.js 20.6 or newer, npm, and a running Docker engine with Docker Compose v2. From the repository root:

```sh
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm run local:setup
npm run dev:local
```

`local:setup` creates an ignored `backend/.env.local`, starts a PostgreSQL 16 container on loopback port 55432, applies the migration and seeds demo data. The Compose database volume survives restarts. The setup command always targets that loopback database. It does not read the existing database connection from `backend/.env`.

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
