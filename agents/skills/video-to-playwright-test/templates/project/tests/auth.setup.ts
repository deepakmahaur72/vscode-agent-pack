import { test as setup } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

/**
 * Logs in to Business Central and saves the session (storage state) to .auth/user_<project name>.json.
 * Run it with: npx playwright test --project=setup{{ENV}}
 * Sessions expire (MFA): rerun this when tests are redirected to the login page.
 */
setup('authenticate', async ({ page, baseURL }) => {
    setup.setTimeout(120000);

    const userName = process.env.USER_NAME || '';
    const password = process.env.PASSWORD || '';
    // Never log the password
    console.log(`login to BC with ${userName}`);
    console.log('go to ' + baseURL);
    await page.goto('');

    await page.getByRole('textbox', { name: 'Enter your email or phone' }).click({ timeout: 10000 });
    await page.getByRole('textbox', { name: 'Enter your email or phone' }).fill(userName);
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByPlaceholder('Password').click();
    await page.getByPlaceholder('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    // MFA: approve the sign-in request on your phone during this wait (or add the MFA steps here).
    // await expect(page.getByRole('heading', { name: 'Approve sign in request' })).toBeVisible();
    await page.waitForTimeout(30000);

    console.log('logged in');

    await page.context().storageState({ path: path.join(__dirname, '../.auth/user_' + setup.info().project.name + '.json') });
});

// https://playwright.dev/docs/auth
