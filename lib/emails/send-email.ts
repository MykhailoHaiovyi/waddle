import type { ReactElement } from 'react';

import { render } from '@react-email/components';

import { canEmailUser } from './can-email-user';
import { emailFrom } from './config';
import { resend } from './resend';

interface SendEmailOptions {
  recipientId: string;
  subject: string;
  template: ReactElement;
}

export async function sendEmail({
  recipientId,
  subject,
  template,
}: SendEmailOptions) {
  const recipient = await canEmailUser(recipientId);
  if (!recipient) return;

  const html = await render(template);

  await resend.emails.send({
    from: emailFrom,
    to: recipient.email,
    subject,
    html,
  });
}
