import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: process.env.APP_URL || 'http://localhost:3000',
    channel: process.env.CHROME ? 'chrome' : undefined,
  },
  webServer: {
    command: 'npm run start -- -H 127.0.0.1',
    url: process.env.APP_URL || 'http://localhost:3000',
    reuseExistingServer: true,
  },
})
