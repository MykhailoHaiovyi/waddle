import { expect, test } from '../fixtures/index';
import {
  createPartnerRequest,
  db,
  deleteNotifications,
  deletePartnerRequest,
  deletePartnership,
} from '../fixtures/db';

test.describe('partner request — full UI flow', () => {
  test('Alice sends request → Bob accepts → both see each other on /partner', async ({
    twoUserContext,
  }) => {
    const { alice, bob } = twoUserContext;
    let partnershipId: string | undefined;

    try {
      // Alice navigates to discover and connects with Bob
      await alice.page.goto('/matches/discover');
      await alice.page
        .getByRole('button', { name: /connect/i })
        .filter({ hasText: /connect/i })
        .first()
        .click();
      await expect(alice.page.getByText(/request sent/i)).toBeVisible({ timeout: 10000 });

      // Bob navigates to requests and accepts
      await bob.page.goto('/matches/requests');
      await expect(bob.page.getByText(alice.user.name ?? 'Alice Dev')).toBeVisible();
      await bob.page.getByRole('button', { name: /accept/i }).click();

      // Both navigate to /partner and see each other
      await alice.page.goto('/partner');
      await expect(alice.page.getByText(bob.user.name ?? 'Bob Coder')).toBeVisible();

      await bob.page.goto('/partner');
      await expect(bob.page.getByText(alice.user.name ?? 'Alice Dev')).toBeVisible();

      // DB assert
      const partnership = await db.partnership.findFirst({
        where: {
          OR: [
            { user1Id: alice.user.id, user2Id: bob.user.id },
            { user1Id: bob.user.id, user2Id: alice.user.id },
          ],
        },
      });
      expect(partnership).not.toBeNull();
      expect(partnership?.status).toBe('ACTIVE');
      partnershipId = partnership?.id;
    } finally {
      if (partnershipId) {
        await deleteNotifications(alice.user.id);
        await deleteNotifications(bob.user.id);
        await deletePartnership(partnershipId);
      }
      // Clean up any pending requests that weren't converted to a partnership
      const req = await db.partnerRequest.findFirst({
        where: { senderId: alice.user.id, receiverId: bob.user.id },
      });
      if (req) {
        await deleteNotifications(alice.user.id);
        await deleteNotifications(bob.user.id);
        await deletePartnerRequest(req.id);
      }
    }
  });

  test('Bob accepts a pre-created partner request via UI', async ({ twoUserContext }) => {
    const { alice, bob } = twoUserContext;
    const request = await createPartnerRequest(alice.user.id, bob.user.id);
    let partnershipId: string | undefined;

    try {
      await bob.page.goto('/matches/requests');
      await expect(bob.page.getByText(alice.user.name ?? 'Alice Dev')).toBeVisible();
      await bob.page.getByRole('button', { name: /accept/i }).click();

      await bob.page.goto('/partner');
      await expect(bob.page.getByText(alice.user.name ?? 'Alice Dev')).toBeVisible();

      const partnership = await db.partnership.findFirst({
        where: {
          OR: [
            { user1Id: alice.user.id, user2Id: bob.user.id },
            { user1Id: bob.user.id, user2Id: alice.user.id },
          ],
        },
      });
      expect(partnership).not.toBeNull();
      partnershipId = partnership?.id;
    } finally {
      await deleteNotifications(alice.user.id);
      await deleteNotifications(bob.user.id);
      if (partnershipId) {
        await deletePartnership(partnershipId);
      }
      // Delete request only if not already converted
      await deletePartnerRequest(request.id).catch(() => {});
    }
  });
});
