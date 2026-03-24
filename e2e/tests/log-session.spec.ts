import { addSessionCookie, expect, test } from '../fixtures/index';
import {
  createEphemeralUser,
  createPartnership,
  createSession,
  db,
  deleteNotifications,
  deletePairSessions,
  deletePartnership,
  deleteSession,
  deleteUser,
  getSeedUser,
} from '../fixtures/db';

test.describe('log session', () => {
  test('ephemeral user with no partnership sees empty state', async ({ browser }) => {
    const user = await createEphemeralUser({ onboardingCompleted: true });
    const sessionToken = await createSession(user.id);
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto('/');
      await addSessionCookie(context, sessionToken);
      await page.goto('/sessions');
      await expect(page.getByText(/No active partners yet/i)).toBeVisible();
      await expect(page.getByRole('link', { name: /find a partner/i })).toBeVisible();
    } finally {
      await context.close();
      await deleteSession(sessionToken);
      await deleteUser(user.id);
    }
  });

  test('form with one partner: partner chip visible, submit enabled', async ({ loginAs }) => {
    const { page, user: alice } = await loginAs('alice@test.local');
    const bob = await getSeedUser('bob@test.local');
    const partnership = await createPartnership(alice.id, bob.id);

    try {
      await page.goto('/sessions');
      await expect(page.getByText('Bob Coder')).toBeVisible();
      await expect(page.getByRole('button', { name: /submit session/i })).toBeEnabled();
    } finally {
      await deletePairSessions(partnership.id);
      await deleteNotifications(alice.id);
      await deleteNotifications(bob.id);
      await deletePartnership(partnership.id);
    }
  });

  test('submit happy path: session saved with status PENDING', async ({ loginAs }) => {
    const { page, user: alice } = await loginAs('alice@test.local');
    const bob = await getSeedUser('bob@test.local');
    const partnership = await createPartnership(alice.id, bob.id);

    try {
      await page.goto('/sessions');

      // Session type — rendered as toggle buttons (SessionTypeChips)
      await page.getByRole('button', { name: 'Pair programming' }).click();

      // Duration — shadcn Select (combobox/listbox pattern)
      await page.getByRole('combobox').click();
      await page.getByRole('option', { name: '60 minutes' }).click();

      // Description
      await page.getByRole('textbox').fill('E2E test session');

      await page.getByRole('button', { name: /submit session/i }).click();

      await expect(page.getByText(/session submitted/i)).toBeVisible({ timeout: 10000 });

      const sessions = await db.pairSession.findMany({ where: { partnershipId: partnership.id } });
      expect(sessions).toHaveLength(1);
      expect(sessions[0].status).toBe('PENDING');
    } finally {
      await deletePairSessions(partnership.id);
      await deleteNotifications(alice.id);
      await deleteNotifications(bob.id);
      await deletePartnership(partnership.id);
    }
  });
});
