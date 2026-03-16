import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
import type { NotificationType } from '@/types';

const SAMPLES: { type: NotificationType; message: string }[] = [
  { type: 'REQUEST_SENT', message: 'Dmytro S. wants to pair with you' },
  { type: 'REQUEST_ACCEPTED', message: 'Olena M. accepted your partner request' },
  { type: 'REQUEST_DECLINED', message: 'Vasyl K. declined your partner request' },
  { type: 'SESSION_LOGGED', message: 'Dmytro S. logged a pair programming session with you' },
  { type: 'PARTNERSHIP_ENDED', message: 'Olena M. ended your partnership' },
  { type: 'BADGE_EARNED', message: 'You earned the "First Match" 🎯 badge!' },
];

// GET /api/dev/notify?type=REQUEST_SENT   — specific type
// GET /api/dev/notify                     — random sample
export async function GET(req: Request) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const requestedType = searchParams.get('type');

  const sample = requestedType
    ? SAMPLES.find((s) => s.type === requestedType) ?? SAMPLES[0]
    : SAMPLES[Math.floor(Math.random() * SAMPLES.length)];

  await createNotification(session.user.id, sample.type, sample.message);

  return NextResponse.json({ ok: true, ...sample });
}
