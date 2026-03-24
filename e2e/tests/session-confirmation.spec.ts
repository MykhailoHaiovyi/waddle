import { expect, test } from '../fixtures/index';
import {
  createPartnership,
  createPendingSession,
  db,
  deleteNotifications,
  deletePairSessions,
  deletePartnership,
  resetUserGamification,
} from '../fixtures/db';

test.describe('session confirmation', () => {
  test("Bob sees confirmation banner for Alice's logged session", async ({ twoUserContext }) => {
    const { alice, bob } = twoUserContext;
    const partnership = await createPartnership(alice.user.id, bob.user.id);
    await createPendingSession(partnership.id, alice.user.id);

    try {
      await bob.page.goto('/sessions');
      await expect(bob.page.getByTestId('confirmation-banner')).toBeVisible();
    } finally {
      await deletePairSessions(partnership.id);
      await deleteNotifications(alice.user.id);
      await deleteNotifications(bob.user.id);
      await deletePartnership(partnership.id);
    }
  });

  test('Bob confirms session → status becomes CONFIRMED and XP is awarded', async ({
    twoUserContext,
  }) => {
    const { alice, bob } = twoUserContext;
    const partnership = await createPartnership(alice.user.id, bob.user.id);
    const session = await createPendingSession(partnership.id, alice.user.id);

    try {
      await bob.page.goto('/sessions');
      await bob.page.getByRole('button', { name: 'Confirm', exact: true }).click();

      await expect(bob.page.getByTestId('confirmation-banner')).not.toBeVisible({ timeout: 10000 });

      const updated = await db.pairSession.findUnique({ where: { id: session.id } });
      expect(updated?.status).toBe('CONFIRMED');

      const updatedAlice = await db.user.findUnique({ where: { id: alice.user.id } });
      const updatedBob = await db.user.findUnique({ where: { id: bob.user.id } });
      expect(updatedAlice?.xp).toBeGreaterThan(0);
      expect(updatedBob?.xp).toBeGreaterThan(0);
    } finally {
      await deletePairSessions(partnership.id);
      await deleteNotifications(alice.user.id);
      await deleteNotifications(bob.user.id);
      await deletePartnership(partnership.id);
      await resetUserGamification(alice.user.id);
      await resetUserGamification(bob.user.id);
    }
  });

  test('Bob rejects session → status becomes REJECTED, no XP change', async ({
    twoUserContext,
  }) => {
    const { alice, bob } = twoUserContext;
    const partnership = await createPartnership(alice.user.id, bob.user.id);
    const session = await createPendingSession(partnership.id, alice.user.id);

    const aliceBefore = await db.user.findUnique({ where: { id: alice.user.id } });
    const bobBefore = await db.user.findUnique({ where: { id: bob.user.id } });

    try {
      await bob.page.goto('/sessions');
      await bob.page.getByRole('button', { name: 'Not accurate' }).click();

      await expect(bob.page.getByTestId('confirmation-banner')).not.toBeVisible({ timeout: 10000 });

      const updated = await db.pairSession.findUnique({ where: { id: session.id } });
      expect(updated?.status).toBe('REJECTED');

      const updatedAlice = await db.user.findUnique({ where: { id: alice.user.id } });
      const updatedBob = await db.user.findUnique({ where: { id: bob.user.id } });
      expect(updatedAlice?.xp).toBe(aliceBefore?.xp);
      expect(updatedBob?.xp).toBe(bobBefore?.xp);
    } finally {
      await deletePairSessions(partnership.id);
      await deleteNotifications(alice.user.id);
      await deleteNotifications(bob.user.id);
      await deletePartnership(partnership.id);
    }
  });

  test('Alice (logger) does not see confirmation banner for her own session', async ({
    twoUserContext,
  }) => {
    const { alice, bob } = twoUserContext;
    const partnership = await createPartnership(alice.user.id, bob.user.id);
    await createPendingSession(partnership.id, alice.user.id);

    try {
      await alice.page.goto('/sessions');
      await expect(alice.page.getByTestId('confirmation-banner')).not.toBeVisible();
    } finally {
      await deletePairSessions(partnership.id);
      await deleteNotifications(alice.user.id);
      await deleteNotifications(bob.user.id);
      await deletePartnership(partnership.id);
    }
  });
});
