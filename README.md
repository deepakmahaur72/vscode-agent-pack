# Playwright Agent Pack

A VS Code Copilot agent and skills centered on Playwright, with a coding agent that also handles regular JavaScript, TypeScript, and Node.js work. It provides reusable guidance for both application code and future test projects.

This pack has **one custom agent and two skills**. The skills provide distinct knowledge and workflows to that agent; they are not separate agent files.

- **JavaScript/TypeScript & Playwright Buddy** — the coding agent for JavaScript, TypeScript, Node.js, and Playwright.
- **Playwright Test Engineering** — general guidance for Playwright projects.
- **Video to Playwright Test** — a specialized Business Central (BC) / LS Central workflow that turns recordings into tests.

The general guidance applies across web projects and Playwright's supported languages. The video workflow, project scaffold, and reusable helpers are specifically for BC / LS Central; they are not a default template for unrelated applications.

## Contents

| Path | Purpose |
|---|---|
| [`agents/skills/playwright-test-engineering/JSPlaywrightBuddy.agent.md`](agents/skills/playwright-test-engineering/JSPlaywrightBuddy.agent.md) | JavaScript, TypeScript, Node.js, and Playwright agent instructions and workflow |
| [`agents/skills/playwright-test-engineering/SKILL.md`](agents/skills/playwright-test-engineering/SKILL.md) | General test design, locators, fixtures, test isolation, authentication, debugging, CI, project setup, and review checklist |
| [`agents/skills/video-to-playwright-test/SKILL.md`](agents/skills/video-to-playwright-test/SKILL.md) | BC / LS Central video-to-test workflow, BC-specific patterns, compatibility guidance, and pitfalls |
| [`agents/skills/video-to-playwright-test/templates/`](agents/skills/video-to-playwright-test/templates/) | BC project and repository templates used by the scaffold script |
| [`agents/skills/video-to-playwright-test/reference-helpers.ts`](agents/skills/video-to-playwright-test/reference-helpers.ts) | Reusable BC helper reference; copy helpers into a project only when needed |
| [`agents/skills/video-to-playwright-test/scan-helpers.ps1`](agents/skills/video-to-playwright-test/scan-helpers.ps1) | Compares a BC project's helpers/specs with the shared reference and checks template alignment |
| [`agents/skills/video-to-playwright-test/audit-project.ps1`](agents/skills/video-to-playwright-test/audit-project.ps1) | Read-only audit for BC project risks, missing items, differences, and new patterns |
| [`agents/skills/video-to-playwright-test/new-project.ps1`](agents/skills/video-to-playwright-test/new-project.ps1) | Creates a BC / LS Central project from the included templates |
| [`agents/.vscode/mcp.json`](agents/.vscode/mcp.json) | Playwright MCP server configuration example |

The `templates/repo/README.md` is intentionally retained: it is copied into each newly generated BC test repository and is not a second README for this agent pack.

## Choose the right skill

| Your task | Use |
|---|---|
| Write or improve Playwright tests in an existing web application | `playwright-test-engineering` |
| Diagnose a flaky test, locator failure, auth issue, or CI-only failure | `playwright-test-engineering` |
| Set up a new Playwright project | `playwright-test-engineering`; scaffold only for the target stack and when requested |
| Convert a BC / LS Central recording into a test | `video-to-playwright-test` |
| Audit or scaffold a BC / LS Central Playwright project | `video-to-playwright-test` and its PowerShell scripts |

## Install in VS Code

1. Make the `agents/` folder available in your workspace or clone this repository next to the project you want to test.
2. For workspace agent discovery, place `agents/skills/playwright-test-engineering/JSPlaywrightBuddy.agent.md` in the workspace's `.github/agents/` folder. The source agent lives beside the general Playwright skill in this pack.
3. Add this repository's `agents/skills` directory to the VS Code `chat.agentSkillsLocations` setting. For example, a workspace can use:

   ```json
   {
     "chat.agentSkillsLocations": {
       "../vscode-agent-pack/agents/skills": true
     }
   }
   ```

   Adjust the relative path to match where you cloned this repository. If you use the BC project workspace template, it already points to a sibling folder named `Playwright_Skills`.
4. For browser replay in the video workflow, copy or adapt [`agents/.vscode/mcp.json`](agents/.vscode/mcp.json) into the workspace's `.vscode/mcp.json`, then start the Playwright MCP server from VS Code.
5. Reload the VS Code window or refresh agent/skill discovery if the agent or skills do not appear.

The Playwright MCP server is optional for general code-based test work. The BC recording workflow uses it for live browser replay and also requires `ffmpeg`/`ffprobe`.

### Confirm the agent and skills are available

After installation and reload:

1. Open Copilot Chat and select **JavaScript/TypeScript & Playwright Buddy** from the agent picker.
2. Try a regular coding prompt such as: “Add input validation to this TypeScript function using the project's existing conventions.” The agent should inspect the relevant code and tooling without forcing the task into Playwright.
3. Try a Playwright prompt such as: “Review this project's Playwright setup and tell me how to run its tests.” The agent should inspect the current project's configuration and conventions.
4. For a BC / LS Central recording task, provide the video path and test environment URL and ask to use `video-to-playwright-test`. The workflow should check its prerequisites before replaying or changing project files.
5. If the agent or a skill is missing, verify that the agent file is under `.github/agents/` and `agents/skills` is included in `chat.agentSkillsLocations`, then reload VS Code.

## Use the agent efficiently

- **For JavaScript/TypeScript coding**, select the agent and describe the code change, relevant files or behavior, and expected result. The agent follows the repository's existing framework and tooling; it does not require the task to involve tests.
- **For Playwright testing**, describe the user behavior and expected outcome, or provide the failing command/error and whether it fails locally, in CI, or both.
- **For a failure**, provide the exact failing command and error, and say whether it fails locally, in CI, or both. Share a trace or screenshot when available, but remove credentials and sensitive data.
- **For BC / LS Central recording work**, provide the recording path, test environment URL, company, and non-secret scenario details. Ask for the `video-to-playwright-test` workflow; keep credentials in the project's `.env` and authorize any real data-changing actions explicitly.
- **For a new project**, state the language/framework, target browsers, and CI needs. The general skill handles non-BC projects; the BC scaffold is only for BC / LS Central.
- **To keep answers actionable**, ask for a focused change, share the command used to run tests, and say whether you want implementation, diagnosis, or review.

## Agent behavior

JavaScript/TypeScript & Playwright Buddy inspects the project before making changes. It identifies the language, framework, package manager, installed versions, relevant configuration, tests, and CI conventions, then follows the existing architecture rather than imposing a template.

The agent's working loop is: understand the requested behavior, inspect the existing project, select the general or BC-specific skill, make the smallest appropriate test change, run the focused validation available, review for reliability and data-safety issues, and report verified results and limitations.

Its guidance emphasizes:

- Modern JavaScript and TypeScript implementation, Node.js debugging, type safety, runtime input validation, and dependency/toolchain awareness.
- Accessible, stable locators and scoped assertions.
- Playwright auto-waiting and meaningful web-first assertions instead of arbitrary sleeps.
- Independent, deterministic tests with isolated state and unique data only when required.
- Root-cause debugging using the smallest relevant test, DOM/accessibility information, traces, screenshots, and reports.
- Focused changes, project-compatible validation, and honest reporting when a test could not be run.
- Keeping credentials, tokens, storage state, and sensitive artifacts out of source control and logs.
- Avoiding destructive actions or writes to live external systems without clear authorization.

For Playwright automation in JavaScript and TypeScript projects, Playwright Test is the default when the repository has no established runner. For ordinary JS/TS coding, the agent uses the project's existing framework and commands. For Python, Java, or .NET Playwright projects, it follows the repository's existing SDK and runner.

## General Playwright skill

The `playwright-test-engineering` skill guides work across existing and new web projects. It covers repository discovery, choosing the right test boundary, locators and assertions, fixtures, state and test-data safety, browser projects, configuration, CI, debugging, and review.

For new projects, it first determines the target language, application framework, package manager, browser coverage, and CI needs. It does not assume the BC scaffold fits or replace project setup unless asked.

## BC / LS Central video workflow

The `video-to-playwright-test` skill is domain-specific. A typical run:

1. Check the video tools, project dependencies, `.env`, saved auth state, and Playwright MCP availability.
2. Scan existing BC helpers and specs; reuse project helpers and reference helpers where appropriate.
3. Extract representative frames with `ffmpeg` and write down the observed flow.
4. Replay the flow in a test environment to confirm the UI and identify stable locators.
5. Write a focused `.spec.ts`, run it, diagnose failures, and rerun until it passes.
6. Review for secrets, brittle selectors, fixed waits, `test.only`, and real-data side effects; report what was verified.

Its BC-specific knowledge includes Business Central iframes, dialogs and lookups, FastTabs, matrices, page-scoped actions, Page Scripting recordings, popup tabs, version-specific captions, and document-number uniqueness. Existing reference helpers include lookup selection, page actions, matrix quantity entry, home-page readiness, downloads, and Page Scripting support.

### BC project audit and helper scan

From the BC project's `playwright` directory:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File <path-to-pack>\agents\skills\video-to-playwright-test\audit-project.ps1 -Project .
powershell -NoProfile -ExecutionPolicy Bypass -File <path-to-pack>\agents\skills\video-to-playwright-test\scan-helpers.ps1 -Project .
```

The audit is read-only and reports:

- **RISK** — examples include tracked `.env`/`.auth` data, hard-coded secrets, `test.only`, or non-unique document values.
- **MISSING** — files, settings, dependencies, or helpers expected by the BC template.
- **DIFFERENT** — deviations that may be valid but should be reviewed.
- **NEW** — project-specific discoveries that may be candidates for shared templates or helpers.

The scripts report findings; they do not authorize changes to an existing project. Review the proposed changes before applying them.

### Create a BC / LS Central project

The BC scaffold is only for BC / LS Central projects. From the pack root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\agents\skills\video-to-playwright-test\new-project.ps1 `
  -Target D:\Repos\Playwright_Contoso `
  -Name Contoso `
  -Company "Contoso Ltd" `
  -BaseUrl "https://businesscentral.dynamics.com/<tenant>/<environment>" `
  -Install
```

The script creates a `playwright/` test project, configuration, BC helpers, auth setup, a smoke-test spec, recordings/downloads folders, and repo workspace files. It fills in the base URL but leaves `USER_NAME` and `PASSWORD` empty. Add credentials yourself to the generated `.env`; never commit `.env` or `.auth` state.

The generated BC workspace and npm audit/helper-scan scripts expect the shared pack checkout to be available as a sibling folder named `Playwright_Skills`. If you use a different checkout path or folder name, update those generated references to match.

After setup, install browsers if needed, populate `.env`, and create the auth state by running the generated setup project. Follow the generated README and `.env.example` for the project's exact commands.

## Requirements

### General Playwright work

- VS Code with GitHub Copilot and the project’s existing Playwright SDK/toolchain.
- The browsers and dependencies required by that project.
- A suitable local/test environment and credentials when the test requires authenticated access.

### BC video conversion

- Node.js LTS and npm for the included BC templates.
- `ffmpeg` and `ffprobe` on `PATH`.
- PowerShell 5.1 or later for the audit, helper scan, and scaffold scripts.
- Playwright MCP server configured in VS Code for live browser replay.
- A BC / LS Central test environment and authorized account; POS flows may require an authorized POS staff ID.

## Reusable knowledge and safety

Shared templates, helpers, and skill guidance must remain generic. Do not copy project-specific customer data, tenant URLs, credentials, recordings, or identifiers into shared files.

For the BC skill, promote a helper or template improvement only after it is verified and the user approves the shared change. Optional future-project notes may be kept at `agents/memory/js-ts-notes.md` with user approval; store only verified, reusable lessons.

Tests that create orders, items, or other records can mutate the target environment. Use a test/sandbox environment where possible, make side effects clear, and obtain authorization before destructive or live-data operations.

## Example prompts

- “Use Playwright to test that the sign-in form shows a validation message when the password is missing.”
- “Investigate why this Playwright test passes locally but fails in CI. Start with the smallest relevant test.”
- “Review these Playwright tests for locator reliability, isolation, and assertion quality.”
- “Use `video-to-playwright-test` to create a BC test from this recording: `<path>`. Test URL: `<url>`.”
- “Audit this BC Playwright project against the included standard and report findings before changing anything.”
