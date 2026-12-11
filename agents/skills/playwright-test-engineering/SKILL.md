---
name: playwright-test-engineering
description: Design, implement, debug, review, and maintain reliable Playwright tests for existing or new web projects. Use for general Playwright Test work, test architecture, locators, fixtures, authentication, browser coverage, API-assisted setup, flaky tests, CI, or project setup. For Business Central or LS Central video-to-test workflows, use the specialized video-to-playwright-test skill instead.
---

# Playwright Test Engineering

Use this skill for general Playwright work across web projects. Adapt every recommendation to the repository's language, installed Playwright version, test runner, application, and conventions. Do not assume the project is Business Central, JavaScript, or TypeScript.

## Start with repository discovery

Before editing:

1. Identify the language and Playwright SDK (`@playwright/test`, Python, Java, or .NET), package manager, lockfile, installed version, and test command.
2. Read the Playwright configuration, existing tests and fixtures, relevant application code, test data conventions, and CI workflow.
3. Find existing locators, page objects, utilities, authentication setup, and neighboring tests before adding equivalents.
4. Determine whether the request is about an existing project or a new one. Do not scaffold or replace project configuration unless requested.
5. Confirm the target environment is appropriate. Do not write to production systems or create, modify, or delete real external records without explicit user authorization.

If essential context is missing, ask a focused question. Otherwise, make the smallest safe change consistent with the project.

## Design reliable tests

### Choose the right test boundary

- Test the behavior at the lowest layer that proves the requirement. Use UI tests for user-visible behavior; use API or component tests for their corresponding contracts.
- API setup may prepare data efficiently, but retain a meaningful UI assertion when validating a user journey.
- Keep each test focused and independently runnable. Avoid order dependencies, shared mutable state, and long flows that combine unrelated behavior.
- Reuse fixtures and page objects for repeated, stable workflows. Keep test intent visible and avoid abstractions that hide assertions.

### Locate and assert on user-visible behavior

- Prefer accessible locators: role and accessible name, label, placeholder when meaningful, then visible text. Use stable test IDs or CSS only when semantic locators are unavailable or unsuitable.
- Scope duplicate controls to a dialog, form, row, or landmark. Avoid generated IDs, XPath, coordinates, brittle class names, and positional selection unless the requirement specifically concerns position.
- Use auto-waiting and web-first assertions. Assert the resulting state, not just that a click or fill completed.
- Wait for a meaningful locator state, URL, or specific network response. Avoid arbitrary sleeps and broad `networkidle` waits.
- When a locator fails, inspect the DOM/accessibility snapshot, error context, trace, screenshot, or video before changing the selector. Do not pile on speculative `.first()`/fallback locators.

### Isolate state and protect data

- Use the project's fixtures and auth approach. Store secrets in its supported environment/secret mechanism, never in tests, examples, output, or committed storage state.
- Keep authentication state out of version control and verify ignore rules when adding it.
- Create unique test data only where the application requires uniqueness. Follow existing data setup and cleanup conventions.
- Clean up test-created data only when cleanup is safe and reliable. Preserve the original test failure if cleanup also fails.
- Treat destructive actions and live data mutations as high impact; prefer disposable test environments and get explicit authorization first.

### Configure and run Playwright

- Follow the installed version and existing configuration. Check projects, dependencies, `testDir`, `testMatch`, browser/device settings, `use`, timeouts, workers, retries, and reporters before editing config.
- Use project dependencies for explicit setup/teardown ordering where appropriate; verify clean-run behavior instead of relying on local cached state.
- Keep browser and project coverage intentional. Share tests across browsers when behavior is equivalent; add projects only for real coverage needs.
- Reuse the lockfile and package manager. Do not delete lockfiles, dependencies, or caches as a default troubleshooting step.
- Use retries as a policy for transient infrastructure failures, not as a substitute for fixing races or product bugs.
- Ensure CI installs the matching browser binaries and captures useful reports, traces, and screenshots without exposing secrets or sensitive data.

## Debugging workflow

1. Reproduce the smallest failing test using the repository's command.
2. Determine whether failure is in the application, test, environment, auth, browser, or CI orchestration.
3. Inspect the first failure, locator state, console/network context when available, and trace/report artifacts.
4. Fix the root cause; do not extend timeouts or add sleeps without evidence that the underlying operation legitimately needs them.
5. Re-run the focused test. Run adjacent tests or a wider suite if the change affects shared fixtures/configuration.
6. Report commands and actual outcomes. If credentials, browsers, or a target environment are unavailable, clearly say execution was not verified.

## New project workflow

When explicitly asked to create a project:

- Confirm or infer the target language, app framework, browser matrix, package manager, CI needs, and expected test scope from the supplied project context.
- Prefer the official Playwright setup or the repository's own scaffold and package manager. Use the supported SDK for the chosen language.
- Keep configuration minimal: add only the browsers, projects, scripts, reporters, environment handling, and CI steps the project needs.
- Include a small, meaningful example test and a clear local run command. Do not invent credentials, production URLs, test accounts, or application behavior.
- Keep secrets and generated auth state ignored; document how users configure them without placing secret values in examples.
- Verify the scaffold with the smallest available install/build/test checks, and disclose any step that could not be run.

## Review checklist

- Does the test prove the requested behavior with a strong, observable assertion?
- Are locators stable, scoped, and consistent with accessibility?
- Is the test independent, deterministic, and safe for its target environment?
- Are waits state-based, and are failures surfaced rather than swallowed?
- Are credentials, storage state, and sensitive artifacts protected?
- Does the change follow the actual SDK/version and repository conventions?
- Were focused tests run, and are unverified claims clearly labeled?

## Durable project knowledge

The Playwright agent can maintain optional repository-local notes at `agents/memory/playwright-notes.md` with the user's approval. Notes should contain only verified, reusable engineering lessons; never add secrets, personal data, tenant URLs, customer identifiers, or assumptions as general rules.

For Business Central / LS Central recordings, page scripts, and its specific helpers/templates, switch to `video-to-playwright-test` rather than generalizing its domain-specific patterns.
