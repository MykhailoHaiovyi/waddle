# Email Notifications — Implementation Plan

## Overview

Send transactional emails via **Resend** for partner request and session lifecycle events. Emails are only sent when the recipient has a verified email address (`User.email !== null`) and has not opted out (`User.emailNotifications === true`).

---

## 1. Dependencies & environment

```bash
pnpm add react-email @react-email/components
```

`resend` is already installed. Add the missing env vars to `.env`:

```env
# All required env vars already exist:
# AUTH_RESEND_KEY — Resend API key
# AUTH_URL        — base URL for CTA links
# EMAIL_FROM      — already set to "noreply@pairwaddle.dev"
```

---

## 2. Schema change

Add the opt-out flag to `prisma/schema.prisma`:

```prisma
model User {
  // ...existing fields...

  // Preferences
  emailNotifications   Boolean @default(true)
}
```

Then run:

```bash
pnpm db:migrate   # creates migration: add_email_notifications_flag
pnpm db:generate
```

---

## 3. Resend client

`getResend()` already exists in `lib/actions/account.ts` and uses `AUTH_RESEND_KEY`. Import and reuse it in the send helper — no new client file needed.

---

## 4. Email guard utility

Before sending any email, check both conditions.

**`lib/emails/can-email-user.ts`**

```ts
import { db } from '@/lib/db';

export async function canEmailUser(userId: string): Promise<{ email: string } | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, emailNotifications: true },
  });

  if (!user?.email || !user.emailNotifications) return null;

  return { email: user.email };
}
```

---

## 5. Email templates

Create one React Email component per notification type under `lib/emails/templates/`.

**Example — `lib/emails/templates/partner-request-received.tsx`**

```tsx
import {
  Body, Button, Container, Head, Html, Preview, Text,
} from '@react-email/components';

interface Props {
  senderName: string;
  appUrl: string;
}

export function PartnerRequestReceivedEmail({ senderName, appUrl }: Props) {
  return (
    <Html>
      <Head />
      <Preview>{senderName} sent you a partner request on Waddle</Preview>
      <Body>
        <Container>
          <Text>{senderName} wants to be your accountability partner.</Text>
          <Button href={`${appUrl}/matches/requests`}>View Request</Button>
        </Container>
      </Body>
    </Html>
  );
}
```

Create a template for each event (see section 7 for the full list).

---

## 6. Send helper

**`lib/emails/send-email.ts`**

```ts
import { render } from '@react-email/components';

import { getResend } from '@/lib/actions/account';
import { canEmailUser } from './can-email-user';

interface SendEmailOptions {
  recipientId: string;
  subject: string;
  template: React.ReactElement;
}

export async function sendEmail({ recipientId, subject, template }: SendEmailOptions) {
  const recipient = await canEmailUser(recipientId);
  if (!recipient) return;

  const html = await render(template);
  const resend = getResend();

  await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: recipient.email,
    subject,
    html,
  });
}
```

> Note: `getResend()` is not currently exported from `account.ts` — extract it to `lib/emails/resend.ts` or export it so `send-email.ts` can import it.

---

## 7. Trigger points

Call `sendEmail` inside the relevant server actions **after** a successful DB write. Failures must not throw — wrap in `try/catch` so a broken email never rolls back a DB operation.

| Event | Server action file | Recipient | Template |
|---|---|---|---|
| Partner request received | `lib/actions/partner-requests/mutations.ts` | `receiverId` | `PartnerRequestReceivedEmail` |
| Partner request accepted | `lib/actions/partner-requests/mutations.ts` | `senderId` | `PartnerRequestAcceptedEmail` |
| Partner request declined | `lib/actions/partner-requests/mutations.ts` | `senderId` | `PartnerRequestDeclinedEmail` |
| Session log confirmation request | `lib/actions/sessions/mutations.ts` | other partner | `SessionConfirmationRequestEmail` |
| Session log confirmed | `lib/actions/sessions/mutations.ts` | `loggedById` | `SessionConfirmedEmail` |
| Session log rejected | `lib/actions/sessions/mutations.ts` | `loggedById` | `SessionRejectedEmail` |

**Pattern to follow in every trigger:**

```ts
// after successful DB write
try {
  await sendEmail({
    recipientId: targetUserId,
    subject: 'You have a new partner request on Waddle',
    template: <PartnerRequestReceivedEmail senderName={sender.name ?? 'Someone'} appUrl={process.env.AUTH_URL!} />,
  });
} catch (err) {
  console.error('[email] failed to send partner-request-received:', err);
}
```

---

## 8. Opt-out UI

### 8a. Expose field in `getProfile`

In `lib/actions/profile/queries.ts`, add `emailNotifications` to the `select`:

```ts
select: {
  // ...existing fields...
  emailNotifications: true,
}
```

### 8b. Server action

Add to `lib/actions/profile/mutations.ts`:

```ts
export async function updateEmailNotifications(enabled: boolean) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  await db.user.update({
    where: { id: session.user.id },
    data: { emailNotifications: enabled },
  });

  return { success: true };
}
```

Export from `lib/actions/profile/index.ts`:

```ts
export { deleteAccount, updateProfile, updateEmailNotifications } from './mutations';
```

### 8c. UI toggle

Add a **Notifications** section to `components/profile/profile-preferences.tsx` above the Account section:

```tsx
'use client';

import { useState, useTransition } from 'react';
import { Switch } from '@/components/ui/switch';
import { updateEmailNotifications } from '@/lib/actions/profile';
import { useProfile } from '@/hooks/use-profile';

// inside ProfilePreferences, before the Account section:
const { data: profile } = useProfile();
const [enabled, setEnabled] = useState(profile?.emailNotifications ?? true);
const [isPending, startTransition] = useTransition();

function handleToggle(value: boolean) {
  setEnabled(value);
  startTransition(async () => {
    await updateEmailNotifications(value);
  });
}
```

```tsx
<div className="rounded-lg border border-border bg-surface p-5">
  <h3 className="mb-3 text-[0.6875rem] uppercase tracking-wide text-text-muted">
    Notifications
  </h3>
  <div className="flex items-center justify-between">
    <div>
      <p className="text-sm font-medium">Email notifications</p>
      <p className="text-xs text-text-muted">
        Partner requests, session confirmations, and updates
      </p>
    </div>
    <Switch
      checked={enabled}
      onCheckedChange={handleToggle}
      disabled={isPending}
    />
  </div>
</div>
```

---

## 9. Implementation order

1. No new env vars needed — `AUTH_RESEND_KEY`, `AUTH_URL`, and `EMAIL_FROM` are already set
2. Install `react-email @react-email/components`
3. Extract/export `getResend()` so it can be imported outside `account.ts`
4. Run schema migration + `db:generate`
5. Create `lib/emails/can-email-user.ts` and `lib/emails/send-email.ts`
6. Build templates in `lib/emails/templates/`
7. Add `sendEmail` calls in server actions
8. Update `getProfile` select + add `updateEmailNotifications` action
9. Update `ProfilePreferences` UI
