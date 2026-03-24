import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  globalSetup: './e2e/global-setup.ts',
  testDir: './e2e/tests',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  // Single worker prevents concurrent createPartnership() calls from violating
  // the @@unique([user1Id, user2Id]) constraint on the Partnership table.
  workers: 1,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    // Explicitly pass test env vars so the dev server always uses the Docker DB,
    // even if an existing `pnpm dev` (with .env.local / Supabase) is running.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.DATABASE_URL!,
      DIRECT_URL: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
      AUTH_SECRET: process.env.AUTH_SECRET!,
      NEXTAUTH_URL: process.env.NEXTAUTH_URL ?? 'http://localhost:3000',
      AUTH_GITHUB_ID: process.env.AUTH_GITHUB_ID ?? 'placeholder',
      AUTH_GITHUB_SECRET: process.env.AUTH_GITHUB_SECRET ?? 'placeholder',
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'placeholder-anon-key',
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
