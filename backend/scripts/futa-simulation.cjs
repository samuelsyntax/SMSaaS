const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { performance } = require('node:perf_hooks');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const schools = [
    ['SOC', 4, ['Computer Science', 'Cybersecurity', 'Information Technology', 'Information Systems', 'Software Engineering', 'Data Science']],
    ['SAAT', 5, ['Agricultural and Resource Economics', 'Agricultural Extension', 'Animal Production and Health', 'Crop, Soil and Pest Management', 'Fisheries and Aquaculture', 'Food Science', 'Forestry and Wood Technology', 'Ecotourism and Wildlife', 'Nutrition and Dietetics']],
    ['SEMS', 5, ['Applied Geophysics', 'Applied Geology', 'Meteorology', 'Marine Science', 'Remote Sensing']],
    ['SET', 5, ['Architecture', 'Building Technology', 'Estate Management', 'Industrial Design', 'Quantity Surveying', 'Urban and Regional Planning', 'Surveying and Geoinformatics']],
    ['SLIT', 5, ['Project Management', 'Transport Management', 'Library Management', 'Entrepreneurship']],
    ['SESE', 5, ['Electrical and Electronics Engineering', 'Computer Engineering', 'Information and Communication Engineering']],
    ['SIMME', 5, ['Civil Engineering', 'Mechanical Engineering', 'Mining Engineering', 'Metallurgical and Materials Engineering']],
    ['SLS', 4, ['Biochemistry', 'Biology', 'Microbiology', 'Biotechnology']],
    ['SPS', 4, ['Chemistry', 'Mathematical Sciences', 'Physics', 'Statistics']],
    ['CHS', 5, ['Anatomy', 'Physiology', 'Biomedical Technology']],
];

const totalStudents = 24_000;
const runId = Date.now().toString(36);
const port = Number(process.env.FUTA_SIM_PORT || '3011');
assert(Number.isInteger(port) && port > 1023 && port <= 65535, 'Choose a valid local simulation port');
const origin = `http://127.0.0.1:${port}/api`;
const database = new URL(process.env.DATABASE_URL);
assert(['127.0.0.1', 'localhost'].includes(database.hostname), 'Simulation requires local PostgreSQL');
assert.equal(database.port, '55432', 'Simulation requires the dedicated local PostgreSQL port');
database.pathname = `/sms_futa_${runId}`;
const url = database.toString();
const env = { ...process.env, NODE_ENV: 'test', DATABASE_URL: url, DIRECT_URL: url, HOST: '127.0.0.1', PORT: String(port), BCRYPT_ROUNDS: '4' };
const prisma = new PrismaClient({ datasourceUrl: url });
const password = randomBytes(24).toString('hex');
const actor = {
    admin: 'administrator@simulation.example',
    platform: 'platform@simulation.example',
    control: 'control@simulation.example',
};
const metrics = [];

function id(group, index) { return `sim-${group}-${index}`; }

async function call(path, options = {}) {
    const { method = 'GET', token, data, expected } = options;
    const time = performance.now();
    const result = await fetch(`${origin}/${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: data === undefined ? undefined : JSON.stringify(data),
        signal: AbortSignal.timeout(30_000),
    });
    metrics.push({ path: path.split('?')[0], milliseconds: performance.now() - time });
    const body = await result.json();
    if (expected !== undefined) assert.equal(result.status, expected, `${method} ${path}`);
    else assert(result.ok, `${method} ${path} returned ${result.status}: ${JSON.stringify(body?.message)}`);
    return body;
}

async function login(email) {
    return (await call('auth/login', { method: 'POST', data: { email, password } })).accessToken;
}

async function createPortal(token, name, code, adminEmail) {
    return call('schools/provision', { method: 'POST', token, data: {
        name, code, country: 'Nigeria', city: 'Akure', adminEmail, adminPassword: password,
        adminFirstName: 'Synthetic', adminLastName: 'Administrator',
        academicYearName: '2026/2027', academicYearStart: '2026-09-01', academicYearEnd: '2027-08-31', termType: 'SEMESTER',
    } });
}

async function batches(delegate, rows) {
    for (let offset = 0; offset < rows.length; offset += 800) await delegate.createMany({ data: rows.slice(offset, offset + 800) });
}

async function dataset(schoolId, yearId, termId) {
    const faculty = schools.flatMap(([unit, levels, programmes]) => programmes.map((programme) => ({ unit, levels, programme })));
    const departments = faculty.map(({ unit, programme }, index) => ({
        id: id('department', index), code: `${unit}-${index + 1}`, name: programme, schoolId,
    }));
    const cohorts = faculty.flatMap(({ unit, levels, programme }, department) =>
        Array.from({ length: levels * 3 }, (_, index) => ({
            department, level: (Math.floor(index / 3) + 1) * 100, section: 'ABC'[index % 3], unit, programme,
        })),
    );
    const passwordHash = await bcrypt.hash(password, 4);
    const students = [];
    const accounts = [];
    const staff = [];
    const classes = [];
    const subjects = [];
    const enrollments = [];
    const offerings = [];
    const attendanceHistory = [];
    for (let index = 0; index < faculty.length * 10; index++) {
        const userId = id('employee-user', index);
        accounts.push({ id: userId, email: `lecturer-${index}@simulation.example`, firstName: 'Lecturer', lastName: String(index + 1), password: passwordHash, role: 'TEACHER', schoolId });
        staff.push({ id: id('employee', index), employeeId: `STAFF-${index + 1}`, userId, schoolId });
    }
    for (const [index, cohort] of cohorts.entries()) {
        const classId = id('class', index);
        const subjectId = id('subject', index);
        const teacherId = id('employee', cohort.department * 10 + index % 10);
        const size = Math.floor(totalStudents / cohorts.length) + Number(index < totalStudents % cohorts.length);
        classes.push({
            id: classId, name: `${cohort.unit} · ${cohort.programme} · ${cohort.level} ${cohort.section}`,
            grade: String(cohort.level), section: cohort.section, capacity: size + 5, homeroomTeacherId: teacherId, schoolId,
        });
        subjects.push({ id: subjectId, name: `${cohort.programme} ${cohort.level} ${cohort.section}`, code: `${cohort.unit}-${index + 1}`, creditHours: 3, schoolId });
        offerings.push({ id: id('offering', index), departmentId: departments[cohort.department].id, subjectId, termId, credits: 3 });
        for (let row = 0; row < size; row++) {
            const index = students.length;
            const userId = id('student-user', index);
            const studentId = id('student', index);
            accounts.push({ id: userId, email: `learner-${index}@simulation.example`, firstName: 'Learner', lastName: String(index + 1), password: passwordHash, role: 'STUDENT', schoolId });
            students.push({ id: studentId, studentId: `SIM/${String(index + 1).padStart(5, '0')}`, userId, schoolId, currentClassId: classId, departmentId: departments[cohort.department].id });
            enrollments.push({ studentId, classId, academicYearId: yearId });
            attendanceHistory.push({ studentId, classId, date: new Date('2026-11-03'), status: index % 8 ? 'PRESENT' : 'LATE', markedById: teacherId, markedByUserId: staff.find((entry) => entry.id === teacherId).userId });
        }
    }
    assert.equal(students.length, totalStudents);
    const started = performance.now();
    await batches(prisma.user, accounts);
    await batches(prisma.teacher, staff);
    await batches(prisma.department, departments);
    await batches(prisma.departmentReviewer, departments.map((department, index) => ({
        departmentId: department.id, userId: id('employee-user', index * 10),
    })));
    await batches(prisma.class, classes);
    await batches(prisma.subject, subjects);
    await batches(prisma.courseOffering, offerings);
    await batches(prisma.student, students);
    await batches(prisma.enrollment, enrollments);
    await batches(prisma.attendance, attendanceHistory);
    return { schools: schools.length, departments, offerings, programmes: faculty.length, classes, subjects, students, staff: staff.length,
        seedSeconds: (performance.now() - started) / 1000 };
}

async function registrationLoad(stats, termId, admin, outside) {
    const path = 'course-registration';
    await call(`${path}/policy`, { method: 'PATCH', token: admin, data: { maxCredits: 24, requiresPayment: true } });
    await call(`${path}/terms/${termId}/window`, { method: 'PATCH', token: admin, data: { open: true } });
    const start = metrics.length;
    const concurrency = 8;
    for (let offset = 0; offset < stats.departments.length; offset += concurrency) {
        await Promise.all(stats.departments.slice(offset, offset + concurrency).map(async (department, lane) => {
            const index = offset + lane;
            const studentNumber = stats.students.findIndex((student) => student.departmentId === department.id);
            const student = stats.students[studentNumber];
            const offering = stats.offerings.find((row) => row.departmentId === department.id);
            const learner = await login(`learner-${studentNumber}@simulation.example`);
            const submit = { termId, offeringIds: [offering.id], version: 0 };
            await call(`${path}/mine`, { method: 'POST', token: learner, data: submit, expected: 400 });
            const invoice = await call('payments/invoices', { method: 'POST', token: admin, data: {
                studentId: student.id, registrationTermId: termId, dueDate: '2027-02-15',
                items: [{ description: 'Synthetic term tuition', unitPrice: 125500 }],
            } });
            await call('payments', { method: 'POST', token: admin, data: {
                invoiceId: invoice.id, amount: 125500, paymentMethod: 'BANK_TRANSFER',
            } });
            const registration = await call(`${path}/mine`, { method: 'POST', token: learner, data: submit });
            const lecturer = await login(`lecturer-${index * 10}@simulation.example`);
            await call(`${path}/queue/${registration.id}`, { method: 'PATCH', token: lecturer, data: {
                decision: 'APPROVED', version: registration.version,
            } });
            assert.equal((await call(`${path}/mine?termId=${termId}`, { token: learner })).registration.status, 'APPROVED');
        }));
    }
    const outsideQueue = await call(`${path}/queue?status=APPROVED`, { token: outside });
    assert.equal(outsideQueue.meta.total, 0);
    const approved = await call(`${path}/queue?status=APPROVED`, { token: admin });
    assert.equal(approved.meta.total, stats.departments.length);
    const times = metrics.slice(start).map((item) => item.milliseconds).sort((a, b) => a - b);
    return {
        approved: approved.meta.total,
        measuredHttpRequests: times.length,
        concurrency,
        p95Milliseconds: Math.round(times[Math.ceil(times.length * 0.95) - 1]),
    };
}

async function run() {
    const migration = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env, stdio: 'inherit' });
    assert.equal(migration.status, 0, 'Simulation migrations failed');
    await prisma.user.create({ data: {
        email: actor.platform, firstName: 'Test', lastName: 'Platform',
        role: 'SUPER_ADMIN', password: await bcrypt.hash(password, 4),
    } });

    const server = spawn(process.execPath, ['dist/main.js'], { env, stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
    let startupLog = '';
    server.stdout.on('data', (chunk) => { startupLog = (startupLog + chunk.toString()).slice(-8_000); });
    try {
        for (let retry = 0; retry < 120; retry++) {
            if (server.exitCode !== null) throw new Error(`Simulation API exited with code ${server.exitCode}\n${startupLog}`);
            const ready = await fetch(`${origin}/docs-json`, { signal: AbortSignal.timeout(1_500) }).catch(() => null);
            if (ready?.ok) break;
            if (retry === 119) throw new Error(`Simulation API did not become ready on port ${port}\n${startupLog}`);
            await new Promise((resolve) => setTimeout(resolve, 500));
        }

        const platform = await login(actor.platform);
        const school = await createPortal(platform, 'Akure Technology University Simulation', 'FUTA-SIM', actor.admin);
        const control = await createPortal(platform, 'Control Institution Simulation', 'CONTROL', actor.control);
        const admin = await login(actor.admin);
        const outside = await login(actor.control);
        const years = await call('exams/academic-years', { token: admin });
        assert.equal(years[0].terms.length, 2);
        const year = years[0].id;
        const term = years[0].terms[0].id;
        const stats = await dataset(school.id, year, term);
        const roster = await call('students?limit=100', { token: admin });
        assert.equal(roster.meta.total, totalStudents);
        assert.equal(roster.data.length, 100);

        const lecturer = await login('lecturer-0@simulation.example');
        const sample = stats.classes.at(-1);
        const rosterSample = await call(`students?classId=${sample.id}&limit=100`, { token: lecturer });
        assert(rosterSample.meta.total > 30);
        const enrollmentCandidate = await call('students', { method: 'POST', token: admin, data: {
            email: 'new-registrant@simulation.example', password, firstName: 'New', lastName: 'Registrant',
        } });
        await call('enrollments', { method: 'POST', token: admin, data: { studentId: enrollmentCandidate.id, classId: sample.id, academicYearId: year } });
        const invoice = await call('payments/invoices', { method: 'POST', token: admin, data: {
            studentId: enrollmentCandidate.id, dueDate: '2027-02-15', items: [{ description: 'Synthetic tuition', unitPrice: 125500 }],
        } });
        await call('payments', { method: 'POST', token: admin, data: { invoiceId: invoice.id, amount: 25500, paymentMethod: 'BANK_TRANSFER' } });
        assert.equal((await call(`payments/invoices/${invoice.id}`, { token: admin })).balanceAmount, '100000');

        const subject = stats.subjects.at(-1);
        const exam = await call('exams', { method: 'POST', token: lecturer, data: { name: 'Synthetic Midterm', type: 'MIDTERM', academicYearId: year, subjectId: subject.id, totalMarks: 100, passingMarks: 45 } });
        const cohortStudents = [...rosterSample.data, enrollmentCandidate];
        await call('attendance/bulk', { method: 'POST', token: lecturer, data: { classId: sample.id, date: '2027-01-01',
            attendances: cohortStudents.map(({ id }) => ({ studentId: id, status: 'PRESENT' })),
        } });
        await call('grades/bulk', { method: 'POST', token: lecturer, data: { examId: exam.id, subjectId: subject.id,
            grades: cohortStudents.map(({ id }, index) => ({ studentId: id, marksObtained: 50 + index % 40 })),
        } });
        const studentToken = await login('new-registrant@simulation.example');
        assert.equal((await call('grades', { token: studentToken })).meta.total, 0);
        await call(`grades/publish/${exam.id}`, { method: 'POST', token: lecturer });
        assert.equal((await call('grades', { token: studentToken })).meta.total, 1);
        assert.equal((await call('payments/invoices', { token: studentToken })).meta.total, 1);
        await call(`schools/${school.id}`, { token: outside, expected: 404 });
        await call(`payments/invoices/${invoice.id}`, { token: outside, expected: 404 });
        assert.equal((await call('students', { token: outside })).meta.total, 0);
        assert.equal((await call('schools/current', { token: outside })).id, control.id);

        const start = metrics.length;
        const concurrency = 12;
        const pages = Math.floor(totalStudents / 100);
        for (let offset = 0; offset < 120; offset += concurrency) {
            await Promise.all(Array.from({ length: concurrency }, async (_, lane) => {
                const index = offset + lane;
                if (index % 3 === 0) {
                    const actorToken = await login(`learner-${index * 167}@simulation.example`);
                    assert.equal((await call('schools/current', { token: actorToken })).id, school.id);
                } else if (index % 3 === 1) {
                    const result = await call(`students?page=${1 + index % pages}&limit=100`, { token: admin });
                    assert.equal(result.data.length, 100);
                } else {
                    const result = await call(`students?classId=${stats.classes[index * 3].id}&limit=100`, { token: lecturer });
                    assert(result.meta.total > 30);
                }
            }));
        }
        const times = metrics.slice(start).map((item) => item.milliseconds).sort((a, b) => a - b);
        for (const token of [admin, outside]) {
            const portal = await call('portal/configuration', { token });
            portal.configuration.features.courseRegistration = true;
            await call('portal/publish', { method: 'POST', token, data: { baseVersion: portal.version, configuration: portal.configuration } });
        }
        const courseRegistration = await registrationLoad(stats, term, admin, outside);
        const summary = {
            database: database.pathname.slice(1), academicUnits: stats.schools, programmes: stats.programmes,
            cohorts: stats.classes.length, learnerAccounts: stats.students.length + 1, lecturerAccounts: stats.staff,
            attendanceRows: await prisma.attendance.count(), seedSeconds: Number(stats.seedSeconds.toFixed(2)),
            measuredHttpRequests: times.length, concurrency,
            p50Milliseconds: Math.round(times[Math.ceil(times.length * 0.50) - 1]),
            p95Milliseconds: Math.round(times[Math.ceil(times.length * 0.95) - 1]),
            courseRegistration,
            checks: ['isolated tenants', 'student registration and enrollment', 'tuition invoice and partial payment',
                'lecturer attendance', 'draft grades hidden from student', 'published grades and invoice visible to student',
                'departmental course registration rejected before payment and approved by assigned lecturers'],
        };
        const results = resolve(__dirname, '../../.local');
        mkdirSync(results, { recursive: true });
        writeFileSync(resolve(results, 'futa-registration-results.json'), JSON.stringify(summary, null, 2) + '\n');
        console.log(JSON.stringify(summary, null, 2));
    } finally {
        server.kill();
    }
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
