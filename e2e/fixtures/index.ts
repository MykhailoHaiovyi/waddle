import { expect, test as base } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { createSession, deleteSession, getSeedUser } from './db';
import type { User } from '@prisma/client';

// ─── Types ────────────────────────────────────────────────────────────────────

export type LoginResult = {
  page: Page;
  context: BrowserContext;
  user: User;
  sessionToken: string;
};

type Fixtures = {
  loginAs: (email: string) => Promise<LoginResult>;
  twoUserContext: { alice: LoginResult; bob: LoginResult };
};

// ─── Cookie helper ────────────────────────────────────────────────────────────

export async function addSessionCookie(context: BrowserContext, token: string) {
  await context.addCookies([
    {
      name: 'authjs.session-token',
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    },
  ]);
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

export const test = base.extend<Fixtures>({
  /**
   * Factory fixture: `const { page } = await loginAs('alice@test.local')`
   * Each call creates an isolated BrowserContext + injects a DB session cookie.
   * All contexts and sessions are cleaned up in afterEach (LIFO).
   */
  // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture signature requires destructuring
  loginAs: async ({ browser }, use) => {
    const cleanups: (() => Promise<void>)[] = [];

    const loginAs = async (email: string): Promise<LoginResult> => {
      const user = await getSeedUser(email);
      const sessionToken = await createSession(user.id);
      const context = await browser.newContext();
      const page = await context.newPage();

      // Navigate first so the cookie domain is resolved before adding cookies.
      await page.goto('/');
      await addSessionCookie(context, sessionToken);

      cleanups.push(async () => {
        await deleteSession(sessionToken).catch(() => {});
        await context.close().catch(() => {});
      });

      return { page, context, user, sessionToken };
    };

    await use(loginAs);

    for (const cleanup of cleanups.reverse()) {
      await cleanup();
    }
  },

  /**
   * Creates two isolated BrowserContext instances — one for Alice, one for Bob.
   * Use for multi-user flows (partner requests, session confirmation).
   */
  // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture signature requires destructuring
  twoUserContext: async ({ browser }, use) => {
    const cleanups: (() => Promise<void>)[] = [];

    const loginUser = async (email: string): Promise<LoginResult> => {
      const user = await getSeedUser(email);
      const sessionToken = await createSession(user.id);
      const context = await browser.newContext();
      const page = await context.newPage();

      await page.goto('/');
      await addSessionCookie(context, sessionToken);

      cleanups.push(async () => {
        await deleteSession(sessionToken).catch(() => {});
        await context.close().catch(() => {});
      });

      return { page, context, user, sessionToken };
    };

    const alice = await loginUser('alice@test.local');
    const bob = await loginUser('bob@test.local');

    await use({ alice, bob });

    for (const cleanup of cleanups.reverse()) {
      await cleanup();
    }
  },
});

export { expect };
