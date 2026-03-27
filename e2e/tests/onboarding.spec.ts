import { addSessionCookie, expect, test } from '../fixtures/index';
import {
  createEphemeralUser,
  createSession,
  db,
  deleteSession,
  deleteUser,
} from '../fixtures/db';

test.describe('onboarding wizard', () => {
  test('renders at /onboarding, shows Step 1 of 6', async ({ browser }) => {
    const user = await createEphemeralUser({ onboardingCompleted: false });
    const sessionToken = await createSession(user.id);
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto('/');
      await addSessionCookie(context, sessionToken);
      await page.goto('/onboarding');
      await expect(page.getByText(/Step 1 of 6/)).toBeVisible();
    } finally {
      await context.close();
      await deleteSession(sessionToken);
      await deleteUser(user.id);
    }
  });

  test('clicking Next without a name shows validation error', async ({ browser }) => {
    const user = await createEphemeralUser({ onboardingCompleted: false });
    const sessionToken = await createSession(user.id);
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto('/');
      await addSessionCookie(context, sessionToken);
      await page.goto('/onboarding');
      // Wait for wizard to fully hydrate before interacting
      await expect(page.getByText(/Step 1 of 6/)).toBeVisible();
      // Clear the pre-filled name so validation fires
      await page.getByRole('textbox', { name: /display name/i }).clear();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(page.getByText('Name is required')).toBeVisible();
    } finally {
      await context.close();
      await deleteSession(sessionToken);
      await deleteUser(user.id);
    }
  });

  test('happy path: completes onboarding and lands on /dashboard', async ({ browser }) => {
    const user = await createEphemeralUser({ onboardingCompleted: false });
    const sessionToken = await createSession(user.id);
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto('/');
      await addSessionCookie(context, sessionToken);
      await page.goto('/onboarding');
      // Wait for wizard to fully hydrate before interacting
      await expect(page.getByText(/Step 1 of 6/)).toBeVisible();

      // Step 1 — Name
      await page.getByRole('textbox', { name: /display name/i }).fill('E2E Tester');
      await page.getByRole('button', { name: 'Next', exact: true }).click();

      // Step 2 — Skills
      await page.getByRole('button', { name: 'React', exact: true }).click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();

      // Step 3 — Goals
      await page.getByRole('button', { name: 'Pair Programming', exact: true }).click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();

      // Step 4 — Level
      await page.getByRole('button', { name: /mid-level/i }).click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();

      // Step 5 — Timezone (auto-detected, just advance)
      await page.getByRole('button', { name: 'Next', exact: true }).click();

      // Step 6 — Contact
      await page.getByRole('textbox').fill('@e2etest');
      await page.getByRole('button', { name: /complete/i }).click();

      await expect(page).toHaveURL('/dashboard');

      // DB assert
      const updated = await db.user.findUnique({
        where: { id: user.id },
        select: { onboardingCompleted: true },
      });
      expect(updated?.onboardingCompleted).toBe(true);
    } finally {
      await context.close();
      await deleteSession(sessionToken);
      await deleteUser(user.id);
    }
  });

  test('already-completed user visiting /onboarding is redirected to /dashboard', async ({
    loginAs,
  }) => {
    // Alice already has onboardingCompleted=true (seed user)
    const { page } = await loginAs('alice@test.local');
    await page.goto('/onboarding');
    await expect(page).toHaveURL('/dashboard');
  });
});
