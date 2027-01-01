import { expect as playwrightExpect, test, type APIRequestContext, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 40_000 });
const path = '/api/course-registration';
const password = 'local-university-workflow';
type Headers = { Authorization: string };

async function authenticate(request: APIRequestContext, email: string, accountPassword = password): Promise<Headers> {
    const response = await request.post('/api/auth/login', { data: { email, password: accountPassword } });
    await expect(response).toBeOK();
    return { Authorization: `Bearer ${(await response.json()).accessToken}` };
}

async function create(request: APIRequestContext, url: string, headers: Headers, data: object) {
    const response = await request.post(url, { headers, data });
    await expect(response).toBeOK();
    return response.json();
}

async function signIn(page: Page, email: string) {
    await page.goto('/login', { waitUntil: 'networkidle', timeout: 90_000 });
    await page.getByLabel('Email Address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
}

const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('link', { name, exact: true });

test('an institution clears term fees, returns a submission and approves course registration', async ({ page, request, browser }) => {
    test.setTimeout(300_000);
    const suffix = Date.now().toString(36);
    const email = (role: string) => `${role}-${suffix}@university.example`;
    const platform = await authenticate(request, 'superadmin@sms.com', 'admin123');
    const anotherSchool = await authenticate(request, 'admin@demoschool.edu', 'admin123');
    const school = await create(request, '/api/schools/provision', platform, {
        name: `Akure Teaching Simulation ${suffix}`, code: `UNI-${suffix}`, country: 'Nigeria',
        adminEmail: email('registrar'), adminFirstName: 'Academic', adminLastName: 'Registrar', adminPassword: password,
        academicYearName: '2026/2027 Session', academicYearStart: '2026-09-01', academicYearEnd: '2027-08-31', termType: 'SEMESTER',
    });

    const learnerContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const reviewerContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    try {
        const registrar = await authenticate(request, email('registrar'));
        const { configuration, version } = await (await request.get('/api/portal/configuration', { headers: registrar })).json();
        await create(request, '/api/portal/publish', registrar, {
            baseVersion: version, configuration: { ...configuration, features: { ...configuration.features, courseRegistration: true } },
        });
        const [student, lecturer, classroom, mathematics, computing, catalogResponse] = await Promise.all([
            create(request, '/api/students', registrar, { email: email('learner'), password, firstName: 'Ada', lastName: 'Okoro' }),
            create(request, '/api/teachers', registrar, { email: email('lecturer'), password, firstName: 'Tunde', lastName: 'Reviewer' }),
            create(request, '/api/classes', registrar, { name: 'Computer Science 200A', grade: '200' }),
            create(request, '/api/subjects', registrar, { name: 'Discrete Mathematics', code: 'CSC201', creditHours: 3 }),
            create(request, '/api/subjects', registrar, { name: 'Operating Systems', code: 'CSC204', creditHours: 4 }),
            request.get(`${path}/catalog`, { headers: registrar }),
        ]);
        await expect(catalogResponse).toBeOK();
        const { terms } = await catalogResponse.json();
        const term = terms[0];
        await create(request, '/api/enrollments', registrar, { studentId: student.id, classId: classroom.id, academicYearId: term.academicYearId });
        await create(request, '/api/teachers', registrar, { email: email('unassigned'), password, firstName: 'Other', lastName: 'Lecturer' });
        const [learner, reviewer, unassigned] = await Promise.all([
            authenticate(request, email('learner')), authenticate(request, email('lecturer')), authenticate(request, email('unassigned')),
        ]);

        await signIn(page, email('registrar'));
        await nav(page, 'Course Registration').click();
        await page.getByLabel('Department name').fill('Computer Science');
        await page.getByLabel('Department code').fill('CSC');
        await page.getByRole('button', { name: 'Add department', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'CSC students and reviewers' })).toBeVisible();
        await page.getByRole('spinbutton', { name: 'Credit limit' }).fill('6');
        await page.getByRole('checkbox', { name: 'Require full payment of term invoices' }).check();
        await page.getByRole('button', { name: 'Save policy' }).click();
        await expect(page.getByText('Registration policy saved.')).toBeVisible();

        const catalog = await (await request.get(`${path}/catalog`, { headers: registrar })).json();
        const department = catalog.departments[0];
        expect(catalog.policy).toEqual({ registrationRequiresPayment: true, registrationMaxCredits: 6 });
        await create(request, `${path}/departments/${department.id}/students`, registrar, { studentId: student.id });
        await create(request, `${path}/departments/${department.id}/reviewers`, registrar, { userId: lecturer.user.id });
        const [firstCourse, secondCourse] = await Promise.all([
            create(request, `${path}/offerings`, registrar, { departmentId: department.id, subjectId: mathematics.id, termId: term.id }),
            create(request, `${path}/offerings`, registrar, { departmentId: department.id, subjectId: computing.id, termId: term.id }),
        ]);

        const closed = await request.post(`${path}/mine`, {
            headers: learner, data: { termId: term.id, offeringIds: [firstCourse.id], version: 0 },
        });
        expect(closed.status()).toBe(409);
        await page.getByRole('button', { name: 'Open registration' }).click();
        await expect(page.getByText('Registration opened.')).toBeVisible();

        const learnerPage = await learnerContext.newPage();
        await signIn(learnerPage, email('learner'));
        await nav(learnerPage, 'Course Registration').click();
        await expect(learnerPage.getByText(/No active invoice is linked to this term/)).toBeVisible();

        await nav(page, 'Fees & Payments').click();
        await page.getByRole('button', { name: 'Create invoice' }).click();
        const invoiceDialog = page.getByRole('dialog', { name: 'Create invoice' });
        await invoiceDialog.getByRole('combobox', { name: 'Student' }).fill('Ada');
        await page.getByRole('option', { name: /Ada Okoro/ }).click();
        await invoiceDialog.getByLabel('Due date').fill('2027-02-10');
        await invoiceDialog.getByRole('combobox', { name: 'Registration term' }).click();
        await page.getByRole('option', { name: /Term 1$/ }).click();
        await invoiceDialog.getByLabel('Fee description').fill('Term tuition');
        await invoiceDialog.getByLabel('Amount').fill('125.50');
        const created = page.waitForResponse((response) => response.url().endsWith('/api/payments/invoices') && response.request().method() === 'POST');
        await invoiceDialog.getByRole('button', { name: 'Create invoice' }).click();
        const invoiceResponse = await created;
        expect(invoiceResponse.ok(), await invoiceResponse.text()).toBe(true);
        const invoice = await invoiceResponse.json();
        expect(invoice.registrationTermId).toBe(term.id);
        await expect(page.getByRole('row', { name: /2026\/2027 Session · Term 1/ })).toBeVisible();

        await create(request, '/api/payments', registrar, { invoiceId: invoice.id, amount: 25.5, paymentMethod: 'CASH' });
        await learnerPage.reload();
        await expect(learnerPage.getByText('Pay all invoices linked to this term before registering.')).toBeVisible();
        const partial = await request.post(`${path}/mine`, {
            headers: learner, data: { termId: term.id, offeringIds: [firstCourse.id], version: 0 },
        });
        expect(partial.status()).toBe(400);
        await create(request, '/api/payments', registrar, { invoiceId: invoice.id, amount: 100, paymentMethod: 'CASH' });

        await learnerPage.reload();
        const courseOne = learnerPage.getByRole('checkbox', { name: 'CSC201 · Discrete Mathematics' });
        const courseTwo = learnerPage.getByRole('checkbox', { name: 'CSC204 · Operating Systems' });
        await courseOne.check();
        await courseTwo.check();
        await expect(learnerPage.getByText('Remove a course to meet the credit limit.')).toBeVisible();
        await expect(learnerPage.getByRole('button', { name: 'Submit for approval' })).toBeDisabled();
        await courseTwo.uncheck();
        await learnerPage.getByRole('button', { name: 'Submit for approval' }).click();
        await expect(learnerPage.getByText('Awaiting review', { exact: true })).toBeVisible();
        const submitted = await (await request.get(`${path}/mine`, { headers: learner })).json();

        const ignoredQueue = await (await request.get(`${path}/queue`, { headers: unassigned })).json();
        expect(ignoredQueue.meta.total).toBe(0);
        const crossTenant = await request.patch(`${path}/queue/${submitted.registration.id}`, {
            headers: anotherSchool, data: { decision: 'APPROVED', version: 1 },
        });
        expect(crossTenant.status()).toBe(403);

        const lecturerPage = await reviewerContext.newPage();
        await signIn(lecturerPage, email('lecturer'));
        await nav(lecturerPage, 'Course Registration').click();
        await lecturerPage.getByRole('button', { name: 'Review', exact: true }).click();
        let review = lecturerPage.getByRole('dialog', { name: 'Review registration' });
        await review.getByLabel('Review comment').fill('Replace CSC201 with CSC204 for this term.');
        await review.getByRole('button', { name: 'Return', exact: true }).click();
        await expect(lecturerPage.getByText('Registration returned to the student.')).toBeVisible();

        await learnerPage.reload();
        await expect(learnerPage.getByText('Replace CSC201 with CSC204 for this term.')).toBeVisible();
        await courseOne.uncheck();
        await courseTwo.check();
        await learnerPage.getByRole('button', { name: 'Submit for approval' }).click();
        await expect(learnerPage.getByText('Awaiting review', { exact: true })).toBeVisible();

        const stale = await request.patch(`${path}/queue/${submitted.registration.id}`, {
            headers: reviewer, data: { decision: 'APPROVED', version: 1 },
        });
        expect(stale.status()).toBe(409);
        const addedInvoice = await create(request, '/api/payments/invoices', registrar, {
            studentId: student.id, registrationTermId: term.id, dueDate: '2027-02-10',
            items: [{ description: 'Term laboratory fee', unitPrice: 10 }],
        });
        const pending = await (await request.get(`${path}/mine`, { headers: learner })).json();
        const blockedApproval = await request.patch(`${path}/queue/${submitted.registration.id}`, {
            headers: reviewer, data: { decision: 'APPROVED', version: pending.registration.version },
        });
        expect(blockedApproval.status()).toBe(400);
        await create(request, '/api/payments', registrar, { invoiceId: addedInvoice.id, amount: 10, paymentMethod: 'CASH' });
        await lecturerPage.reload();
        await lecturerPage.getByRole('button', { name: 'Review', exact: true }).click();
        review = lecturerPage.getByRole('dialog', { name: 'Review registration' });
        await expect(review.getByText(/CSC204 · Operating Systems/)).toBeVisible();
        await review.getByRole('button', { name: 'Approve', exact: true }).click();
        await expect(lecturerPage.getByText('Registration approved.')).toBeVisible();

        await learnerPage.reload();
        await expect(learnerPage.getByText('Approved', { exact: true })).toBeVisible();
        await expect(learnerPage.getByText('CSC204 · Operating Systems')).toBeVisible();
        await expect(learnerPage.getByText(/Ada Okoro · STU-/)).toBeVisible();
        await expect(learnerPage.getByRole('button', { name: 'Print approved registration' })).toBeVisible();
    } finally {
        await learnerContext.close();
        await reviewerContext.close();
        const archived = await request.delete(`/api/schools/${school.id}`, { headers: platform });
        await expect(archived).toBeOK();
    }
});
