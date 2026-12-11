# Project standards (stored from a working project, kept current by the skill)

The authoritative copies of every file are in `templates\project\` and `templates\repo\`. This file explains the format and
the reasoning, and holds the **suggestion catalogue**: better approaches the agent proposes when a user does something
different. Suggest first, change only after the user agrees.

## 1. Folder and file format
| Path | Format / rule | Why |
|---|---|---|
| `<Repo>\README.md`, `<Repo>.code-workspace` | Workspace opens `./playwright` + `../Playwright_Skills`, setting `chat.agentSkillsLocations` | Skills load automatically |
| `playwright\package.json` | deps: `@playwright/test`, `dotenv`, `playwright`, `yaml`, dev `@types/node`; scripts `auth`, `test`, `audit`, `helpers:scan` (the last two call the shared skill scripts at `../../Playwright_Skills/...`) | Same toolchain everywhere; one-command checks |
| `playwright\tsconfig.json` | commonjs, `strict: false`, `esModuleInterop`, `resolveJsonModule`, `skipLibCheck` | Matches helpers/specs |
| `playwright\playwright.config.ts` | `dotenv` first; `workers: 1`; reporters junit+html+list+json; `trace: 'on-first-retry'`, `video: 'on'`, `screenshot: 'on'`; projects `setup<Env>` (`*.setup.ts`) and `<Name><Env>` (`*.spec.ts`, `storageState: '.auth/user_setup<Env>.json'`) | One login, specs reuse the session |
| `playwright\.env` / `.env.example` | `BASEURL`, `USER_NAME`, `PASSWORD`, optional `POS_STAFF_ID`; `.env` never committed | Secrets stay local |
| `playwright\.gitignore` | `.env`, `.auth/*`, `node_modules`, reports, downloads | No secrets/sessions in git |
| `playwright\.vscode\mcp.json`, `tasks.json` | Playwright MCP server; tasks: Audit, Scan helpers, Create login session, Run all tests (Terminal → Run Task) | Live replay by the agent; checks without typing commands |
| `playwright\pages\helpers.ts` | One `Helpers` class, `constructor(page)`, BC iframe `iframe[title="undefined"]`; generic steps only | Reuse across flows/projects |
| `playwright\tests\auth.setup.ts` | Login + `storageState` to `.auth/user_<project>.json`; never logs the password | Session setup |
| `playwright\tests\<Name>Scenarios.spec.ts`, `tests\<Flow>.spec.ts` | `beforeEach` (timeout, logs, `goto('?company=<Company>')`), `const bc = (page) => page.frameLocator('iframe[title="undefined"]')`, `test.step` per phase | Readable reports |
| `playwright\tests\recordings\` | Page Scripting YAML (`<TicketId>_<Name>.yml`) | Played by `playPageScriptingRecordings` |
| `playwright\tests\downloads\`, `test-data\`, `.auth\` | Downloads, JSON shared between specs, saved sessions | |

Naming: project name without spaces (e.g. `Contoso`); Playwright projects `setup<Env>` / `<Name><Env>` (e.g. `setupSandbox` / `ContosoSandbox`); one spec file per flow; helper methods camelCase (`HandleLicenseWarning` is the one legacy PascalCase name: keep it for compatibility).

## 2. Suggestion catalogue (what the agent proposes, with the better code)
Show the user: what was found, why it matters, the replacement code. Apply only after a yes.

| Found in the project | Suggest | Better code |
|---|---|---|
| `.env` / `.auth\*.json` tracked in git, or not in `.gitignore` | Untrack, ignore, rotate password if shared | `git rm --cached playwright/.env playwright/.auth/user_*.json` + template `.gitignore` |
| `console.log(... password ...)` in `auth.setup.ts` | Log only the user name | `console.log(\`login to BC with ${userName}\`)` |
| `workers: process.env.CI ? 1 : 1` | Always one worker | `workers: 1,` |
| `testMatch` lists specific spec names | Match all specs | `testMatch: /.*\.spec\.ts/,` |
| Empty `scripts` | Add shortcuts | `"auth": "playwright test --project=setup<Env>"`, `"test": "playwright test --project=<Name><Env> --workers=1 --retries=0 --reporter=list"` |
| Vendor Invoice No./External Doc No. hardcoded or built from minutes | Unique per run | `` const vendorInvoiceNo = `TEST${Date.now().toString().slice(-8)}`; `` |
| Iframe locator repeated inline | One `bc` helper / `Helpers` | `const bc = (page: Page) => page.frameLocator('iframe[title="undefined"]');` |
| Several `Search` clicks / `fill` hangs in a lookup | One recipe | `helpers.selectLookupValue({ field, openButton, dialog, searchbox, value })` |
| Bare `Back`/`Release`/`Post` button locators | Scope by page caption | `helpers.clickPageAction('<Page caption>', 'Release')` |
| `tr:nth-child(N)` / `thm-*` selectors from Record-at-cursor | Row-based locator | `frame.locator('tr').filter({ has: frame.getByText(itemNo, { exact: true }) })` |
| Typing a quantity without selecting the grid row | Select row first | `helpers.fillMatrixQuantity(itemNo, size, qty)` |
| `waitForTimeout` between steps | Wait for state | `await expect(locator).toBeVisible()` (only lookup searches may pause) |
| Credentials or IDs hardcoded in a spec | Move to `.env` | `process.env.POS_STAFF_ID` |
| Tests that depend on each other's data | Share via `test-data\*.json` | see `warehouseReceipt.json` pattern |
| Many near-identical specs | Parameterize with constants/arrays at the top of the spec | `for (const line of LINES) { ... }` |

## 3. Learning (how this file and the templates improve)
- A project file that is **better than the template** (new config option, safer `.gitignore`, clearer spec convention) and **has run green** is promoted: copy it into `templates\project\` (replace project values with `{{NAME}}`, `{{ENV}}`, `{{COMPANY}}`, `{{BASEURL}}`, `{{REPO}}`, `{{NAME_LOWER}}`) and add/adjust the row here. `audit-project.ps1` lists these under **NEW**.
- A **recurring mistake** found in user projects becomes a new row in the suggestion catalogue, and, if it can be detected by pattern, a check in `audit-project.ps1`.
- Never copy secrets, sessions, recordings, or customer data into the templates.
- **Keep the skill generic.** No project, customer, vendor, item, tenant or company names in `SKILL.md`, `standards.md`, `README.md`, the scripts, `reference-helpers.ts` or the templates. Use placeholders (`<Name>`, `{{NAME}}`, `<Company>`) or neutral examples (`Contoso`). When promoting code, replace any project values and don't write the source project's name in comments.
