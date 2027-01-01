import { expect, test } from '@playwright/test';

test('a school administrator can publish and roll back scoped, validated portal settings', async ({ page, request }) => {
    test.setTimeout(180_000);
    const login = async (email: string, password: string) => {
        const response = await request.post('/api/auth/login', { data: { email, password } });
        await expect(response).toBeOK();
        return { Authorization: `Bearer ${(await response.json()).accessToken}` };
    };
    const platform = await login('superadmin@sms.com', 'admin123');
    const demoAdmin = await login('admin@demoschool.edu', 'admin123');
    const stamp = Date.now().toString(36);
    const email = `custom-admin-${stamp}@example.test`;
    const studentEmail = `custom-learner-${stamp}@example.test`;
    const password = 'local-customization-test';
    const schoolName = `Default Institute ${stamp}`;
    const provisioned = await request.post('/api/schools/provision', { headers: platform, data: {
        name: schoolName, code: `CONFIG-${stamp}`, country: 'Nigeria',
        adminEmail: email, adminPassword: password, adminFirstName: 'Portal', adminLastName: 'Editor',
        academicYearName: 'Academic year', academicYearStart: '2027-01-01', academicYearEnd: '2027-12-31', termType: 'SEMESTER',
    } });
    await expect(provisioned).toBeOK();
    const { id: schoolId } = await provisioned.json();

    try {
        const admin = await login(email, password);
        const initialOutside = await request.get('/api/portal/configuration', { headers: demoAdmin });
        await expect(initialOutside).toBeOK();
        const outside = await initialOutside.json();

        await page.goto('/login', { waitUntil: 'networkidle' });
        await page.getByLabel('Email Address').fill(email);
        await page.getByLabel('Password', { exact: true }).fill(password);
        await page.getByRole('button', { name: 'Sign In', exact: true }).click();
        const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
        await nav.getByRole('link', { name: 'Portal settings' }).click();
        await page.getByLabel('What would you like to change?').fill([
            'Set the portal title to "Engineering Campus".',
            'Use the plum theme.',
            'Rename students to "Learners".',
            'Hide payments.',
            'Add a required text field called "Degree programme".',
        ].join(' '));
        await page.getByRole('button', { name: 'Preview changes' }).click();
        await expect(page.getByRole('heading', { name: 'Review changes' })).toBeVisible();
        await expect(page.getByText('Local rules preview', { exact: true })).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Students', exact: true })).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Fees & Payments' })).toBeVisible();
        await page.getByRole('button', { name: 'Publish changes' }).click();
        await expect(page.getByText('Portal version 1 is live.')).toBeVisible();
        await expect(page.getByText('Engineering Campus', { exact: true })).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Learners' })).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Fees & Payments' })).toHaveCount(0);

        const disabled = await request.get('/api/payments/invoices', { headers: admin });
        expect(disabled.status()).toBe(403);
        const unchangedOutside = await request.get('/api/portal/configuration', { headers: demoAdmin });
        expect(await unchangedOutside.json()).toEqual(outside);

        const student = { email: studentEmail, password, firstName: 'Ada', lastName: 'Student' };
        const invalidStudent = await request.post('/api/students', { headers: admin, data: student });
        expect(invalidStudent.status()).toBe(400);

        await nav.getByRole('link', { name: 'Learners' }).click();
        await expect(page.getByRole('heading', { name: 'Learners' })).toBeVisible({ timeout: 30_000 });
        await page.getByRole('button', { name: 'Add Student' }).click();
        const form = page.getByRole('dialog', { name: 'Add New Student' });
        await form.getByLabel('First Name').fill(student.firstName);
        await form.getByLabel('Last Name').fill(student.lastName);
        await form.getByLabel('Email').fill(student.email);
        await form.getByLabel('Password').fill(student.password);
        await form.getByLabel('Degree programme').fill('Mechanical Engineering');
        const created = page.waitForResponse((response) => response.url().endsWith('/api/students') && response.request().method() === 'POST');
        await form.getByRole('button', { name: 'Create' }).click();
        const createdResponse = await created;
        expect(createdResponse.ok(), await createdResponse.text()).toBe(true);
        const { id: studentId, customFields } = await createdResponse.json();
        expect(customFields).toEqual({ degree_programme: 'Mechanical Engineering' });

        const studentAuth = await login(studentEmail, password);
        const attempt = await request.post('/api/portal/restore', { headers: studentAuth, data: { baseVersion: 1, version: 0 } });
        expect(attempt.status()).toBe(403);
        const current = await request.get('/api/portal/configuration', { headers: admin });
        const { configuration } = await current.json();
        expect(configuration.theme).toBe('plum');
        const stale = await request.post('/api/portal/publish', { headers: admin, data: { baseVersion: 0, configuration } });
        expect(stale.status()).toBe(409);

        await nav.getByRole('link', { name: 'Portal settings' }).click();
        await page.getByRole('listitem').filter({ hasText: 'Version 0 · Default portal' }).getByRole('button', { name: 'Restore' }).click();
        await page.getByRole('dialog', { name: 'Restore version 0?' }).getByRole('button', { name: 'Restore version' }).click();
        await expect(page.getByText('Restored version 0 as version 2.')).toBeVisible();
        await expect(page.getByText(schoolName, { exact: true })).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Students', exact: true })).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Fees & Payments' })).toBeVisible();

        const preserved = await request.get(`/api/students/${studentId}`, { headers: admin });
        await expect(preserved).toBeOK();
        expect((await preserved.json()).customFields).toEqual(customFields);
        const enabled = await request.get('/api/payments/invoices', { headers: admin });
        await expect(enabled).toBeOK();
    } finally {
        const cleanup = await request.delete(`/api/schools/${schoolId}`, { headers: platform });
        await expect(cleanup).toBeOK();
    }
});
