import { defineConfig, devices } from '@playwright/test';

const STORYBOOK_PORT = 6001;
const STORYBOOK_URL = `http://localhost:${STORYBOOK_PORT}`;

export default defineConfig({
  testDir: './tests/visual',

  // Strip the platform suffix from snapshot paths so a single set of
  // baselines is shared everywhere. Use `pnpm test:visual` (Docker) or the
  // CI Playwright image so OS, browser, and font rendering match baselines.
  snapshotPathTemplate: '{testDir}/{testFileDir}/{testFileName}-snapshots/{arg}{ext}',

  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  outputDir: 'test-results/',
  workers: process.env.CI ? 4 : undefined,
  // The JSON sidecar is consumed by scripts/vrt/build-failure-manifest.mjs to
  // produce the manifest that powers the /vrt-approve PR-comment slash command.
  reporter: [['html'], ['json', { outputFile: 'playwright-report/results.json' }]],

  use: {
    trace: 'retry-with-trace',
    viewport: { width: 1280, height: 720 },
  },

  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.001,
      animations: 'disabled',
      threshold: 0.2,
    },
  },

  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Static Storybook server. The storybook-static/ bundle is built ahead of
  // time by docker-compose.vr.yml (locally) or the CI "Build storybook" step.
  // storybook.spec.ts reads storybook-static/index.json synchronously at
  // collection time, so the bundle must exist before `playwright test` is
  // invoked — this webServer entry cannot produce it.
  webServer: {
    command: `pnpm exec http-server storybook-static -p ${STORYBOOK_PORT} -s`,
    url: `${STORYBOOK_URL}/iframe.html`,
    timeout: 60 * 1000,
    reuseExistingServer: !process.env.CI,
  },
});
