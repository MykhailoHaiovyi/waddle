import { expect, test } from '../fixtures/index';
import { deleteNotifications, getSeedUser } from '../fixtures/db';

test.describe('notifications', () => {
  test.beforeEach(async () => {
    const alice = await getSeedUser('alice@test.local');
    await deleteNotifications(alice.id);
  });

  test('no bell badge when there are no notifications', async ({ loginAs }) => {
    const { page } = await loginAs('alice@test.local');
    await page.goto('/dashboard');
    await expect(page.getByTestId('notification-badge-desktop')).not.toBeVisible();
  });

  test('bell badge appears after receiving a notification', async ({ loginAs }) => {
    const { page } = await loginAs('alice@test.local');
    await page.goto('/dashboard');

    await page.request.get('/api/dev/notify?type=SESSION_LOGGED');
    await page.reload();

    await expect(page.getByTestId('notification-badge-desktop')).toBeVisible({ timeout: 10000 });
  });

  test('clicking bell opens notification panel with message', async ({ loginAs }) => {
    const { page, user } = await loginAs('alice@test.local');
    await page.goto('/dashboard');

    await page.request.get('/api/dev/notify?type=SESSION_LOGGED');
    await page.reload();

    await page.getByRole('button', { name: 'Notifications' }).click();
    await expect(page.getByText(/logged a pair programming session/i)).toBeVisible();

    // Cleanup
    await deleteNotifications(user.id);
  });
});
