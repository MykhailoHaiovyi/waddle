# Stripe Integration Notes

## Account Deletion with Active Subscriptions

When a user deletes their account, an active Stripe subscription keeps billing them unless explicitly cancelled first.

### What to add to `deleteAccount` in `lib/actions/profile.ts`

Cancel the Stripe subscription **before** the DB transaction. If Stripe fails, return an error and leave the account intact — the user can retry.

```ts
export async function deleteAccount() {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  // ── Step 1: Cancel Stripe subscription ──────────────────────────
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (user?.stripeCustomerId) {
    const subs = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: 'active',
    });
    await Promise.all(subs.data.map((s) => stripe.subscriptions.cancel(s.id)));
  }

  // ── Step 2: DB delete (existing transaction) ─────────────────────
  await db.$transaction(async (tx) => {
    // ... (unchanged)
  });

  return { success: true };
}
```

### Why Stripe first, DB second

| Order | Stripe fails | DB fails |
|---|---|---|
| Stripe → DB | Account intact, user retries ✓ | Stripe cancelled but account still in DB — bad |
| DB → Stripe | User gone from DB, still billed ✗ | Account intact ✓ |

Stripe first is the safer failure mode.

### Schema change needed

```prisma
model User {
  stripeCustomerId String? @unique
  // ...
}
```

Run `pnpm db:generate && pnpm db:migrate` after adding the field.

### Webhook race condition

Deleting a Stripe customer fires events (`customer.deleted`, `customer.subscription.deleted`) that hit your webhook endpoint. By that point the user no longer exists in the DB. Make sure the webhook handler ignores unknown customer IDs rather than throwing:

```ts
// app/api/webhooks/stripe/route.ts
const user = await db.user.findUnique({ where: { stripeCustomerId } });
if (!user) return NextResponse.json({ received: true }); // silently ignore
```

### Decisions to make at implementation time

- **Cancel timing** — immediately (`stripe.subscriptions.cancel`) vs. end of billing period (`stripe.subscriptions.update({ cancel_at_period_end: true })`)
- **Refund** — pro-rate remaining days or not (Stripe dashboard setting or API param)
- **Delete Stripe customer** — yes for a clean break, no if you want to keep billing history for audits
