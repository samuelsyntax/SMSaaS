const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const api = new URL(process.env.PORTAL_DEMO_URL || 'http://127.0.0.1:3001/api/');
assert(['127.0.0.1', 'localhost'].includes(api.hostname), 'Run this fixture against the local app.');
const refreshFile = process.argv[2];
const stamp = Date.now().toString(36);
const output = refreshFile ? resolve(refreshFile) : resolve(__dirname, '../../.local', `institution-portals-${stamp}.json`);
const existing = refreshFile ? JSON.parse(readFileSync(output, 'utf8')) : undefined;
const password = existing?.password ?? `Demo!${randomBytes(8).toString('hex')}`;
const schools = [
    {
        key: 'primary', name: 'Lagoon Grove Primary', title: 'Lagoon Grove Primary', termType: 'TRIMESTER',
        levels: ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
        subjects: [['LIT', 'Literacy'], ['NUM', 'Numeracy'], ['SCI', 'Primary Science'], ['FRE', 'French']],
        labels: { students: 'Pupils', teachers: 'Class Teachers', classes: 'Year Groups', subjects: 'Learning Areas', exams: 'Learning Checks', grades: 'Progress', payments: 'Family Fees' },
        appearance: { accent: '#147967', monogram: 'LGP', navigation: 'top', homeLayout: 'tasks', banner: 'pattern' },
        welcome: 'Find learning checks, progress updates and family fees for the current term.',
        field: { key: 'pickup_group', label: 'Pickup group', type: 'text', required: true },
        sections: [{
            key: 'family-start', title: 'Family Start Guide', audience: 'guardians', relatedModule: 'payments',
            description: 'Get ready for the term and keep track of your family tasks.',
            tasks: [{ key: 'collection', title: 'Confirm pickup arrangements with the class teacher' }, { key: 'fees', title: 'Review the term invoice' }],
        }],
        exam: 'Reading progress check', staff: 'Class teacher', pupilsPerClass: 5,
    },
    {
        key: 'secondary', name: 'Cedar Ridge College', title: 'Cedar Ridge College', termType: 'TRIMESTER',
        levels: ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'],
        subjects: [['MTH', 'Mathematics'], ['ENG', 'English Language'], ['BIO', 'Biology'], ['ICT', 'Computer Studies']],
        labels: { students: 'Students', teachers: 'Faculty', classes: 'Forms', subjects: 'Subjects', exams: 'Exam Timetable', grades: 'Term Results', payments: 'Bursary' },
        appearance: { accent: '#8c3e27', monogram: 'CRC', navigation: 'sidebar', homeLayout: 'overview', banner: 'gradient' },
        welcome: 'Check the exam timetable, term results and bursary balance.',
        field: { key: 'boarding_house', label: 'Boarding house', type: 'text', required: true },
        sections: [{
            key: 'boarding-handbook', title: 'Boarding Handbook', audience: 'students', relatedModule: 'none',
            description: 'Report to your boarding house on arrival and follow the house timetable for roll call and supervised study.', tasks: [],
        }, {
            key: 'exam-readiness', title: 'Exam Readiness', audience: 'students', relatedModule: 'grades',
            description: 'Work through the preparation checklist before term assessments.',
            tasks: [{ key: 'timetable', title: 'Review the exam timetable' }, { key: 'materials', title: 'Prepare approved exam materials' }],
        }],
        exam: 'Second term Mathematics', staff: 'Subject teacher', pupilsPerClass: 6,
    },
    {
        key: 'university', name: 'Akure Institute of Technology', title: 'Akure Tech Student Portal', termType: 'SEMESTER',
        levels: ['Computer Science 200', 'Software Engineering 200', 'Civil Engineering 200'],
        subjects: [['CSC201', 'Discrete Mathematics'], ['CSC204', 'Operating Systems'], ['SEN201', 'Software Engineering Fundamentals'], ['SEN204', 'Software Design'], ['CVE201', 'Engineering Mechanics'], ['CVE204', 'Surveying']],
        departments: [['CSC', 'Computer Science'], ['SEN', 'Software Engineering'], ['CVE', 'Civil Engineering']],
        labels: { students: 'Undergraduates', teachers: 'Lecturers', classes: 'Cohorts', subjects: 'Course Catalog', exams: 'Assessments', grades: 'Results', payments: 'Student Ledger' },
        appearance: { accent: '#284f9d', monogram: 'AIT', navigation: 'sidebar', homeLayout: 'tasks', banner: 'plain' },
        welcome: 'Clear your term invoices, register your courses and track departmental approval.',
        field: { key: 'entry_route', label: 'Entry route', type: 'text', required: true },
        sections: [{
            key: 'registration-readiness', title: 'Registration Readiness', audience: 'students', relatedModule: 'courseRegistration',
            description: 'Use the course registration module to submit your selection after settling the term invoice.',
            tasks: [{ key: 'clearance', title: 'Verify tuition clearance' }, { key: 'courses', title: 'Check approved course selection' }],
        }, {
            key: 'department-review', title: 'Department Review Desk', audience: 'staff', relatedModule: 'courseRegistration',
            description: 'Review your departmental submissions and return any record that needs a correction.',
            tasks: [{ key: 'queue', title: 'Open the current department review queue' }],
        }],
        exam: 'Discrete Mathematics coursework', staff: 'Department reviewer', pupilsPerClass: 8,
    },
];

const firstNames = ['Ada', 'Tunde', 'Amina', 'Chidi', 'Kemi', 'Zainab', 'Ife', 'Sadiq'];
const lastNames = ['Okoro', 'Adeyemi', 'Bello', 'Nwosu', 'Balogun', 'Mohammed', 'Eze', 'Lawal'];
const report = existing ?? { login: 'http://127.0.0.1:3000/login', password, institutions: [] };
const platform = { email: process.env.PORTAL_DEMO_ADMIN_EMAIL || 'superadmin@sms.com', password: process.env.PORTAL_DEMO_ADMIN_PASSWORD };
assert(existing || platform.password, 'Set PORTAL_DEMO_ADMIN_PASSWORD to the local platform administrator password.');

async function call(path, { token, method = 'GET', data, status } = {}) {
    const response = await fetch(new URL(path, api), {
        method, body: data === undefined ? undefined : JSON.stringify(data),
        headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(data !== undefined && { 'Content-Type': 'application/json' }) },
        signal: AbortSignal.timeout(40_000),
    });
    const body = await response.json();
    if (status) assert.equal(response.status, status, `${method} ${path}`);
    else assert(response.ok, `${method} ${path} returned ${response.status}: ${JSON.stringify(body.message)}`);
    return body;
}

const login = async (email, accountPassword = password) => (await call('auth/login', { method: 'POST', data: { email, password: accountPassword } })).accessToken;
const write = () => {
    mkdirSync(resolve(__dirname, '../../.local'), { recursive: true });
    writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
};
const create = (token, path, data) => call(path, { token, method: 'POST', data });
const patch = (token, path, data) => call(path, { token, method: 'PATCH', data });

async function configure(admin, fixture) {
    const { configuration, version } = await call('portal/configuration', { token: admin });
    assert.equal(version, 0);
    assert.equal(configuration.features.courseRegistration, false);
    const initial = structuredClone(configuration);
    let aiSource = 'Manual designer';
    if (fixture.key === 'secondary' && process.env.PORTAL_DEMO_SKIP_AI !== '1') {
        const proposal = await create(admin, 'portal/preview', { prompt: 'Call teachers "Faculty". Set a deep terracotta theme and a gradient welcome banner for a boarding school.' });
        assert.equal(proposal.source, 'groq', 'The secondary pilot requires a live Groq preview.');
        assert.equal(proposal.configuration.labels.teachers, 'Faculty');
        Object.assign(initial, proposal.configuration);
        aiSource = 'Groq preview and manual designer';
    }
    const design = {
        ...initial, title: fixture.title, welcomeMessage: fixture.welcome, appearance: fixture.appearance,
        labels: fixture.labels, studentFields: [fixture.field], sections: fixture.sections,
        features: { ...initial.features, courseRegistration: Boolean(fixture.departments) },
    };
    const saved = await create(admin, 'portal/publish', { baseVersion: version, configuration: design });
    assert.equal(saved.version, 1);
    assert.deepEqual(saved.configuration, design);
    return aiSource;
}

async function verifySections(fixture, result) {
    for (const section of fixture.sections) {
        const role = { students: 'Learner', guardians: 'Guardian', staff: fixture.staff }[section.audience];
        const account = result.accounts.find((entry) => entry.role === role && entry.sample);
        const member = await login(account.email);
        const path = `portal/sections/${section.key}`;
        const accessible = await call(path, { token: member });
        assert.equal(accessible.section.title, section.title);
        if (section.tasks.length) {
            const task = section.tasks[0].key;
            await patch(member, `${path}/tasks/${task}`, { complete: true });
            assert((await call(path, { token: member })).completed.includes(task));
            const peer = result.accounts.find((entry) => entry.role === role && entry.email !== account.email);
            if (peer) assert(!(await call(path, { token: await login(peer.email) })).completed.includes(task));
        }
        const excluded = result.accounts.find((entry) => entry.sample && entry.role === (section.audience === 'students' ? fixture.staff : 'Learner'));
        const outsider = await login(excluded.email);
        await call(path, { token: outsider, status: 404 });
        const visible = await call('portal/configuration', { token: outsider });
        assert(!visible.configuration.sections.some(({ key }) => key === section.key));
    }
    const check = 'Custom sections match role, and checklist progress persists';
    if (!result.checks.includes(check)) result.checks.push(check);
}

async function registerUniversity(fixture, admin, academicYearId, groups, subjects, result) {
    const base = 'course-registration';
    const { terms } = await call(`${base}/catalog`, { token: admin });
    const term = terms.find((item) => item.academicYearId === academicYearId);
    await patch(admin, `${base}/policy`, { requiresPayment: true, maxCredits: 18 });
    await patch(admin, `${base}/terms/${term.id}/window`, { open: true });

    for (const [index, [code, name]] of fixture.departments.entries()) {
        const group = groups[index];
        const department = await create(admin, `${base}/departments`, { code, name });
        await create(admin, `${base}/departments/${department.id}/reviewers`, { userId: group.teacher.id });
        const offerings = [];
        for (const subject of subjects.slice(index * 2, index * 2 + 2)) {
            offerings.push(await create(admin, `${base}/offerings`, { departmentId: department.id, subjectId: subject.id, termId: term.id }));
        }
        for (const student of group.students) {
            await create(admin, `${base}/departments/${department.id}/students`, { studentId: student.id });
            const invoice = await create(admin, 'payments/invoices', {
                studentId: student.id, registrationTermId: term.id, dueDate: '2027-02-15',
                items: [{ description: 'Semester tuition', unitPrice: 85000 }],
            });
            if (!group.students.slice(0, 2).includes(student)) continue;
            const learner = await login(student.email);
            const submission = { termId: term.id, offeringIds: offerings.map(({ id }) => id), version: 0 };
            await call(`${base}/mine`, { token: learner, method: 'POST', data: submission, status: 400 });
            await create(admin, 'payments', { invoiceId: invoice.id, amount: 85000, paymentMethod: 'BANK_TRANSFER' });
            const submitted = await create(learner, `${base}/mine`, submission);
            if (student === group.students[1]) continue;
            if (index === 0) {
                await call(`${base}/queue/${submitted.id}`, {
                    token: await login(groups[1].teacher.email), method: 'PATCH', status: 404,
                    data: { version: submitted.version, decision: 'APPROVED' },
                });
                await patch(group.teacher.token, `${base}/queue/${submitted.id}`, {
                    version: submitted.version, decision: 'RETURNED', comment: 'Retain only Discrete Mathematics in this submission.',
                });
                const returned = await call(`${base}/mine?termId=${term.id}`, { token: learner });
                assert.equal(returned.registration.status, 'RETURNED');
                const revised = await create(learner, `${base}/mine`, { ...submission, offeringIds: [offerings[0].id], version: returned.registration.version });
                await patch(group.teacher.token, `${base}/queue/${revised.id}`, { version: revised.version, decision: 'APPROVED' });
            } else {
                await patch(group.teacher.token, `${base}/queue/${submitted.id}`, { version: submitted.version, decision: 'APPROVED' });
            }
            const approved = await call(`${base}/mine?termId=${term.id}`, { token: learner });
            assert.equal(approved.registration.status, 'APPROVED');
        }
    }
    result.checks.push('Term invoice blocks submission until cleared', 'Three department reviewers approve registrations', 'Returned registration revised and approved', 'Unassigned lecturer cannot review another department');
}

async function provision(platformToken, fixture) {
    const email = (role) => `${role}.${stamp}@${fixture.key}.smsaas.example`;
    const adminEmail = email('admin');
    const school = await create(platformToken, 'schools/provision', {
        name: fixture.name, code: `${fixture.key.toUpperCase()}-${stamp}`, country: 'Nigeria',
        adminEmail, adminPassword: password, adminFirstName: 'School', adminLastName: 'Administrator',
        academicYearName: '2026/2027 Academic Year', academicYearStart: '2026-09-01', academicYearEnd: '2027-08-31', termType: fixture.termType,
    });
    const result = { key: fixture.key, name: fixture.name, title: fixture.title, id: school.id, status: 'provisioning',
        accounts: [{ role: 'Administrator', email: adminEmail, sample: true }], checks: [] };
    report.institutions.push(result);
    write();
    const admin = await login(adminEmail);
    result.designedWith = await configure(admin, fixture);
    const [year] = await call('exams/academic-years', { token: admin });
    const subjects = [];
    for (const [code, name] of fixture.subjects) subjects.push(await create(admin, 'subjects', { code, name, creditHours: 3 }));
    const groups = [];
    for (const [index, name] of fixture.levels.entries()) {
        const teacherEmail = email(`teacher${index + 1}`);
        const teacher = await create(admin, 'teachers', { email: teacherEmail, password, firstName: firstNames[index], lastName: 'Akinola', specialization: name });
        const classroom = await create(admin, 'classes', { name, grade: fixture.departments ? '200' : name, homeroomTeacherId: teacher.id });
        const teacherToken = await login(teacherEmail);
        result.accounts.push({ role: fixture.staff, email: teacherEmail, sample: index === 0, group: name });
        const students = [];
        for (let number = 0; number < fixture.pupilsPerClass; number++) {
            const studentEmail = email(`learner${index + 1}-${number + 1}`);
            const fieldValue = { primary: 'After-school collection', secondary: 'Cedar House', university: 'UTME' }[fixture.key];
            const student = await create(admin, 'students', {
                email: studentEmail, password, firstName: firstNames[number], lastName: lastNames[(index + number) % lastNames.length],
                customFields: { [fixture.field.key]: fieldValue },
            });
            students.push({ id: student.id, email: studentEmail });
            result.accounts.push({ role: 'Learner', email: studentEmail, sample: index === 0 && number === 0, group: name });
            await create(admin, 'enrollments', { studentId: student.id, classId: classroom.id, academicYearId: year.id });
        }
        await create(teacherToken, 'attendance/bulk', {
            classId: classroom.id, date: '2027-01-01',
            attendances: students.map(({ id }, number) => ({ studentId: id, status: number % 5 === 4 ? 'LATE' : 'PRESENT' })),
        });
        groups.push({ classroom, teacher: { id: teacher.user.id, email: teacherEmail, token: teacherToken }, students });
    }
    const first = groups[0];
    const [student] = first.students;
    const exam = await create(first.teacher.token, 'exams', {
        name: fixture.exam, type: 'MIDTERM', totalMarks: 100, passingMarks: 50,
        subjectId: subjects[0].id, academicYearId: year.id, date: '2027-02-10',
    });
    await create(first.teacher.token, 'grades/bulk', {
        examId: exam.id, subjectId: subjects[0].id,
        grades: first.students.map(({ id }, index) => ({ studentId: id, marksObtained: 91 - index * 3 })),
    });
    const learner = await login(student.email);
    assert.equal((await call('grades', { token: learner })).data.length, 0);
    await create(first.teacher.token, `grades/publish/${exam.id}`);
    const grades = await call('grades', { token: learner });
    assert.equal(Number(grades.data[0].marksObtained), 91);
    assert(grades.data.every((grade) => grade.studentId === student.id));
    await call('portal/revisions', { token: learner, status: 403 });
    result.checks.push('Custom intake field persisted', 'Staff signed in and saved attendance', 'Assessments published by staff and scoped to the signed-in learner');

    if (fixture.departments) {
        await registerUniversity(fixture, admin, year.id, groups, subjects, result);
    } else {
        await call('course-registration/catalog', { token: admin, status: 403 });
        const guardianEmail = email('guardian1');
        await create(admin, `students/${student.id}/guardians`, {
            email: guardianEmail, password, firstName: 'Bisi', lastName: 'Okoro', relationship: 'Guardian',
        });
        result.accounts.push({ role: 'Guardian', email: guardianEmail, sample: true });
        const guardian = await login(guardianEmail);
        const invoice = await create(admin, 'payments/invoices', {
            studentId: student.id, dueDate: '2027-02-15', items: [{ description: 'Term tuition', unitPrice: 60000 }],
        });
        await create(admin, 'payments', { invoiceId: invoice.id, amount: 25000, paymentMethod: 'BANK_TRANSFER' });
        await create(admin, 'payments/invoices', {
            studentId: first.students[1].id, dueDate: '2027-02-15', items: [{ description: 'Term tuition', unitPrice: 60000 }],
        });
        const invoices = (await call('payments/invoices', { token: guardian })).data;
        assert.equal(invoices.length, 1);
        assert.equal(invoices[0].id, invoice.id);
        assert.equal(invoices[0].status, 'PARTIAL');
        const familyGrades = (await call('grades', { token: guardian })).data;
        assert.equal(familyGrades.length, 1);
        assert.equal(familyGrades[0].studentId, student.id);
        result.checks.push('Guardians see the linked learner’s result and partial payment only', 'Course registration is disabled for the school');
    }
    result.classes = groups.length;
    result.learners = groups.reduce((count, group) => count + group.students.length, 0);
    await verifySections(fixture, result);
    result.status = 'verified';
    write();
    console.log(`${fixture.name}: ${result.learners} learners, ${result.classes} classes or cohorts, ${result.accounts.length} accounts`);
    return { admin, school, student };
}

async function main() {
    if (existing) {
        for (const fixture of schools) {
            const result = report.institutions.find(({ key, status }) => key === fixture.key && status === 'verified');
            assert(result, `No verified ${fixture.key} portal in this report`);
            const admin = await login(result.accounts.find(({ role }) => role === 'Administrator').email);
            const tenant = await call('schools/current', { token: admin });
            assert.equal(tenant.id, result.id);
            const { configuration, version } = await call('portal/configuration', { token: admin });
            const sections = [...configuration.sections.filter(({ key }) => !fixture.sections.some((section) => section.key === key)), ...fixture.sections];
            await create(admin, 'portal/publish', { baseVersion: version, configuration: { ...configuration, sections } });
            await verifySections(fixture, result);
            write();
            console.log(`Verified custom sections for ${result.name}`);
        }
        return;
    }
    const token = await login(platform.email, platform.password);
    try {
        const primary = await provision(token, schools[0]);
        const secondary = await provision(token, schools[1]);
        const university = await provision(token, schools[2]);
        await call(`schools/${university.school.id}`, { token: primary.admin, status: 404 });
        await call(`students/${primary.student.id}/guardians`, {
            token: secondary.admin, method: 'POST', status: 404,
            data: { email: `invalid.${stamp}@smsaas.example`, password, firstName: 'Test', lastName: 'Account', relationship: 'Guardian' },
        });
        report.crossTenantChecks = 'Verified school and guardian linking isolation.';
        write();
        console.log(`Verified the three live portals. Account details saved to ${output}`);
    } catch (error) {
        await Promise.allSettled(report.institutions.map(({ id }) => call(`schools/${id}`, { token, method: 'DELETE' })));
        report.institutions.forEach((entry) => { entry.status = 'failed run'; });
        write();
        throw error;
    }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
