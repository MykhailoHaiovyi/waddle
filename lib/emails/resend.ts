import { Resend } from 'resend';

if (!process.env.AUTH_RESEND_KEY) {
  console.error(
    '[resend] email API key is not configured — emails will not be sent',
  );
}

export const resend = new Resend(process.env.AUTH_RESEND_KEY ?? 'no-key');
