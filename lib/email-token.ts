import { createHmac, randomBytes } from 'node:crypto';

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set');

export function signToken(raw: string): string {
  return createHmac('sha256', AUTH_SECRET as string)
    .update(raw)
    .digest('hex');
}

export function generateRawToken(): string {
  return randomBytes(32).toString('hex');
}
