import { addSessionCookie, expect, test } from '../fixtures/index';
import { createEphemeralUser, createSession, deleteSession, deleteUser } from '../fixtures/db';

test.describe('auth gate — unauthenticated', () => {
  test('redirects /dashboard to /', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL('/');
  });

  test('redirects /sessions to /', async ({ page }) => {
    await page.goto('/sessions');
    await expect(page).toHaveURL('/');
  });
});

test.describe('auth gate — authenticated', () => {
  test('user with onboardingCompleted=false is redirected to /onboarding', async ({ browser }) => {
    const user = await createEphemeralUser({ onboardingCompleted: false });
    const sessionToken = await createSession(user.id);

    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto('/');
      await addSessionCookie(context, sessionToken);
      await page.goto('/dashboard');
      await expect(page).toHaveURL('/onboarding');
    } finally {
      await context.close();
      await deleteSession(sessionToken);
      await deleteUser(user.id);
    }
  });

  test('authenticated Alice sees Dashboard heading', async ({ loginAs }) => {
    const { page } = await loginAs('alice@test.local');
    await page.goto('/dashboard');
    // "Dashboard" is rendered in the topbar <span>, not an <h1>
    await expect(page.locator('header').getByText('Dashboard')).toBeVisible();
  });
});
