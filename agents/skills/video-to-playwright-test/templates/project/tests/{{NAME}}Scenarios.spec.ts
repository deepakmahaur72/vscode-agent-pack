import { test, expect, Page } from '@playwright/test';
import Helpers from '../pages/helpers';

/**
 * {{NAME}} scenarios. One spec file per flow (e.g. PurchaseOrder.spec.ts); keep reusable steps in pages/helpers.ts.
 * Conventions:
 *  - BC content lives in iframe[title="undefined"] (see `bc` below).
 *  - Values that must be unique per document (e.g. Vendor Invoice No.) are generated inside the test.
 *  - Lookups: helpers.selectLookupValue(...), page-scoped buttons: helpers.clickPageAction(...).
 */
const bc = (page: Page) => page.frameLocator('iframe[title="undefined"]');

let helpers: Helpers;

test.beforeEach(async ({ page, baseURL }) => {
    test.setTimeout(90000);
    helpers = new Helpers(page);
    console.log('Project: ' + test.info().project.name + ' - test: ' + test.info().title);
    console.log('startTime:', new Date().toLocaleString('en-US', { hour12: false }));
    console.log('go to ' + baseURL + '?company={{COMPANY}}');
    await page.goto('?company={{COMPANY}}');
});

test.afterEach(async () => {
    console.log('endTime:', new Date().toLocaleString('en-US', { hour12: false }));
});

/** Smoke test: proves the login/session and the helpers work. Replace or extend with real flows. */
test('Home page opens', async ({ page }) => {
    await helpers.waitForBCHomePage();
    await expect(bc(page).getByRole('heading', { name: 'Activities', exact: true })).toBeVisible();
});

/*
Page Scripting example (recordings live in ./tests/recordings):

test('Play a Page Scripting recording', async ({ page }) => {
    test.setTimeout(120000);
    await helpers.HandleLicenseWarning(true);
    await helpers.openPageScriptingPage();
    await helpers.playPageScriptingRecordings([{ name: 'MyRecording.yml', description: 'do something' }]);
});
*/
