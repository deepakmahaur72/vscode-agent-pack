/**
 * Reference implementations of the generic Business Central helpers used by the video-to-playwright-test skill.
 * NOT compiled or imported: copy the methods you are missing into the project's `pages/helpers.ts`
 * (inside the `Helpers` class, which has `this.page: Page` and imports `expect` from '@playwright/test').
 * Keep this file in sync with the best version found in any project (see "Helper sync" in SKILL.md).
 */

/**
 * Tell Me search + click the result. Many projects already have this exact code: if the project's version is
 * identical, SKIP it (see "Helper sync" in SKILL.md); copy it only when the project lacks it.
 */
// async useSearchMenu(searchText: string) {
//     console.log(`searching for ${searchText}`);
//
//     await this.page.getByLabel('Search').click();
//     try {
//         await expect(this.page.frameLocator('iframe[title="undefined"]').getByRole('textbox', { name: 'Tell me what you want to do' })).
//             toBeFocused({ timeout: 5000 });
//     } catch {
//         console.log('search box not focused');
//         console.log('trying to click on Search again');
//         await this.page.getByLabel('Search').click();
//         await expect(this.page.frameLocator('iframe[title="undefined"]').getByRole('textbox', { name: 'Tell me what you want to do' })).
//             toBeFocused({ timeout: 10000 });
//     }
//
//     await this.page.frameLocator('iframe[title="undefined"]').getByRole('textbox', { name: 'Tell me what you want to do' }).fill(searchText);
//     await this.page.frameLocator('iframe[title="undefined"]').getByRole('gridcell').getByText(searchText, { exact: true }).click();
// }

/**
 * Page Scripting helpers (need `readonly pageScriptingPane: Locator` set in the constructor:
 * `this.mainContentFrame.locator('div[class^="spa-pane"]')`, and `mainContentFrame = page.frameLocator('iframe[title="undefined"]')`).
 */

/** Log the step titles shown in the Page Scripting pane (useful to see where a recording stopped). */
export async function consoleLogStepsListFromPageScripting(this: any) {
    console.log('Getting all the steps from Page Scripting');
    const steps = this.pageScriptingPane.locator('[role="treeitem"]>div:has(.ms-TooltipHost)');
    await steps.allTextContents().then((value: string[]) => {
        console.log('Steps: ', value);
    });
}

/**
 * Read the error text of a failed Page Scripting step: hover the alert icon, then read the callout.
 * (`await` on hover added vs. the original project code, which could read the callout before it appeared.)
 */
export async function getErrorFromTooltipPageScripting(this: any, stepTitle?: string) {
    // Variant scoped to one step: div[title='<stepTitle>'] .ms-TooltipHost [data-icon-name='AlertSolid']
    await this.page.locator('iframe[title="undefined"]').contentFrame().locator(".ms-TooltipHost [data-icon-name='AlertSolid']").hover();
    return await this.page.frameLocator('iframe[title="undefined"]').locator('.ms-Callout').textContent();
}

/**
 * Lookup dialog search: click the Search menu item once, then fill the search box.
 * The fixed pauses are intentional: BC re-renders the dialog and `fill` hangs without them.
 */
export async function searchInLookup(this: { page: import('@playwright/test').Page }, searchboxName: string, value: string) {
    const frame = this.page.frameLocator('iframe[title="undefined"]');
    await frame.getByRole('menuitem', { name: 'Search', description: 'Alt, zq' }).click();
    await this.page.waitForTimeout(2000);
    await frame.getByRole('searchbox', { name: searchboxName }).fill(value);
    await this.page.waitForTimeout(2000);
}

/**
 * Generic lookup selection for any field (customer, vendor, item, style, location, ...).
 * `openButton` and `searchbox` names differ per field: take them from a Record-at-cursor recording
 * (e.g. "Select from full list" / "Search Select - Vendors", "Choose a value for Style No." / "Search Styles").
 */
export async function selectLookupValue(this: any, opts: { field: string; openButton: string; dialog?: string; searchbox: string; value: string }) {
    const frame = this.page.frameLocator('iframe[title="undefined"]');
    await frame.getByRole('combobox', { name: opts.field }).click();
    await frame.getByRole('button', { name: opts.openButton }).click();
    if (opts.dialog) {
        await expect(frame.getByRole('dialog', { name: opts.dialog })).toBeVisible({ timeout: 15000 });
    }
    await this.searchInLookup(opts.searchbox, opts.value);
    await frame.getByRole('button', { name: 'OK', exact: true }).click();
}

/** Click a document action (Release, Reopen, Post, Back, ...) scoped to one page so stacked pages don't clash. */
export async function clickPageAction(this: any, pageCaption: string | RegExp, action: string) {
    const frame = this.page.frameLocator('iframe[title="undefined"]');
    await frame.getByLabel(pageCaption, { exact: typeof pageCaption === 'string' }).getByRole('button', { name: action, exact: true }).click();
}

/**
 * Matrix quantity entry: find the item row (scroll into view), assert it exists, select the row via its
 * row-selector cell (BC only renders the editable textbox on the selected row), then fill the size column.
 */
export async function fillMatrixQuantity(this: any, itemNo: string, size: string, quantity: string) {
    const frame = this.page.frameLocator('iframe[title="undefined"]');
    const itemCell = frame.getByText(itemNo, { exact: true }).first();
    await itemCell.waitFor({ state: 'attached', timeout: 30000 });
    await itemCell.scrollIntoViewIfNeeded();
    await expect(itemCell, `Item ${itemNo} not found in the matrix`).toBeVisible();

    const row = frame.locator('tr').filter({ has: frame.getByText(itemNo, { exact: true }) }).first();
    const qty = row.getByRole('textbox', { name: size, exact: true });
    if (!(await qty.isVisible().catch(() => false))) {
        await row.locator('td[class*="edit-mode-grid"]').first().click();
    }
    await expect(qty, `Quantity box for ${itemNo} / size ${size} not editable`).toBeVisible({ timeout: 10000 });
    await qty.click();
    await qty.fill(quantity);
    await qty.press('Enter');
}

/** Home page ready: dismiss optional license/info dialogs, then wait for the exact "Activities" heading. */
export async function waitForBCHomePage(this: any) {
    await expect(this.page.getByRole('button', { name: 'Search' }).first()).toBeVisible({ timeout: 60000 });
    const frame = this.page.frameLocator('iframe[title="undefined"]');
    for (let i = 0; i < 3; i++) {
        const ok = frame.locator("form:not([aria-hidden])[controlname='Dialog']").getByRole('button', { name: 'OK' });
        if (!(await ok.isVisible({ timeout: 3000 }).catch(() => false))) break;
        await ok.click();
    }
    await expect(frame.getByRole('heading', { name: 'Activities', exact: true })).toBeVisible({ timeout: 60000 });
}

/* ------------------------------------------------------------------------------------------------
 * Promoted from project examples and reported working in their original tests; verify against the active BC version before reuse.
 * ------------------------------------------------------------------------------------------------ */

/** Dismiss the "program license" / "LS Central license" dialogs shown after login (call before the first action). */
export async function HandleLicenseWarning(this: any, licenseExpiresIsShown: boolean) {
    const dialogForm = this.page.frameLocator('iframe[title="undefined"]').locator("form:not([aria-hidden])[controlname='Dialog']");

    if (licenseExpiresIsShown) {
        await this.page.waitForTimeout(10000);
        console.log('Checking for license expiration message...');
        try {
            await expect(dialogForm).toContainText(/.*Your program license.*/, { timeout: 15000 }).then
                (async () => {
                    console.log('License expiration message detected.');
                    console.log('Message Displayed: ' + await dialogForm.textContent());
                    await dialogForm.getByRole('button', { name: 'OK' }).click({ timeout: 5000 });
                    console.log('Clicked OK button on license expiration dialog.');
                });
        } catch {
            console.log('No license expiration message found.');
            licenseExpiresIsShown = false;
        }

        await this.page.waitForTimeout(2000);
        console.log('Checking for LS Central license message...');
        try {
            await expect(dialogForm).toContainText(/.*LS Central license.*/, { timeout: 15000 }).then
                (async () => {
                    console.log('LS Central license message detected.');
                    console.log('Message Displayed: ' + await dialogForm.textContent());
                    await dialogForm.getByRole('button', { name: 'OK' }).click({ timeout: 5000 });
                    console.log('Clicked OK button on LS Central license dialog.');
                }).catch(async () => {
                    console.log('Message Displayed: ' + await dialogForm.textContent({ timeout: 5000 }));
                });
        } catch {
            console.log('No LS Central license message found.');
            licenseExpiresIsShown = false;
        }
    }
}

/** Expand a Lines-style FastTab (table with caption) unless it is already expanded. `formControlName` = page's form controlname. */
export async function expandLinesTab(this: any, formControlName: string, tableCaption: string) {
    const cardPageForm = this.page.frameLocator('iframe[title="undefined"]').locator(`form:not([aria-hidden])[controlname='${formControlName}']`);

    let isExpanded = true;
    await expect(cardPageForm.locator(`//table[@role='presentation']//caption[text()='${tableCaption}']/parent::table`)).toBeVisible()
        .catch(() => {
            console.log(`checking if ${tableCaption} tab is expanded`);
            isExpanded = false;
        });

    if (!isExpanded) {
        console.log(`trying to expand ${tableCaption} tab`);
        await cardPageForm.getByRole('heading', { name: tableCaption }).getByRole('button', { name: tableCaption }).click();
    } else {
        console.log(`${tableCaption} tab is expanded`);
    }
}

/** Expand a collapsed FastTab by caption (no-op when already expanded). */
export async function expandFastTab(this: any, formControlName: string, fastTabCaption: string) {
    const cardPageForm = this.page.frameLocator('iframe[title="undefined"]').locator(`form:not([aria-hidden])[controlname='${formControlName}']`);

    try {
        console.log(`trying to expand ${fastTabCaption} tab`);
        await cardPageForm.locator(`//span[@aria-expanded='false']//span[text()='${fastTabCaption}']`).click();
    } catch {
        console.log('The tab:' + fastTabCaption + ' is already expanded');
    }
}

/** Hide the filter pane of a list page (no-op when already hidden). */
export async function hideFilterPane(this: any, formControlName: string) {
    const cardPageForm = this.page.frameLocator('iframe[title="undefined"]').locator(`form:not([aria-hidden])[controlname='${formControlName}']`);
    try {
        console.log('Hide the filter pane...');
        await cardPageForm.getByTitle('Hide the filter pane').click({ timeout: 5000 });
    } catch {
        console.log('Filter pane is already hidden...');
    }
}

/** Read all cell values of one column of the page's list/table, by column header (abbr attribute). */
export async function getValuesFromTableColumn(this: any, formControlName: string, columnHeaderName: string): Promise<string[]> {
    console.log('Getting values from table column: ' + columnHeaderName + ' on the page: ' + formControlName);
    const pageForm = this.page.frameLocator('iframe[title="undefined"]').locator("form:not([aria-hidden])[controlname='" + formControlName + "']");
    const pageTableHeaders = await pageForm.locator("thead:not([aria-hidden]) th").all();
    const headerNames: (string | null)[] = [];
    for (const header of pageTableHeaders) {
        // do not skip empty headers to count the column number correctly
        headerNames.push(await header.getAttribute('abbr'));
    }

    const columnNo = headerNames.indexOf(columnHeaderName) + 1;
    console.log(columnHeaderName + ' column no.: ', columnNo);

    const columnCellsLocators = await pageForm.locator("tbody tr td:nth-child(" + columnNo + ")").all();
    const columnCellsValues: string[] = [];
    for (const locator of columnCellsLocators) {
        columnCellsValues.push((await locator.textContent()) ?? '');
    }
    return columnCellsValues;
}

/** Read field values through Help > Inspect pages and data (Page Inspection), then close it. Useful to read values not shown on the page. */
export async function getValueFromPageInspection(this: any, fieldNames: string[], pageSubformControlName?: string): Promise<string[]> {
    const pageInspectionForm = this.page.locator("form:not([aria-hidden])[controlname='Page Inspection']");

    await this.page.getByLabel('Help').click();
    await this.page.frameLocator('iframe[title="undefined"]').getByRole('button', { name: 'Help & Support' }).click();
    await this.page.frameLocator('iframe[title="undefined"]').getByLabel('Inspect pages and data').click();

    await expect(pageInspectionForm.getByLabel('Search', { exact: true })).toBeVisible({ timeout: 10000 });
    if (pageSubformControlName) {
        console.log('select subform to inspect: ' + pageSubformControlName);
        await this.page.frameLocator('iframe[title="undefined"]').locator(`div[controlname='${pageSubformControlName}']`).click();
    }

    await pageInspectionForm.getByLabel('Search', { exact: true }).click();

    const fieldValues: string[] = [];
    for (const fieldName of fieldNames) {
        await pageInspectionForm.getByLabel('Search Page Inspection Fields').fill('');
        await pageInspectionForm.getByLabel('Search Page Inspection Fields').fill(fieldName);
        await pageInspectionForm.getByLabel('Search Page Inspection Fields').press('Tab');

        const value = await pageInspectionForm.locator(`div[title*='${fieldName}'] + div div:nth-child(1)`).first().textContent({ timeout: 5000 });
        fieldValues.push(value!);
        console.log(fieldName + ' value copied from Page Inspection: ', value);
    }

    try {
        await this.page.frameLocator('iframe[title="undefined"]').getByLabel('Close', { exact: true }).click({ timeout: 5000 });
    } catch {
        console.log('Close button not found');
    }
    console.log('Trying to close the Page Inspection form');
    await pageInspectionForm.locator("div[title='Close the page']").click({ timeout: 5000 });
    await expect(pageInspectionForm).not.toBeVisible({ timeout: 2000 });

    return fieldValues;
}

/** Save the next browser download to ./tests/downloads/ (call right BEFORE the action that triggers the download is awaited elsewhere). */
export async function saveFileOnDownload(this: any) {
    const download = await this.page.waitForEvent('download');
    await download.saveAs('./tests/downloads/' + download.suggestedFilename());
    console.log('Downloaded file:', download.suggestedFilename());
}

/* ---- Page Scripting player (open Settings > Page scripting, load a YAML recording from ./tests/recordings, play it) ---- */

export async function openPageScriptingPage(this: any) {
    console.log('Click Settings');
    try {
        await this.page.getByLabel('Settings').click({ timeout: 10000 });
    } catch {
        console.log('Settings button not found. Page is probably not loaded yet. Wait for 10 seconds. Try again.');
        await this.page.waitForTimeout(10000);
        await this.page.getByLabel('Settings').click({ timeout: 30000 });
    }
    try {
        console.log('Trying to click on Page scripting (Preview)');
        await this.page.getByRole('menuitem', { name: 'Page scripting (Preview)' }).click({ timeout: 5000 });
    } catch {
        console.log('Page scripting (Preview) not found, trying to click on Settings again');
        await this.page.getByLabel('Settings').click({ timeout: 10000 });
        await this.page.getByRole('menuitem', { name: 'Page scripting (Preview)' }).click({ timeout: 5000 });
    }
    await this.page.waitForTimeout(2000);
    console.log('Page Scripting page opened');
}

export async function openPageScriptingRecording(this: any, fileName: string) {
    console.log(`Opening recording: ${fileName}`);
    try {
        await this.pageScriptingPane.locator('button i[data-icon-name="ChevronDown"]').click({ timeout: 5000 });
        await this.page.frameLocator('iframe[title="undefined"]').getByRole('menuitem', { name: 'Open recording...' }).click({ timeout: 5000 });
    } catch {
        console.log('Dropdown button not found, trying again');
        await this.pageScriptingPane.locator('button i[data-icon-name="ChevronDown"]').click({ timeout: 5000 });
        await this.page.frameLocator('iframe[title="undefined"]').getByRole('menuitem', { name: 'Open recording...' }).click({ timeout: 5000 });
    }
    await this.page.frameLocator('iframe[title="undefined"]').locator('input[type="file"]').first().setInputFiles(`./tests/recordings/${fileName}`);
}

export async function playPageScriptingRecording(this: any, downloadFile?: boolean): Promise<string | null> {
    console.log('Playing the recording');
    const running = () => expect.soft(this.page.locator('iframe[title="undefined"]').contentFrame().locator(".ms-MessageBar-text[role='status']"))
        .toContainText('Automation is running.', { timeout: 10000 });
    try {
        await this.pageScriptingPane.getByRole('button', { name: 'Play' }).click({ timeout: 5000 });
        await running();
    } catch {
        console.log('Try to click Play again, because the recording is not started');
        await this.pageScriptingPane.getByRole('button', { name: 'Play', description: 'Play', exact: true }).click({ timeout: 5000 });
        await running();
    }

    if (downloadFile) {
        await this.saveFileOnDownload();
    }

    return await this.pageScriptingPane.locator('#player-result').textContent();
}

/** Log the steps that completed with a warning (hover each warning icon and print its callout). */
export async function consoleLogWarningMesagesPageScripting(this: any) {
    const warningLocators = this.page.locator('iframe[title="undefined"]').contentFrame().locator("div[title]:has(.ms-TooltipHost  [data-icon-name='WarningSolid'])").all();
    for (const warningLocator of await warningLocators) {
        console.log('Step with warning: ', await warningLocator.textContent());
        await warningLocator.locator(".ms-TooltipHost  [data-icon-name='WarningSolid']").hover();
        try {
            const message = await this.page.frameLocator('iframe[title="undefined"]').locator('.ms-Callout').getByRole('paragraph').textContent({ timeout: 5000 });
            console.log('Warning message: ', message);
        } catch {
            // no callout text for this step
        }
    }
    // move the cursor away so the warning tooltip does not cover the 'Close recording' button
    await this.page.frameLocator('iframe[title="undefined"]').locator('.spa-container').first().hover();
}

/** Play several recordings in a row, asserting "Script completed without errors." (warnings are logged, not failed). */
export async function playPageScriptingRecordings(this: any, recordingsNames: { name: string; description?: string; logSteps?: boolean }[]) {
    for (const recordingName of recordingsNames) {
        await this.openPageScriptingRecording(recordingName.name);

        if (recordingName.description)
            console.log('Running the recording to ' + recordingName.description);

        const resultMessage = await this.playPageScriptingRecording();
        console.log('resultMessage: ' + resultMessage);

        if (resultMessage == 'Script completed with warning(s).') {
            try {
                await this.consoleLogWarningMesagesPageScripting();
            } catch (e) {
                console.log(e);
            }
        } else {
            await expect.soft(this.page.locator('iframe[title="undefined"]').contentFrame().locator('#player-result')).toContainText('Script completed without errors.');
        }

        if (recordingName.logSteps ?? true) {
            await this.consoleLogStepsListFromPageScripting();
        }
        await this.page.locator('iframe[title="undefined"]').contentFrame().getByLabel('Close recording').click();
        console.log('-'.repeat(30));
    }
}

/*
 * NOT copied (project-specific, >100 lines, need `import * as fs from 'fs'` and `import * as yaml from 'yaml'`):
 *   modifyInputFieldValueYAMLFile(filePath, fieldName, newValue, options?)  - edit a typed value inside a Page Scripting YAML recording
 *   getInputFieldValueYAMLFile(filePath, fieldName)                         - read a typed value from a recording
 * See the project that contains them (look for these names in its pages/helpers.ts) when a flow needs to parameterize a recording.
 */

declare const expect: typeof import('@playwright/test').expect;
