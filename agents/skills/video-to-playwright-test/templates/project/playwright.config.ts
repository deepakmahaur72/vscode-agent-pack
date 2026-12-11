import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
    testDir: './tests',
    /* Run tests in files in parallel */
    fullyParallel: true,
    /* Fail the build on CI if you accidentally left test.only in the source code. */
    forbidOnly: !!process.env.CI,
    /* Retry on CI only */
    retries: process.env.CI ? 1 : 0,
    /* BC tests share one environment: run one worker at a time */
    workers: 1,
    /* Reporter to use. See https://playwright.dev/docs/test-reporters */
    reporter: [['junit', { outputFile: 'results.xml' }], ['html'], ['list'],
    ['json', { outputFile: 'test-results.json' }]],
    /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
    use: {
        /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
        trace: 'on-first-retry',
        video: 'on',
        screenshot: 'on',
    },

    /* Configure projects. Add one pair (setup + tests) per environment: copy both blocks and change {{ENV}} and the .env keys. */
    projects: [
        {
            name: 'setup{{ENV}}',
            testMatch: /.*\.setup\.ts/,
            use: {
                baseURL: process.env.BASEURL,
                ...devices['Desktop Chrome'],
            },
        },
        {
            name: '{{NAME}}{{ENV}}',
            // Every *.spec.ts in ./tests runs in this project: new specs need no config change
            testMatch: /.*\.spec\.ts/,
            use: {
                baseURL: process.env.BASEURL,
                ...devices['Desktop Chrome'],
                // Use prepared auth state (created by the setup project).
                storageState: '.auth/user_setup{{ENV}}.json',
            }
        },
    ],
});
