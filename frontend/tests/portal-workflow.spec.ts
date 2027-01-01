import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const api = (path: string) => `/api/${path}`;
const demoPassword = 'admin123';

async function signIn(page: Page, email: string, password: string) {
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({ timeout: 60_000 });
}

async function token(request: APIRequestContext, email: string, password: string): Promise<string> {
    const response = await request.post(api('auth/login'), { data: { email, password } });
    await expect(response).toBeOK();
    return (await response.json()).accessToken;
}

function authorization(accessToken: string) {
    return { Authorization: `Bearer ${accessToken}` };
}

test('an institution can enroll, mark attendance, publish grades and record a payment through its portal', async ({ page, request, browser }) => {
    test.setTimeout(240_000);
    const suffix = Date.now().toString(36);
    const email = `portal-admin-${suffix}@example.test`;
    const studentEmail = `portal-student-${suffix}@example.test`;
    const institution = `Lakeside Academy ${suffix}`;
    const password = 'local-workflow-example';
    const code = `TEST-${suffix}`;
    let schoolId: string | undefined;
    let platformToken: string | undefined;

    try {
        await signIn(page, 'superadmin@sms.com', demoPassword);
        platformToken = (await page.evaluate(() => localStorage.getItem('accessToken')))!;
        await page.getByRole('link', { name: 'Manage schools' }).click();
        await page.getByRole('button', { name: 'Add School' }).click();
        const setup = page.getByRole('dialog', { name: 'Add New School' });
        await setup.getByLabel('School Name').fill(institution);
        await setup.getByLabel('School Code').fill(code);
        await setup.getByLabel('Country').fill('Nigeria');
        await setup.getByLabel('First name').fill('Portal');
        await setup.getByLabel('Last name').fill('Administrator');
        await setup.getByLabel('Administrator email').fill(email);
        await setup.getByLabel('Initial password').fill(password);
        await setup.getByLabel('Academic year name').fill('School Year');
        await setup.getByLabel('Year starts').fill('2026-09-01');
        await setup.getByLabel('Year ends').fill('2027-08-31');
        const provisioning = page.waitForResponse((response) => response.url().endsWith('/api/schools/provision'));
        await setup.getByRole('button', { name: 'Create portal' }).click();
        const schoolResponse = await provisioning;
        expect(schoolResponse.ok(), await schoolResponse.text()).toBe(true);
        schoolId = (await schoolResponse.json()).id;
        await expect(page.getByRole('heading', { name: institution })).toBeVisible();

        await page.getByRole('button', { name: 'Account' }).click();
        await page.getByRole('menuitem', { name: 'Logout' }).click();
        await signIn(page, email, password);
        await expect(page.getByText(institution, { exact: true })).toBeVisible();
        const admin = (await page.evaluate(() => localStorage.getItem('accessToken')))!;
        const headers = authorization(admin);

        const demoAdmin = await token(request, 'admin@demoschool.edu', demoPassword);
        const forbiddenSchool = await request.get(api(`schools/${schoolId}`), { headers: authorization(demoAdmin) });
        expect(forbiddenSchool.status()).toBe(404);

        // Create a class and subject for the browser workflows below.
        const classroom = await request.post(api('classes'), { headers, data: { name: 'Grade 7 West', grade: '7' } });
        await expect(classroom).toBeOK();
        const subject = await request.post(api('subjects'), { headers, data: { name: 'Mathematics', code: 'MATH' } });
        await expect(subject).toBeOK();

        await page.getByRole('link', { name: 'Students', exact: true }).click();
        await page.getByRole('button', { name: 'Add Student' }).click();
        const addStudent = page.getByRole('dialog', { name: 'Add New Student' });
        await addStudent.getByLabel('First Name').fill('Ada');
        await addStudent.getByLabel('Last Name').fill('Example');
        await addStudent.getByLabel('Email').fill(studentEmail);
        await addStudent.getByLabel('Password').fill(password);
        await addStudent.getByRole('button', { name: 'Create' }).click();
        const studentRow = page.getByRole('row', { name: /Ada Example/ });
        await expect(studentRow).toBeVisible();
        await studentRow.getByRole('button', { name: 'Enroll student' }).click();
        const enrollment = page.getByRole('dialog', { name: 'Enroll Ada Example' });
        await enrollment.getByRole('combobox', { name: 'Class' }).fill('Grade 7 West');
        await page.getByRole('option', { name: 'Grade 7 West' }).click();
        await enrollment.getByRole('combobox', { name: 'Academic year' }).click();
        await page.getByRole('option', { name: 'School Year (current)' }).click();
        await enrollment.getByRole('button', { name: 'Enroll student' }).click();
        await expect(studentRow.getByText('Grade 7 West', { exact: true })).toBeVisible();

        await page.getByRole('link', { name: 'Attendance' }).click();
        await page.getByRole('combobox', { name: 'Class' }).click();
        await page.getByRole('option', { name: /Grade 7 West/ }).click();
        await page.getByRole('button', { name: 'Load Students' }).click();
        const attendanceRow = page.getByRole('row', { name: /Ada Example/ });
        await attendanceRow.getByRole('button', { name: 'Late' }).click();
        await page.getByRole('button', { name: 'Save Attendance' }).click();
        await expect(page.getByText('Attendance marked successfully!')).toBeVisible();
        await page.reload();
        await page.getByRole('combobox', { name: 'Class' }).click();
        await page.getByRole('option', { name: /Grade 7 West/ }).click();
        await page.getByRole('button', { name: 'Load Students' }).click();
        await expect(page.getByRole('row', { name: /Ada Example/ }).getByRole('button', { name: 'Late' })).toHaveAttribute('aria-pressed', 'true');

        await page.getByRole('link', { name: 'Exams' }).click();
        await page.getByRole('button', { name: 'Schedule Exam' }).click();
        const exam = page.getByRole('dialog', { name: 'Schedule New Exam' });
        await exam.getByLabel('Exam Name').fill('Algebra Quiz');
        await exam.getByRole('combobox', { name: 'Subject' }).click();
        await page.getByRole('option', { name: /Mathematics/ }).click();
        await exam.getByRole('combobox', { name: 'Academic year' }).click();
        await page.getByRole('option', { name: 'School Year' }).click();
        await exam.getByLabel('Exam Date').fill('2027-02-10');
        await exam.getByRole('button', { name: 'Create' }).click();
        await expect(page.getByRole('row', { name: /Algebra Quiz/ })).toBeVisible();

        await page.getByRole('link', { name: 'Grades' }).click();
        await page.getByRole('combobox', { name: 'Select Exam' }).click();
        await page.getByRole('option', { name: /Algebra Quiz/ }).click();
        await page.getByRole('combobox', { name: 'Class' }).click();
        await page.getByRole('option', { name: 'Grade 7 West' }).click();
        await page.getByRole('button', { name: 'Load Students' }).click();
        await page.getByRole('spinbutton', { name: 'Marks for Ada Example' }).fill('87');
        await page.getByRole('button', { name: 'Save Grades' }).click();
        await expect(page.getByText('Grades saved successfully!')).toBeVisible();
        await page.getByRole('button', { name: 'Publish exam grades' }).click();
        await expect(page.getByText('Grades published successfully!')).toBeVisible();

        await page.getByRole('link', { name: 'Fees & Payments' }).click();
        await page.getByRole('button', { name: 'Create invoice' }).click();
        const invoice = page.getByRole('dialog', { name: 'Create invoice' });
        await invoice.getByRole('combobox', { name: 'Student' }).fill('Ada');
        await page.getByRole('option', { name: /Ada Example/ }).click();
        await invoice.getByLabel('Due date').fill('2027-02-15');
        await invoice.getByLabel('Fee description').fill('Tuition');
        await invoice.getByLabel('Amount').fill('125.50');
        await invoice.getByRole('button', { name: 'Create invoice' }).click();
        await expect(page.getByText(/Invoice .* created/)).toBeVisible();
        await page.getByRole('button', { name: 'Record payment' }).click();
        const payment = page.getByRole('dialog', { name: 'Record payment' });
        await payment.getByLabel('Amount').fill('25.50');
        await payment.getByRole('button', { name: 'Record payment' }).click();
        await expect(page.getByText(/Payment .* recorded/)).toBeVisible();
        const invoiceRow = page.getByRole('row', { name: /Ada Example/ });
        await expect(invoiceRow.getByText('PARTIAL')).toBeVisible();
        await expect(invoiceRow.getByText('100.00', { exact: true })).toBeVisible();

        const student = await browser.newContext({ baseURL: test.info().project.use.baseURL });
        try {
            const studentPage = await student.newPage();
            await signIn(studentPage, studentEmail, password);
            const navigation = studentPage.getByRole('navigation', { name: 'Workspace navigation' });
            await navigation.getByRole('link', { name: 'Grades' }).click();
            await expect(studentPage.getByRole('row', { name: /Algebra Quiz/ })).toContainText('87');
            await navigation.getByRole('link', { name: 'Fees & Payments' }).click();
            await expect(studentPage.getByRole('row', { name: /Ada Example/ })).toContainText('100.00');
        } finally {
            await student.close();
        }
    } finally {
        if (schoolId && platformToken) {
            const archived = await request.delete(api(`schools/${schoolId}`), { headers: authorization(platformToken) });
            await expect(archived).toBeOK();
        }
    }
});
