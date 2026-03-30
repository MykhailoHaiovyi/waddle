if (!process.env.EMAIL_FROM) {
  console.error(
    '[email] sender address is not configured — emails will not be sent',
  );
}
if (!process.env.AUTH_URL) {
  console.error(
    '[email] app URL is not configured — email links will be broken',
  );
}

export const emailFrom = process.env.EMAIL_FROM ?? '';
export const appUrl = process.env.AUTH_URL ?? '';
