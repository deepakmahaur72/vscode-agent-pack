import test, { expect, FrameLocator, Locator, Page } from '@playwright/test';
import * as fs from 'fs';
import * as yaml from 'yaml';

export class Helpers {
    readonly page: Page;
    readonly pageScriptingPane: Locator;
    readonly dialogForm: Locator;
    readonly mainContentFrame: FrameLocator;

    constructor(page: Page) {
        this.page = page;
        this.mainContentFrame = page.frameLocator('iframe[title="undefined"]');
        this.dialogForm = this.mainContentFrame.locator("form:not([aria-hidden])[controlname='Dialog']");
        this.pageScriptingPane = this.mainContentFrame.locator('div[class^="spa-pane"]');
    }

    async openPageScriptingPage() {
        console.log('Click Settings');
        try {
            await this.page.getByLabel('Settings').click({ timeout: 10000 });
        }
        catch {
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

    async playPageScriptingRecordings(recordingsNames: { name: string; description?: string; logSteps?: boolean }[]) {
        for (const recordingName of recordingsNames) {
            await this.openPageScriptingRecording(recordingName.name);

            if (recordingName.description)
                console.log('Running the recording to ' + recordingName.description);

            let resultMessage = '';
            await this.playPageScriptingRecording().then(value => { resultMessage = value!; });

            console.log('resultMessage: ' + resultMessage);

            if (resultMessage == "Script completed with warning(s).") {
                try {
                    await this.consoleLogWarningMesagesPageScripting();
                }
                catch (e) {
                    console.log(e);
                }
            } else {
                await expect.soft(this.page.locator('iframe[title="undefined"]').contentFrame().locator('#player-result')).toContainText('Script completed without errors.');
            }

            recordingName.logSteps = recordingName.logSteps == undefined ? true : recordingName.logSteps;
            if (recordingName.logSteps) {
                await this.consoleLogStepsListFromPageScripting();
            }
            await this.page.locator('iframe[title="undefined"]').contentFrame().getByLabel('Close recording').click();
            console.log('-'.repeat(30));
        }
    }

    async consoleLogWarningMesagesPageScripting() {
        let warningLocators = this.page.locator('iframe[title="undefined"]').contentFrame().locator("div[title]:has(.ms-TooltipHost  [data-icon-name='WarningSolid'])").all();
        for (const warningLocator of await warningLocators) {
            await warningLocator.textContent().then(value => {
                console.log('Step with warning: ', value);
            });
            await warningLocator.locator(".ms-TooltipHost  [data-icon-name='WarningSolid']").hover();
            try {
                await this.page.frameLocator('iframe[title="undefined"]').locator('.ms-Callout').getByRole('paragraph').textContent({ timeout: 5000 }).then(value => {
                    console.log('Warning message: ', value);
                });
            } catch {
            }
        }
        // remove the cursor away from the warning message tooltip, so it is not shown anymore, because the top warning message can cover the 'Close button'
        await this.page.frameLocator('iframe[title="undefined"]').locator('.spa-container').first().hover();
    }

    async openPageScriptingRecording(fileName: string) {
        console.log(`Opening recording: ${fileName}`);
        // await this.pageScriptingPane.locator('button').filter({ hasText: /^$/ }).click();
        try {
            await this.pageScriptingPane.locator('button i[data-icon-name="ChevronDown"]').click({ timeout: 5000 });
            console.log('Click menuitem Open recording');
            await this.page.frameLocator('iframe[title="undefined"]').getByRole('menuitem', { name: 'Open recording...' }).click({ timeout: 5000 });
        } catch {
            console.log('Dropdown button not found, trying again');
            await this.pageScriptingPane.locator('button i[data-icon-name="ChevronDown"]').click({ timeout: 5000 });
            console.log('Click menuitem Open recording');
            await this.page.frameLocator('iframe[title="undefined"]').getByRole('menuitem', { name: 'Open recording...' }).click({ timeout: 5000 });
        }
        await this.page.frameLocator('iframe[title="undefined"]').locator('input[type="file"]').first().setInputFiles(`./tests/recordings/${fileName}`);
    }

    async playPageScriptingRecording(downloadFile?: boolean): Promise<string | null> {
        console.log('Playing the recording');

        try {
            await this.pageScriptingPane.getByRole('button', { name: 'Play' }).click({ timeout: 5000 });
            await expect.soft(this.page.locator('iframe[title="undefined"]').contentFrame().locator(".ms-MessageBar-text[role='status']")).toContainText('Automation is running.', { timeout: 10000 }).then(async () => {
                console.log('Automation is running');
            });
        } catch {
            console.log('Try to click Play again, because the recording is not started');
            await this.pageScriptingPane.getByRole('button', { name: 'Play', description: 'Play', exact: true }).click({ timeout: 5000 });
            await expect.soft(this.page.locator('iframe[title="undefined"]').contentFrame().locator(".ms-MessageBar-text[role='status']")).toContainText('Automation is running.', { timeout: 10000 }).then(async () => {
                console.log('Automation is running');
            });
        }

        if (downloadFile) {
            await this.saveFileOnDownload();
        }

        return await this.pageScriptingPane.locator('#player-result').textContent();
    }

    async consoleLogStepsListFromPageScripting() {
        console.log('Getting all the steps from Page Scripting');
        let steps = this.pageScriptingPane.locator('[role="treeitem"]>div:has(.ms-TooltipHost)');
        await steps.allTextContents().then(value => {
            console.log('Steps: ', value);
        });
    }

    async getErrorFromTooltipPageScripting(stepTitle?: string) {
        // this.page.locator('iframe[title="undefined"]').contentFrame().locator("div[title='" + stepTitle + "'] .ms-TooltipHost  [data-icon-name='AlertSolid']").hover();
        this.page.locator('iframe[title="undefined"]').contentFrame().locator(".ms-TooltipHost [data-icon-name='AlertSolid']").hover();
        return await this.page.frameLocator('iframe[title="undefined"]').locator('.ms-Callout').textContent();
    }

    // Function to read, modify and save a YAML file
    modifyInputFieldValueYAMLFile(filePath: string, fieldName: string, newValue: string, options?: { newDescription?: string, stepType?: string, pageName?: string, stepNo?: number }) {
        // options.stepType = options.stepType ? options.stepType : 'input';
        // options.pageName = options.pageName ? options.pageName : '';
        let stepType = 'input';
        let pageName = '';
        let newDescription = '';
        let stepNo = -1; // default value for stepNo, -1 means all steps will be modified

        if (options) {
            if (options.stepType) {
                stepType = options.stepType;
            }
            if (options.pageName) {
                pageName = options.pageName;
            }
            if (options.newDescription) {
                newDescription = options.newDescription;
            }
            if (options.stepNo !== undefined) {
                stepNo = options.stepNo;
            }
        }
        console.log('stepNo ' + stepNo);
        // let pageName = options.pageName ? options.pageName : '';

        //  the number of found steps, increase with every found step, to be able to modify the n-th step (n = stepNo)
        let foundStepsQty = 0;

        console.log(`Modifying the value of the field '${fieldName}' with type '${stepType}' on the page '${pageName}' in the YAML file: ${filePath}`);
        try {
            // Load the YAML file
            const fileContents = fs.readFileSync(filePath, 'utf8');
            // Parse the YAML into a JavaScript object
            const data = yaml.parse(fileContents);

            // Access the 'steps' array and modify the specific step
            if (Array.isArray(data.steps)) {
                data.steps.forEach((step) => {
                    // Check if the step has a 'target' with page 'LSC Discount Offer' and field 'Description'
                    if (step.type === stepType && Array.isArray(step.target)) {
                        let toEdit = false;
                        step.target.forEach((t) => {
                            if ((pageName === '') || (pageName && t.page === pageName)) {
                                toEdit = true;
                            }
                            if (t.field === fieldName && toEdit) {
                                // increase the number of found steps
                                foundStepsQty++;
                                // if the stepNo is specified, only modify the step with the specified number
                                if ((stepNo < 0) || (foundStepsQty === stepNo)) {
                                    console.log(step);
                                    // Update the value of 'Description'
                                    step.value = newValue;
                                    if (newDescription) {
                                        step.description = newDescription;
                                        console.log(`Updated value for ${fieldName} field to: ${newValue} and description to: ${newDescription}`);
                                    } else {
                                        console.log(`Updated value for ${fieldName} field to: ${newValue}`);
                                    }
                                }
                            }
                        });
                    }

                    //check steps in scope
                    if (step.type === 'scope' && Array.isArray(step.steps)) {
                        step.steps.forEach((scopeStep) => {
                            if (scopeStep.type === stepType && Array.isArray(scopeStep.target)) {
                                let toEdit = false;
                                scopeStep.target.forEach((t) => {
                                    if ((pageName === '') || (pageName && t.page === pageName)) {
                                        toEdit = true;
                                    }
                                    if (t.field === fieldName && toEdit) {
                                        // increase the number of found steps
                                        foundStepsQty++;
                                        // if the stepNo is specified, only modify the step with the specified number
                                        if ((stepNo < 0) || (foundStepsQty === stepNo)) {
                                            console.log(scopeStep);
                                            // Update the value of 'Description'
                                            scopeStep.value = newValue;
                                            if (newDescription) {
                                                scopeStep.description = newDescription;
                                                console.log(`Updated value for ${fieldName} field to: ${newValue} and description to: ${newDescription}`);
                                            } else {
                                                console.log(`Updated value for ${fieldName} field to: ${newValue}`);
                                            }
                                        }
                                    }
                                });
                            }
                        });
                    }
                });
            }

            console.log('foundStepsQty: ', foundStepsQty);

            // Write the updated YAML back to the file
            fs.writeFileSync(filePath, yaml.stringify(data, { singleQuote: false }), 'utf8');

            console.log('YAML file updated successfully!');
        } catch (error) {
            console.error('Error reading or modifying the YAML file:', error);
        }
    }

    // Function to read a YAML file and get a field value
    getInputFieldValueYAMLFile(filePath: string, fieldName: string): string {
        let fieldValue = '';
        try {
            // Load the YAML file
            const fileContents = fs.readFileSync(filePath, 'utf8');
            // Parse the YAML into a JavaScript object
            const data = yaml.parse(fileContents);

            // Access the 'steps' array and modify the specific step
            if (Array.isArray(data.steps)) {
                data.steps.forEach((step) => {
                    // Check if the step has a 'target' with page 'LSC Discount Offer' and field 'Description'
                    if (step.type === 'input' && Array.isArray(step.target)) {
                        step.target.forEach((t) => {
                            if (t.field === fieldName) {
                                console.log(step);
                                // get the value of a field with fieldName
                                fieldValue = step.value;
                                console.log(`The value of ${fieldName} field is: ${fieldValue}`);
                            }
                        });
                    }

                    //check steps in scope
                    if (step.type === 'scope' && Array.isArray(step.steps)) {
                        step.steps.forEach((scopeStep) => {
                            if (scopeStep.type === 'input' && Array.isArray(scopeStep.target)) {
                                scopeStep.target.forEach((t) => {
                                    if (t.field === fieldName) {
                                        console.log(scopeStep);
                                        // get the value of a field with fieldName
                                        fieldValue = scopeStep.value;
                                        console.log(`The value of ${fieldName} field is: ${fieldValue}`);
                                    }
                                });
                            }
                        });
                    }
                });
            }
        } catch (error) {
            console.error('Error reading the YAML file:', error);
        }
        return fieldValue;
    }

    async saveFileOnDownload() {
        const downloadPromise = this.page.waitForEvent('download');
        const download = await downloadPromise;
        // Wait for the download process to complete and save the downloaded file somewhere.
        await download.saveAs('./tests/downloads/' + download.suggestedFilename());
        console.log('Downloaded file:', download.suggestedFilename());
    }

    async getValuesFromTableColumn(formControlName: string, columnHeaderName: string): Promise<string[]> {
        console.log('Getting values from table column: ' + columnHeaderName + ' on the page: ' + formControlName);
        // form controlname 
        let pageForm = this.page.frameLocator('iframe[title="undefined"]').locator("form:not([aria-hidden])[controlname='" + formControlName + "']");
        let pageTableHeaders = await pageForm.locator("thead:not([aria-hidden]) th").all();
        let headerNames = [];
        for (let header of pageTableHeaders) {
            await header.getAttribute('abbr').then(value => {
                // do not skip empty headers to count the column number correctly
                headerNames.push(value);
            });
        }

        console.log('Header Names: ', headerNames.toString());
        console.log('-'.repeat(30));

        // find the position of olumnHeaderName in headerNames array
        let columnNo = headerNames.indexOf(columnHeaderName) + 1;
        console.log(columnHeaderName + ' column no.: ', columnNo);

        // copy the values from the column cells
        let columnCellsLocators = await pageForm.locator("tbody tr td:nth-child(" + columnNo + ")").all();
        let columnCellsValues = [];
        for (let locator of columnCellsLocators) {
            await locator.textContent().then(async (value) => {
                console.log(columnHeaderName, value);
                columnCellsValues.push(value);
            });
        }
        return columnCellsValues;
    }

    async useSearchMenu(searchText: string) {
        console.log(`searching for ${searchText}`);

        await this.page.getByLabel('Search').click();
        try {
            await expect(this.page.frameLocator('iframe[title="undefined"]').getByRole('textbox', { name: 'Tell me what you want to do' })).
                toBeFocused({ timeout: 5000 });
        } catch {
            console.log('search box not focused');
            console.log('trying to click on Search again');
            await this.page.getByLabel('Search').click();
            await expect(this.page.frameLocator('iframe[title="undefined"]').getByRole('textbox', { name: 'Tell me what you want to do' })).
                toBeFocused({ timeout: 10000 });
        }

        await this.page.frameLocator('iframe[title="undefined"]').getByRole('textbox', { name: 'Tell me what you want to do' }).fill(searchText);
        await this.page.frameLocator('iframe[title="undefined"]').getByRole('gridcell').getByText(searchText, { exact: true }).click();
    }


    async getValueFromPageInspection(fieldNames: string[], pageSubformControlName?: string): Promise<string[]> {
        let pageInspectionForm = this.page.locator("form:not([aria-hidden])[controlname='Page Inspection']");

        await this.page.getByLabel('Help').click();
        await this.page.frameLocator('iframe[title="undefined"]').getByRole('button', { name: 'Help & Support' }).click();
        await this.page.frameLocator('iframe[title="undefined"]').getByLabel('Inspect pages and data').click();

        await expect(pageInspectionForm.getByLabel('Search', { exact: true })).toBeVisible({ timeout: 10000 });
        if (pageSubformControlName) {
            console.log('select subform to inspect: ' + pageSubformControlName)
            await this.page.frameLocator('iframe[title="undefined"]').locator(`div[controlname='${pageSubformControlName}']`).click();
        }

        await pageInspectionForm.getByLabel('Search', { exact: true }).click();

        let fieldValues: string[] = [];
        for (const fieldName of fieldNames) {
            await pageInspectionForm.getByLabel('Search Page Inspection Fields').fill('');
            await pageInspectionForm.getByLabel('Search Page Inspection Fields').fill(fieldName);
            await pageInspectionForm.getByLabel('Search Page Inspection Fields').press('Tab');

            await pageInspectionForm.locator(`div[title*='${fieldName}'] + div div:nth-child(1)`).first().textContent({ timeout: 5000 }).
                then(value => {
                    fieldValues.push(value!);
                    console.log(fieldName + ' value copied from Page Inspection: ', value);
                });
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

    async expandLinesTab(formControlName: string, tableCaption: string) {
        let cardPageForm = this.page.frameLocator('iframe[title="undefined"]').locator(`form:not([aria-hidden])[controlname='${formControlName}']`);

        let isExpanded = true;
        await expect(cardPageForm.locator(`//table[@role='presentation']//caption[text()='${tableCaption}']/parent::table`)).toBeVisible()
            .catch(() => {
                console.log(`checking if ${tableCaption} tab is expanded`);
                isExpanded = false;
            });

        if (!isExpanded) {
            console.log(`trying to expand ${tableCaption} tab`);
            await cardPageForm.getByRole('heading', { name: tableCaption }).getByRole('button', { name: tableCaption }).click();
        }
        else {
            console.log(`${tableCaption} tab is expanded`);
        }
    }

    async expandFastTab(formControlName: string, fastTabCaption: string) {

        let cardPageForm = this.page.frameLocator('iframe[title="undefined"]').locator(`form:not([aria-hidden])[controlname='${formControlName}']`);

        try {
            console.log(`trying to expand ${fastTabCaption} tab`);
            await cardPageForm.locator(`//span[@aria-expanded='false']//span[text()='${fastTabCaption}']`).click();
        } catch {
            console.log('The tab:' + fastTabCaption + ' is already expanded');
        }
    }

    async hideFilterPane(formControlName: string) {
        let cardPageForm = this.page.frameLocator('iframe[title="undefined"]').locator(`form:not([aria-hidden])[controlname='${formControlName}']`);
        try {
            console.log('Hide the filter pane...');
            await cardPageForm.getByTitle('Hide the filter pane').click({ timeout: 5000 });
        } catch {
            console.log('Filter pane is already hidden...');
        }
    }

    /**
     * Lookup dialog search: click the Search menu item once, then fill the search box.
     * The fixed pauses before and after the fill are intentional: BC re-renders the dialog and `fill` hangs without them.
     */
    async searchInLookup(searchboxName: string, value: string) {
        const frame = this.page.frameLocator('iframe[title="undefined"]');
        await frame.getByRole('menuitem', { name: 'Search', description: 'Alt, zq' }).click();
        await this.page.waitForTimeout(2000);
        await frame.getByRole('searchbox', { name: searchboxName }).fill(value);
        await this.page.waitForTimeout(2000);
    }

    /**
     * Generic lookup selection for any field (customer, vendor, item, style, location, ...):
     * open the field's dropdown/lookup, search for the value, confirm with OK.
     * Take `openButton` and `searchbox` names from a Record-at-cursor recording; they differ per field
     * (e.g. "Select from full list" / "Search Select - Vendors", "Choose a value for Style No." / "Search Styles").
     */
    async selectLookupValue(opts: { field: string; openButton: string; dialog?: string; searchbox: string; value: string }) {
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
    async clickPageAction(pageCaption: string | RegExp, action: string) {
        const frame = this.page.frameLocator('iframe[title="undefined"]');
        await frame.getByLabel(pageCaption, { exact: typeof pageCaption === 'string' }).getByRole('button', { name: action, exact: true }).click();
    }

    /**
     * Matrix quantity entry: finds the item row in "Colors and sizes" (scrolling it into view),
     * asserts it exists, selects that row via its row-selector cell (BC only renders the editable
     * textbox on the selected row), then fills the quantity.
     */
    async fillMatrixQuantity(itemNo: string, size: string, quantity: string) {
        const frame = this.page.frameLocator('iframe[title="undefined"]');
        const itemCell = frame.getByText(itemNo, { exact: true }).first();
        await itemCell.waitFor({ state: 'attached', timeout: 30000 });
        await itemCell.scrollIntoViewIfNeeded();
        await expect(itemCell, `Item ${itemNo} not found in the matrix`).toBeVisible();

        const row = frame.locator('tr').filter({ has: frame.getByText(itemNo, { exact: true }) }).first();
        const qty = row.getByRole('textbox', { name: size, exact: true });
        if (!(await qty.isVisible().catch(() => false))) {
            // Same cell the Record-at-cursor click hit (the row's selector cell), found via the item row instead of tr:nth-child(7)
            await row.locator('td[class*="edit-mode-grid"]').first().click();
        }
        await expect(qty, `Quantity box for ${itemNo} / size ${size} not editable`).toBeVisible({ timeout: 10000 });
        await qty.click();
        await qty.fill(quantity);
        await qty.press('Enter');
    }

    async waitForBCHomePage() {
        await expect(this.page.getByRole('button', { name: 'Search' }).first()).toBeVisible({ timeout: 60000 });
        const frame = this.page.frameLocator('iframe[title="undefined"]');
        // Optional license / information dialogs block the home page
        for (let i = 0; i < 3; i++) {
            const ok = frame.locator("form:not([aria-hidden])[controlname='Dialog']").getByRole('button', { name: 'OK' });
            if (!(await ok.isVisible({ timeout: 3000 }).catch(() => false))) break;
            await ok.click();
        }
        await expect(frame.getByRole('heading', { name: 'Activities', exact: true })).toBeVisible({ timeout: 60000 });
    }

    async HandleLicenseWarning(licenseExpiresIsShown: boolean) {
        // form controlname="Dialog"
        let dialogForm = this.page.frameLocator('iframe[title="undefined"]').locator("form:not([aria-hidden])[controlname='Dialog']");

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
}

export default Helpers;