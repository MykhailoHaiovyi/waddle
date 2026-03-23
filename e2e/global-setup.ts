import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

import { db } from './fixtures/db';

export default async function globalSetup() {
  const alice = await db.user.findUnique({ where: { email: 'alice@test.local' } });
  const bob = await db.user.findUnique({ where: { email: 'bob@test.local' } });

  if (!alice || !bob) {
    throw new Error(
      'Seed users not found. Run: pnpm db:seed\n' +
        `alice@test.local: ${alice ? 'ok' : 'MISSING'}\n` +
        `bob@test.local: ${bob ? 'ok' : 'MISSING'}`,
    );
  }

  await db.$disconnect();
}
