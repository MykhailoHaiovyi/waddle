# Paddle Integration Notes

## Account Deletion with Active Subscriptions

When a user deletes their account, an active Paddle subscription keeps billing them unless explicitly cancelled first.

### What to add to `deleteAccount` in `lib/actions/profile.ts`

Cancel the Paddle subscription **before** the DB transaction. If Paddle fails, return an error and leave the account intact — the user can retry.

```ts
export async function deleteAccount() {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  // ── Step 1: Cancel Paddle subscription ──────────────────────────
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { paddleCustomerId: true, subscriptionId: true },
  });

  if (user?.subscriptionId) {
    try {
      await paddle.subscriptions.cancel(user.subscriptionId, {
        effectiveFrom: 'immediately',
      });
    } catch (err) {
      console.error('Failed to cancel Paddle subscription:', err);
      return { error: 'Failed to cancel subscription. Please try again.' };
    }
  }

  // ── Step 2: DB delete (existing transaction) ─────────────────────
  await db.$transaction(async (tx) => {
    // ... (unchanged)
  });

  return { success: true };
}
```

### Why Paddle first, DB second

| Order | Paddle fails | DB fails |
|---|---|---|
| Paddle → DB | Account intact, user retries ✓ | Paddle cancelled but account still in DB — bad |
| DB → Paddle | User gone from DB, still billed ✗ | Account intact ✓ |

Paddle first is the safer failure mode.

### Schema change needed

```prisma
model User {
  paddleCustomerId   String?  @unique
  subscriptionId     String?  @unique
  planName           String?  // 'free' | 'pro' | 'expert'
  subscriptionStatus String?   // 'active' | 'trialing' | 'past_due' | 'cancelled' | 'paused'
  currentPeriodEnd   DateTime?
  // ...
}
```

Run `pnpm db:generate && pnpm db:migrate` after adding the fields.

### Webhook race condition

Cancelling a Paddle subscription fires events (`subscription.cancelled`, `subscription.updated`) that hit your webhook endpoint. By that point the user may no longer exist in the DB. Make sure the webhook handler ignores unknown customer IDs rather than throwing:

```ts
// app/api/webhooks/paddle/route.ts
const user = await db.user.findUnique({ where: { paddleCustomerId } });
if (!user) return NextResponse.json({ received: true }); // silently ignore
```

### Decisions to make at implementation time

- **Cancel timing** — immediately (`effectiveFrom: 'immediately'`) vs. end of billing period (`effectiveFrom: 'next_billing_period'`)
- **Refund** — Paddle handles pro-rated refunds automatically depending on plan settings
- **Delete Paddle customer** — keep the customer record; do not delete it so billing history is preserved for audits
