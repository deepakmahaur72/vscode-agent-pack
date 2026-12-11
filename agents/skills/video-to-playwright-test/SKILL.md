---
name: video-to-playwright-test
description: Recreate a screen recording (mp4) of a Business Central / LS Central flow as a Playwright test. Extracts frames with ffmpeg, replays the flow live via the Playwright MCP server, writes a .spec.ts, runs it and fixes errors. Use for BC/LS video-to-test workflows; use playwright-test-engineering for general Playwright work.
---

# Video → Playwright test

## Inputs (ask only if missing)
- Video path (.mp4) and environment URL (incl. company).
- Credentials/IDs needed in the flow (e.g. POS staff ID). Never hardcode secrets: use `.env` (`process.env.X`); non-secret IDs may have a fallback.
- Target spec file name (default: `tests/<ShortName>.spec.ts`).

## Efficiency rules
- **Preflight (one call)**: check `ffmpeg`/`ffprobe`, `node_modules`, `.env` keys, `.auth/*.json` session age, and that the Playwright MCP server is available. Stop early with a clear message if something is missing.
- **Frames**: use scene detection to avoid redundant frames: `ffmpeg -i v.mp4 -vf "select='gt(scene,0.06)',scale=1400:-1" -vsync vfr -q:v 4 frames\f%03d.jpg` (fall back to fps=1/2 if too few). Cap at about 40 frames; view them in one batch and write a numbered step list before touching the browser.
- **Batch tool calls**: view all frames in one parallel call; inspect many DOM elements in a single `browser_run_code_unsafe` instead of one call per element.
- **Reuse before writing**: search existing specs/helpers for the same flow or locator before adding new code. Add new reusable steps to `pages/helpers.ts`, not to the spec.
- **Locators**: role/label/text first, then stable ids; never nth/positions or coordinates. Use web-first assertions, no fixed `waitForTimeout` except for known noisy dialogs.
- **Fast feedback**: run with `--headed` off, `--workers=1`, `--retries=0`, `--reporter=list`; when iterating on a late step, use `test.step` + temporary `test.only`, and remove it before finishing. Use `--trace=retain-on-failure` and read the trace/error-context instead of guessing.
- **Idempotency**: generate unique data (timestamp suffix) for documents created in the flow; avoid hardcoded numbers that collide on reruns.
- **Stability check**: after green, rerun once (`--repeat-each=2`) to catch flakiness.

## Project standards, audit and suggestions
The standard project format (files, config, naming, conventions) is stored in `templates\` and explained in `standards.md` (read it, it also holds the **suggestion catalogue** with the better code for each common deviation). Use it like this:
1. **Audit existing projects**: with the helper sync, also run `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill folder>\audit-project.ps1" -Project "<project root>"` (read-only). It prints RISK / MISSING / DIFFERENT / NEW findings against the standard.
2. **Suggest, don't force**: show the user the findings in that order (RISK first) with the reason and the better code from `standards.md`. Change the project **only after the user says yes** (they may choose some and skip others). Mention DIFFERENT items briefly; they are not necessarily wrong. Warn about secrets in git, never rewrite git history on your own.
3. **When the user does something new** (a different config, structure, helper style, naming): don't just follow silently. If the standard has a better equivalent, say so with the code and let the user decide. If the user's way is as good or better, follow it for that project.
4. **Create in the standard format**: when the user asks you to create a project, config, spec, helper, auth file, etc., produce it in the stored format (scaffold script for whole projects; copy the pattern from `templates\project\` for single files), not from scratch.
5. **Maintain shared knowledge with approval**: identify verified improvements from NEW findings and good practices, explain the proposed generic change, and ask before promoting it into `templates\project\`, `standards.md`, `reference-helpers.ts`, or this skill. Never copy secrets, recordings, customer data, or environment-specific values into shared files.

## New BC / LS Central project scaffold
For a new BC / LS Central project, use the standard structure, files and code stored in `templates\`. Do not apply this domain-specific scaffold to unrelated Playwright projects. Never hand-write the BC project skeleton: generate it from `templates\` with the script, then adapt only what is project-specific.

1. Ask only for what is missing: project **Name** (no spaces, e.g. `Contoso`), BC **company**, environment **URL**, environment label (default `Sandbox`), and the target repo folder (default: a sibling of `Playwright_Skills`, named `Playwright_<Name>`).
2. Run: `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill folder>\new-project.ps1" -Target <repo folder> -Name <Name> -Company "<company>" -BaseUrl <url> [-Env Sandbox] -Install`
3. What it creates (and what each file is for):
   ```
   <Repo>\README.md, <Repo>.code-workspace        (workspace loads ../Playwright_Skills/skills)
   <Repo>\playwright\
     package.json, tsconfig.json                   standard dependencies/settings (@playwright/test, dotenv, yaml)
     playwright.config.ts                          projects: setup<Env> (login) + <Name><Env> (every *.spec.ts, storageState .auth\user_setup<Env>.json)
     .env (from .env.example)                      BASEURL prefilled; USER_NAME / PASSWORD empty, NEVER commit
     .gitignore                                    ignores .env, .auth\*, node_modules, reports, downloads
     .vscode\mcp.json, tasks.json                  Playwright MCP server; tasks for audit / helper scan / login / run tests
     .auth\                                        saved sessions
     pages\helpers.ts                              full helper class (same code as the reference helpers)
     tests\auth.setup.ts                           login + save session (never logs the password)
     tests\<Name>Scenarios.spec.ts                 smoke test + conventions + Page Scripting example
     tests\recordings\, tests\downloads\, test-data\
   ```
4. Tell the user to fill `USER_NAME`/`PASSWORD` in `.env` themselves (never ask for or write credentials), run `npx playwright test --project=setup<Env>` (MFA), then `git init`. Mention that the `.gitignore` keeps secrets and sessions out of git.
5. After scaffolding, continue with the normal workflow (helper sync, frames, spec). New specs go in `tests\<Flow>.spec.ts`; the config already matches every `*.spec.ts`, so `testMatch` needs no change in scaffolded projects.
6. **Keep the template current (self-upgrade):** whenever a generic helper is promoted into `reference-helpers.ts`, also add it (as a method) to `templates\project\pages\helpers.ts`; `scan-helpers.ps1` prints "TEMPLATE out of sync" when they differ. Improvements to config, `auth.setup.ts`, `.gitignore`, spec conventions or `package.json` that proved to work in a real project are copied into `templates\project\` too (keep `{{NAME}}`, `{{ENV}}`, `{{COMPANY}}`, `{{BASEURL}}`, `{{REPO}}`, `{{NAME_LOWER}}` tokens in place of project values; never copy `.env`, `.auth\*`, recordings or customer data into the template).
7. Existing BC project without this structure (or with secrets tracked in git): compare with the template, propose the missing files/ignores, and warn about tracked `.env` / `.auth\*.json` (suggest `git rm --cached` and rotating the password if the repo was shared). Don't rewrite git history without being asked.

## Workflow
1. **Helper sync (for BC projects, before writing or running a test)** — scan BOTH the helper files and the existing scenarios (specs):
   1. Run the scan: `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill folder>\scan-helpers.ps1" -Project "<project root, the folder with playwright.config.ts>"`. It lists every method/function in `pages\*.ts` (helpers/page objects) and `tests\*.ts` (inline functions and helper consts inside specs) and diffs the names against `reference-helpers.ts`:
      - **NEW** (in the project, not in the reference) → read the code. If it is generic (no hardcoded customers/pages/ids/companies) and known to work (used by passing tests), explain a proposed promotion and ask before copying it into `reference-helpers.ts` or adding it to this skill. Do not retain source project names or dates.
      - **MISSING** (in the reference, not in the project) → if the flow you are building needs it, copy it from `reference-helpers.ts` into the project's `helpers.ts` (adapt to the project's conventions) instead of re-inlining logic in the spec.
      - **COMMON** (same name in both) → if the body is identical, skip. If it differs, keep the better version in the reference (note the project in a comment) and follow the project's own version inside that project; record meaningful differences in "Known pitfalls".
   2. Specs matter too: a function defined inside a spec (e.g. `waitForHomePage`) that duplicates an existing helper under another name is a duplicate, not a new helper: don't promote it, reuse the helper. A spec-local function that is genuinely new and generic gets promoted like any NEW method.
   3. Don't promote: project-specific code (POS flows, one customer's scenario, hardcoded IDs), code that never ran green, or things that need extra packages without a note. **Keep the skill generic: never write a project, customer, vendor, item, tenant or company name into the skill files** (use placeholders or neutral examples such as `Contoso`), and don't name the source project in comments. Fix obvious bugs (e.g. a missing `await`) when promoting and say so in a comment. If a method is too long/specific to copy, leave a "NOT copied" pointer comment in the reference.
   4. Finish the sync by reporting helpers reused or copied into the current project and any shared promotion proposed or approved (see Report).
   Then read `playwright.config.ts` (projects, `testMatch`, storageState), `pages/helpers.ts` (check that selectors such as `POSlogin`, `POSiframe` match the actual UI version), and existing specs for conventions.
2. **Extract frames**: `ffprobe` for duration, then `ffmpeg -i video.mp4 -vf "fps=1/2,scale=1400:-1" -q:v 4 C:\Temp\frames\f%02d.jpg` (use fps=1 for short videos). View the frames in order and write down every step: clicks, typed values, dialogs, final state. Note anything the video skips (e.g. menu opened between two frames).
3. **Replay live with the Playwright MCP server** (`playwright-browser_*`): navigate to the URL (the MCP browser may already be signed in), perform each step, and inspect the DOM/ids (`browser_run_code_unsafe` with `page.frames()` + `evaluate`) to find stable locators. BC content lives in `iframe[title="undefined"]`; the Run POS dialog has a nested iframe (`internal:role=dialog[name="Run POS"i] >> iframe`). Prefer ids/roles/text over positions; match buttons by text (ids shift between versions).
4. **Handle environment noise** seen live but not in the video (e.g. Hardware Station/printer errors, "Printing" dialog with Close button in a nested iframe, extra OK dialogs). Make these steps tolerant (`.catch(() => {})` only for optional dialogs).
5. **Write the spec** (`test.setTimeout`, `page.goto('?company=...')`, comments only where needed). Add the file to `testMatch` of the right project in `playwright.config.ts` if needed.
6. **Run it**: `npx playwright test tests/<file> --project=<project> --reporter=list`. On failure: read the error/screenshot, fix locators/timing, rerun until green. Don't finish with a failing test.
7. **Self-review**: grep the spec for secrets, `waitForTimeout`, `test.only`, `console.log` debris, and positional locators; run `npx tsc --noEmit` if a tsconfig exists.
8. **Clean up**: remove `C:\Temp\frames`, close the POS session/leave the app in a clean state, keep secrets out of code.
9. **Skill upgrade**: if you hit a new, verified pitfall (selector change, new dialog, timing issue), explain the generic lesson and ask before adding it to "Known pitfalls". Do not commit; leave changes for the user to review.

## BC version compatibility (BC25 / BC28 / BC29+)
The UI looks the same across versions, but DOM ids, classes, attributes and some **field captions** change. Never rely on them.
- **Detect the version first** (footer/About, or the URL `/BC250/`, `/BC280/`, …) and record it in the spec header comment.
- **Locator order**: role + accessible name → label/caption → `data-*`/`controlname` → id. Never generated ids or classes.
- **Caption aliases**: pass a list of known captions and use the first one that is visible, instead of hardcoding one. Put this in `helpers.ts`:
  ```ts
  async fillFieldByAnyName(names: string[], value: string) {
      for (const name of names) {
          const f = this.mainContentFrame.getByRole('textbox', { name, exact: true });
          if (await f.isVisible().catch(() => false)) { await f.fill(value); return; }
      }
      throw new Error(`None of the fields found: ${names.join(', ')}`);
  }
  ```
  Usage: `['E-Mail', 'E-mail', 'Email']`, `['Country/Region Code', 'Country']`.
- **Alias table (known differences)**:
  | Older (≤BC25/28) | Newer (BC29) |
  |---|---|
  | `Email` | `E-Mail` (belgian/dutch variants `E-Mail` / `E-mail`) |
  | `Country` | `Country/Region Code` |
  | Back button without wait | `Back` with `waitFor` visible + `{ timeout: 5000 }`, no fixed 500 ms wait |
- **Prefer waiting for state** (`waitFor({state:'visible'})`) over `waitForTimeout`; BC29 renders slower after dialogs.
- **Auto-collect changes**: when a step fails on one version, diff the live DOM (accessible names via `page.getByRole(...).all()` + `ariaSnapshot()`) against the spec's captions, then add the new caption to the alias list and to the table above. Run the spec on every available BC version (`BASEURL` per project) before finishing and report which versions pass.
- Keep one spec for all versions; do not fork per version unless the flow itself differs.

## Actions that open a second tab (popup / new page)
Some BC actions (e.g. `TCOGPrepayOpenOnPOS`, "Open on POS") open a **new browser tab** instead of a dialog. The page-scripting recording that clicks the action runs in the *original* tab; the follow-up work (POS login, payment, …) must run in the *new* tab.

**Detect**: in the video/replay, the browser tab strip gains a tab, or the recording ends with a single `invoke` of an action and nothing after it. Confirm live with `context.on('page', ...)` / `browser_tabs`.

**Generic helper** (add once to `pages/helpers.ts`; works for any action that opens a tab):
```ts
async runAndCaptureNewTab(trigger: () => Promise<unknown>, timeout = 30000): Promise<Helpers> {
    const [newPage] = await Promise.all([
        this.page.context().waitForEvent('page', { timeout }), // register BEFORE triggering
        trigger(),
    ]);
    await newPage.waitForLoadState('domcontentloaded');
    return new Helpers(newPage);
}
```

**Usage in a spec**
```ts
const tab = await helpers.runAndCaptureNewTab(() =>
    helpers.playPageScriptingRecordings([{ name: '<OpenInNewTab>.yml' }]));
await tab.<flowOnNewTab>(/* args */);   // any helper/steps that belong to the new tab
await tab.page.close();                 // only if the flow doesn't close it
await page.bringToFront();
await helpers.playPageScriptingRecordings([{ name: '<NextStep>.yml' }]); // back on the original tab
```

**Rules**
1. Keep the recording that opens the tab **small and separate** (a single `invoke` step). Steps that stay on the original page go in their own recordings before/after.
2. Always register the page event **before** triggering (the helper does this); never click and then read `context.pages()[n]`.
3. Run follow-up steps only through the **new tab's** `Helpers` instance, never the original one.
4. Build the new-tab flow as a helper method: wait for load → login/auth if needed → tolerate optional popup-only dialogs (e.g. "not supported in the pop-up window", printer/hardware errors) with short timeouts → main actions → logout/close.
5. Use `waitForLoadState` or a visible element instead of `waitForTimeout` after the tab opens.
6. The new tab shares storageState only within the same `context`; a separate `browser.newContext()` does not.
7. For a true `window.open` the opener's `page.waitForEvent('popup')` also works; prefer `context` when unsure.
8. If the action may or may not open a tab depending on version/setup, race it: wait for the event with a short timeout and fall back to the current page.
9. Several tabs: track them by `url()`/title, close each when done, and `bringToFront()` the one you continue on.

## Known pitfalls
- Helper selectors can lag behind UI versions: verify them live before reuse.
- **Helpers differ per project.** Never assume a helper exists: run the Helper sync step (workflow 1) every time, and report which helpers were added to the project or promoted into the skill.
- MFA-backed sessions expire; refresh with the setup project instead of retrying the test.
- Optional dialogs (printing, Hardware Station) appear nondeterministically: handle with short-timeout tolerant steps.
- **Guessed locators fail in BC; prefer user-recorded ones.** Locators inferred from video frames often fail (action buttons mistaken for `menuitem`, bare `Back`, etc.). After the first failure on a step, ask the user to record just that step with "Record at cursor" and use that locator, tidied to a `frame` variable. Don't pile up `.or()`/`.first()` guesses.
- **Don't run the test in the background while the user is also running it**; wait for the user's output and fix from their error.
- **Not verified until it runs green.** Say so explicitly in the report if the user runs it themselves.
- **Lookup field variants:** the dropdown button name differs per field — Style No. uses "Choose a value for Style No." (inline cell), while header combobox fields like Vendor Name/Customer Name use "Select from full list", and the search box is named "Search Select - <Table>" (e.g. "Search Select - Vendors") or "Search <Table>" (e.g. "Search Styles"). Never guess these names: take them from a Record-at-cursor recording and pass them to `Helpers.selectLookupValue`.
- **Lookup search box (user-mandated recipe, use for EVERY customer/vendor/item/style/etc. lookup):** click the `Search` menu item **once**, `waitForTimeout(2000)`, `searchbox.fill(value)`, `waitForTimeout(2000)`, then click OK. Without the pauses `fill` hangs until timeout; clicking `Search` twice toggles the box off. Use `Helpers.searchInLookup('<Search box name>', value)` (in `pages/helpers.ts`), which does exactly this — don't re-inline it. Searching a short key from the name (e.g. the first word of a vendor name) is more reliable than the full name. These are the only accepted fixed waits. Wait for the dialog (`getByRole('dialog', { name: 'Select - Vendors' })`) before starting.
- Row accessible names are empty in BC lists, so don't match `getByRole('row', { name })` on cell text; use `gridcell`.
- **Matrix / long grids:** a style has many items (colors) and sizes, and only a few rows/columns are visible; the wanted one may be off-screen. Always find the item cell (`getByText(itemNo, { exact: true })`), `scrollIntoViewIfNeeded()`, assert it exists (clear message if the item is missing), **select that row by clicking its row-selector cell** (`row.locator('td[class*="edit-mode-grid"]').first()`, found via the row that contains the item text — never copy a recorded `tr:nth-child(N) > .thm-…` selector, it is position- and theme-hash-specific; derive the equivalent from the item row. BC only renders the editable `textbox` on the selected row, so filling without selecting the row fails/hangs), and only then fill the quantity. Use `Helpers.fillMatrixQuantity(itemNo, size, qty)`; don't fill the first visible row.
- **New specs must be added to `testMatch`** in `playwright.config.ts`, otherwise "No tests found".

## Reusable helpers (in the project's `pages/helpers.ts` — reuse, don't re-inline; add from `reference-helpers.ts` if missing)
| Helper | Use for |
|---|---|
| `waitForBCHomePage()` | Home page ready (handles license/info dialogs) |
| `useSearchMenu('<page>')` | Tell Me navigation to any list/page |
| `selectLookupValue({ field, openButton, dialog?, searchbox, value })` | Any customer/vendor/item/style/location lookup |
| `searchInLookup(searchbox, value)` | Search inside an already open lookup dialog (2 s pauses built in) |
| `clickPageAction('<Page caption>', '<Action>')` | Release/Reopen/Post/Back… scoped to one page |
| `fillMatrixQuantity(itemNo, size, qty)` | Style Matrix: find item row, select it, fill the size column |
| `consoleLogStepsListFromPageScripting()` | Page Scripting: log the step titles of the recording being played |
| `getErrorFromTooltipPageScripting(stepTitle?)` | Page Scripting: read the error text of a failed step (hover alert icon → callout) |
| `HandleLicenseWarning(shown)` | Dismiss program-license / LS Central license dialogs after login |
| `expandLinesTab(form, caption)` / `expandFastTab(form, caption)` | Expand a FastTab / Lines section if collapsed |
| `hideFilterPane(form)` | Hide the filter pane on a list page |
| `getValuesFromTableColumn(form, header)` | Read one column of a list/table |
| `getValueFromPageInspection(fields, subform?)` | Read field values via Help > Inspect pages and data |
| `saveFileOnDownload()` | Save the next download to `./tests/downloads/` |
| `openPageScriptingPage` / `openPageScriptingRecording` / `playPageScriptingRecording(s)` / `consoleLogWarningMesagesPageScripting` | Page Scripting player (YAML recordings in `./tests/recordings`) |
If a flow needs a new reusable step, add a generic helper (parameters, no hardcoded customers/items/pages) and reference it here.

## Spec template (any document flow)
```ts
test('<Create X and release/post it>', async ({ page }) => {
    test.setTimeout(180000);
    const helpers = new Helpers(page);
    const uniqueRef = `TEST${Date.now().toString().slice(-8)}`;   // rule 9: never reuse video values for unique fields
    await page.goto('?company=<Company>');
    await helpers.waitForBCHomePage();
    await test.step('Open list and create new', async () => {
        await helpers.useSearchMenu('<List name>');
        await bc(page).getByRole('menuitem', { name: 'New', exact: true }).first().click();
    });
    await test.step('Header', async () => {
        await helpers.selectLookupValue({ field: '<Caption>', openButton: '<from recording>', dialog: '<Select - Table>', searchbox: '<from recording>', value: '<short key>' });
        await expect(bc(page).getByRole('heading', { name: '<Name>' })).toBeVisible();
        // other header fields: fill + Tab
    });
    await test.step('Lines', async () => { /* Matrix / lines via helpers, then clickPageAction('<Sub-page>', 'Back') */ });
    await test.step('State action', async () => {
        await helpers.clickPageAction('<New - Page>', '<Release|Post>');
        await expect(/* opposite state, e.g. Reopen button */).toBeVisible();
    });
});
```
Put test data in constants at the top of the spec; only the recorded locator names are page-specific.

## Generic BC patterns (any flow: sales/purchase orders, items, customers, journals, warehouse docs…)
Apply to every document/card/list, not only the flow the skill was first used on. Replace `<Page>` with the real page caption.
1. **Home ready**: tolerate optional license/info `Dialog` OK buttons, then wait for one exact anchor, e.g. `getByRole('heading', { name: 'Activities', exact: true })`. Loose regexes cause strict-mode violations (several headings match).
2. **Navigate**: reuse `Helpers.useSearchMenu('<Page name>')` (Tell Me textbox is inside the iframe, named "Tell me what you want to do"). Never search at page level. Then click `New` (list) to create a record.
3. **Scope by page label**: pages stack in the same iframe, so bare `Back`/`OK`/`Release`/`Post` hit the wrong page. Use `Helpers.clickPageAction('<Page caption>', '<Action>')` (= `frame.getByLabel(caption).getByRole('button', { name, exact: true })`). Caption examples: `Style Matrix` (Back), `New - Sales Order` / `New - Purchase Order` / `New - Item` (document actions; the caption is "New - <Page>" for freshly created records, plain `<Page>` afterwards, so verify via a recording). Document actions (Release, Reopen, Post, Create…) are `button`s, not `menuitem`s.
4. **Header fields**: fill with `getByRole('combobox'|'textbox', { name: '<Caption>' })` then press Tab to commit; assert the page heading shows the key value (e.g. record no. · name) before continuing. Captions differ by version/vendor (see alias table).
5. **Lookup fields** (customer, vendor, item, style, location…): always `Helpers.selectLookupValue({ field, openButton, dialog?, searchbox, value })` = combobox click → open button → wait for dialog → `Search` menu item once → 2 s pause → fill → 2 s pause → OK. No Enter, no per-field re-inlining.
6. **Lines grid / sub-pages** (Lines tab, Matrix, ScanMatrix, Item Tracking, Dimensions): open via the recorded action, work inside, then return with the Back button scoped to that sub-page's caption. Assert a line/row appears before the next action.
7. **Quantity/value cells in grids**: BC only renders the editable `textbox` on the selected row. Select the row first, then fill: for the style Matrix us e `Helpers.fillMatrixQuantity(itemNo, size, qty)`; for other grids (lines, journals) find the row by its text, click its row-selector cell (`td[class*="edit-mode-grid"]`), then fill the `textbox` named by the column header. Commit with Enter/Tab. Use `.first()` only when a unique row is already guaranteed.
8. **State actions** (Release, Post, Reopen, Confirm): click scoped button, then assert the opposite state (e.g. `Reopen` visible, status text, posted-document page) instead of a fixed wait. Handle optional confirmation dialogs (Yes/OK) with short-timeout tolerant steps.
9. **Unique data (always generated at run time)**: new documents get auto numbers; for cards with manual keys (item no., customer no.) append a timestamp suffix to avoid collisions on rerun. **Never hardcode the value typed in the video for any unique-per-document field** — especially **Vendor Invoice No.** (purchase orders/invoices; BC rejects duplicates), but also External Document No., Vendor Shipment No., Your Reference used as a key, and similar. Generate it inside the test body so it changes on every run, e.g. `const vendorInvoiceNo = \`TEST${Date.now().toString().slice(-8)}\`;`, and fill the field with that variable. Don't generate it at module level shared across tests unless it is meant to be shared. Mention in the report that the value is generated per run.
10. **Output**: capture the created document number from the page heading if later steps/other tests need it (store in `test-data/*.json`, as the warehouse receipt spec does).
11. **Workflow shortcut**: when the user pastes recorded Playwright lines, convert them directly: hoist `page.locator('iframe[title="undefined"]').contentFrame()` into `const frame = bc(page)`, replace literals with constants at the top of the spec, and add waits per rules 5 and 8.

## Report
Short summary: steps automated, deviations from the video and why, files changed, the run command, side effects (e.g. a real transaction is posted), and the helper sync result (helpers reused / added to the project / promoted into the skill).
