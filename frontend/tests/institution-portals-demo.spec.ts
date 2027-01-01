import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

type Demo = {
    key: string;
    title: string;
    accounts: { role: string; email: string; sample: boolean }[];
};
const file = process.env.PORTAL_DEMO_REPORT;
const data = file ? JSON.parse(readFileSync(file, 'utf8')) as { password: string; institutions: Demo[] } : undefined;

async function signIn(page: Page, email: string, password: string) {
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({ timeout: 60_000 });
}

for (const institution of data?.institutions ?? []) {
    for (const account of institution.accounts.filter(({ sample }) => sample)) {
        test(`${institution.key} ${account.role} can sign in and reach their workflow`, async ({ page }) => {
            test.setTimeout(130_000);
            await signIn(page, account.email, data!.password);
            await expect(page.getByText(institution.title, { exact: true })).toBeVisible();
            const navigation = page.getByRole('navigation', { name: 'Workspace navigation' });
            const nav = (name: string) => navigation.getByRole('link', { name, exact: true });

            if (account.role === 'Administrator') {
                await nav('Portal settings').click();
                await expect(page.getByRole('heading', { name: 'Portal designer' })).toBeVisible({ timeout: 45_000 });
                await expect(page.getByLabel('Portal title')).toHaveValue(institution.title);
            } else if (institution.key === 'university') {
                const custom = account.role === 'Learner' ? 'Registration Readiness' : 'Department Review Desk';
                await nav(custom).click();
                await expect(page.getByRole('heading', { name: custom })).toBeVisible({ timeout: 45_000 });
                await expect(page.getByRole('checkbox').first()).toBeChecked();
                await nav('Course Registration').click();
                if (account.role === 'Learner') {
                    await expect(page.getByText('Approved', { exact: true })).toBeVisible({ timeout: 45_000 });
                    await expect(page.getByRole('button', { name: 'Print approved registration' })).toBeVisible();
                } else {
                    await expect(page.getByRole('heading', { name: /registration/i }).first()).toBeVisible({ timeout: 45_000 });
                    await expect(page.getByRole('button', { name: 'Review', exact: true })).toBeVisible();
                }
            } else if (account.role === 'Learner' || account.role === 'Guardian') {
                const primary = institution.key === 'primary';
                if (primary && account.role === 'Guardian') {
                    await nav('Family Start Guide').click();
                    await expect(page.getByRole('checkbox', { name: /Confirm pickup/ })).toBeChecked({ timeout: 45_000 });
                }
                if (primary && account.role === 'Learner') await expect(nav('Family Start Guide')).toHaveCount(0);
                if (!primary && account.role === 'Learner') {
                    await nav('Boarding Handbook').click();
                    await expect(page.getByRole('heading', { name: 'Boarding Handbook' })).toBeVisible({ timeout: 45_000 });
                    await nav('Exam Readiness').click();
                    await expect(page.getByRole('checkbox', { name: /Review the exam timetable/ })).toBeChecked();
                }
                await nav(primary ? 'Progress' : 'Term Results').click();
                await expect(page.getByRole('row', { name: primary ? /Reading progress check/ : /Second term Mathematics/ })).toContainText('91', { timeout: 45_000 });
                await nav(primary ? 'Family Fees' : 'Bursary').click();
                await expect(page.getByRole('row', { name: /Ada Okoro/ })).toContainText('PARTIAL', { timeout: 45_000 });
            } else {
                await nav('Attendance').click();
                await expect(page.getByRole('heading', { name: 'Attendance' })).toBeVisible({ timeout: 45_000 });
                await page.getByRole('combobox', { name: 'Class' }).click();
                await page.getByRole('option', { name: institution.key === 'primary' ? /Primary 1/ : /JSS 1/ }).click();
                await page.getByRole('button', { name: 'Load Students' }).click();
                await expect(page.getByRole('row', { name: /Ada Okoro/ })).toBeVisible();
            }
        });
    }
}

test('a designer can publish and roll back a portal without requesting AI', async ({ page, request }) => {
    test.setTimeout(240_000);
    const localPassword = 'local-designer-browser';
    const suffix = Date.now().toString(36);
    const email = `designer-${suffix}@example.test`;
    const login = await request.post('/api/auth/login', { data: { email: 'superadmin@sms.com', password: 'admin123' } });
    await expect(login).toBeOK();
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const setup = await request.post('/api/schools/provision', { headers, data: {
        name: 'Designer test', code: `DESIGN-${suffix}`, country: 'Nigeria', adminEmail: email,
        adminFirstName: 'Demo', adminLastName: 'Designer', adminPassword: localPassword,
        academicYearName: 'Academic year', academicYearStart: '2026-09-01', academicYearEnd: '2027-08-31', termType: 'TRIMESTER',
    } });
    await expect(setup).toBeOK();
    const { id } = await setup.json();
    try {
        const previews: string[] = [];
        page.on('request', (outgoing) => { if (outgoing.url().endsWith('/portal/preview')) previews.push(outgoing.url()); });
        await signIn(page, email, localPassword);
        const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
        await nav.getByRole('link', { name: 'Portal settings' }).click();
        const design = page.getByRole('region', { name: 'Portal designer' });
        await design.getByLabel('Portal title').fill('Harbour Learning Portal');
        await design.getByLabel('Custom accent').fill('#22568A');
        await design.getByLabel('Monogram').fill('HLP');
        await design.getByRole('combobox', { name: 'Navigation' }).click();
        await page.getByRole('option', { name: 'Top bar' }).click();
        await design.getByText('Student intake fields', { exact: true }).click();
        await design.getByRole('button', { name: 'Add intake field' }).click();
        await design.getByLabel('Field label').fill('Pickup group');
        await design.getByLabel('Field key').fill('pickup_group');
        await design.getByLabel('Required on intake').check();
        await design.getByText('Custom sections', { exact: true }).click();
        await design.getByRole('button', { name: 'Add section', exact: true }).click();
        await design.getByLabel('Section title').fill('Orientation Checklist');
        await design.getByLabel('Section instructions').fill('Complete orientation tasks before term starts.');
        await design.getByRole('button', { name: 'Add checklist item' }).click();
        await design.getByLabel('Checklist item').fill('Read the school handbook');
        await design.getByRole('button', { name: 'Review design' }).click();
        const review = page.getByRole('region', { name: 'Proposed portal changes' });
        await expect(review.getByText('Designer draft')).toBeVisible();
        await expect(review.getByText(/Add student field Pickup group/)).toBeVisible();
        await review.getByRole('button', { name: 'Publish changes' }).click();
        await expect(page.getByText('Portal version 1 is live.')).toBeVisible();
        await expect(page.getByRole('banner').getByText('Harbour Learning Portal')).toBeVisible();
        await expect(page.getByRole('banner').getByRole('navigation', { name: 'Workspace navigation' })).toBeVisible();
        await nav.getByRole('link', { name: 'Orientation Checklist' }).click();
        await page.getByRole('checkbox', { name: 'Read the school handbook' }).click({ timeout: 45_000 });
        await expect(page.getByText('1 of 1 complete')).toBeVisible({ timeout: 45_000 });
        await page.reload();
        await expect(page.getByRole('checkbox', { name: 'Read the school handbook' })).toBeChecked();
        const sectionUrl = page.url();
        await nav.getByRole('link', { name: 'Portal settings' }).click();
        await design.getByText('Custom sections', { exact: true }).click();
        await design.getByRole('button', { name: 'Remove section' }).click();
        await design.getByRole('button', { name: 'Review design' }).click();
        await expect(review.getByText('Remove section Orientation Checklist')).toBeVisible();
        await review.getByRole('button', { name: 'Publish changes' }).click();
        await expect(page.getByText('Portal version 2 is live.')).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Orientation Checklist' })).toHaveCount(0);
        await page.goto(sectionUrl);
        await expect(page.getByText('This section is unavailable.')).toBeVisible();
        await nav.getByRole('link', { name: 'Portal settings' }).click();
        await page.getByRole('listitem').filter({ hasText: 'Version 1 ·' }).getByRole('button', { name: 'Restore' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Restore version' }).click();
        await expect(page.getByText('Restored version 1 as version 3.')).toBeVisible();
        await nav.getByRole('link', { name: 'Orientation Checklist' }).click();
        await expect(page.getByRole('checkbox', { name: 'Read the school handbook' })).toBeChecked();
        await nav.getByRole('link', { name: 'Portal settings' }).click();
        await page.getByRole('listitem').filter({ hasText: 'Version 0 · Default portal' }).getByRole('button', { name: 'Restore' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Restore version' }).click();
        await expect(page.getByText('Restored version 0 as version 4.')).toBeVisible();
        await expect(page.getByRole('banner').getByRole('navigation', { name: 'Workspace navigation' })).toHaveCount(0);
        expect(previews).toEqual([]);
    } finally {
        await expect(await request.delete(`/api/schools/${id}`, { headers })).toBeOK();
    }
});
