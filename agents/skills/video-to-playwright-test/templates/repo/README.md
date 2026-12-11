# {{NAME}} – Playwright tests

Playwright automation tests for {{NAME}} (Business Central / LS Central), company `{{COMPANY}}`.
Created from the shared `Playwright_Skills` project template (skill: `video-to-playwright-test`).

## Structure
```
playwright/
  playwright.config.ts   projects: setup{{ENV}} (login) and {{NAME}}{{ENV}} (all *.spec.ts)
  .env                   BASEURL, USER_NAME, PASSWORD (not in git; copy from .env.example)
  .auth/                 saved login sessions (not in git)
  pages/helpers.ts       reusable BC steps (lookups, matrix, page actions, Page Scripting player, ...)
  tests/
    auth.setup.ts        logs in and saves the session
    {{NAME}}Scenarios.spec.ts   scenarios (one spec file per flow)
    recordings/          Page Scripting YAML recordings
    downloads/           files downloaded by tests
  test-data/             JSON shared between specs
```

## Getting started
1. `cd playwright` then `npm install` and `npx playwright install chromium`.
2. Fill in `.env` (`USER_NAME`, `PASSWORD`; `BASEURL` is prefilled).
3. Create the session: `npx playwright test --project=setup{{ENV}}` (approve MFA when asked).
4. Run the tests: `npx playwright test --project={{NAME}}{{ENV}} --workers=1 --retries=0 --reporter=list`.

## Creating tests from a video
Open `{{REPO}}.code-workspace` (it loads the shared skills from `../Playwright_Skills`) and ask Copilot (agent mode):
"Use the video-to-playwright-test skill to create a Playwright test from this video: <path>. URL: <url>."
The skill reuses `pages/helpers.ts` and adds new generic helpers back into the shared skill.
