import { beforeEach, describe, expect, it, vi } from 'vitest';

const jar = new Map<string, string>();
let cookiesThrow = false;
const cookieStore = {
  get: (name: string) =>
    jar.has(name) ? { name, value: jar.get(name) as string } : undefined,
  delete: vi.fn((name: string) => jar.delete(name)),
};

vi.mock('next/headers', () => ({
  cookies: async () => {
    if (cookiesThrow) throw new Error('no request context');
    return cookieStore;
  },
}));

vi.mock('@/lib/db', () => ({
  db: {
    session: { findUnique: vi.fn() },
    account: { create: vi.fn(), findFirst: vi.fn() },
    user: {
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

import { signInCallback } from '@/lib/auth-sign-in';
import { db } from '@/lib/db';
import { createLinkToken, LINK_COOKIE } from '@/lib/link-account-token';

// biome-ignore lint/suspicious/noExplicitAny: test mocks
const m = db as any;
const SECRET = 'test-secret';
const account = {
  type: 'oauth',
  provider: 'google',
  providerAccountId: 'g-123',
  // biome-ignore lint/suspicious/noExplicitAny: test fixture
} as any;
const params = {
  user: { id: 'random-uuid', email: 'x@example.com' },
  account,
  profile: { sub: 'g-123' },
};

function loggedInAs(userId: string) {
  jar.set('authjs.session-token', 'sess');
  m.session.findUnique.mockResolvedValue({
    userId,
    expires: new Date(Date.now() + 60_000),
  });
}

function expectNoWrites() {
  expect(m.account.create).not.toHaveBeenCalled();
  expect(m.user.create).not.toHaveBeenCalled();
  expect(m.user.deleteMany).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  jar.clear();
  cookiesThrow = false;
  process.env.AUTH_SECRET = SECRET;
  m.account.create.mockResolvedValue({});
  m.user.update.mockResolvedValue({});
  m.user.updateMany.mockResolvedValue({});
  m.user.findFirst.mockResolvedValue(null);
});

describe('signInCallback — linking', () => {
  it.each([
    ['raw user id', () => 'user-a'],
    [
      'edited signature',
      () => {
        const t = createLinkToken('user-a');
        return t.slice(0, -1) + (t.at(-1) === 'A' ? 'B' : 'A');
      },
    ],
  ])('rejects forged cookie (%s)', async (_, make) => {
    loggedInAs('user-a');
    jar.set(LINK_COOKIE, make());
    expect(await signInCallback(params)).toBe(
      '/account-preferences?error=LinkFailed',
    );
    expectNoWrites();
    expect(jar.has(LINK_COOKIE)).toBe(false);
  });

  it('fails closed when the session lookup throws', async () => {
    jar.set('authjs.session-token', 'sess');
    m.session.findUnique.mockRejectedValue(new Error('db down'));
    jar.set(LINK_COOKIE, createLinkToken('user-a'));
    expect(await signInCallback(params)).toBe(
      '/account-preferences?error=LinkFailed',
    );
    expectNoWrites();
  });

  it('returns /?error=LinkFailed without a session cookie', async () => {
    jar.set(LINK_COOKIE, createLinkToken('user-a'));
    expect(await signInCallback(params)).toBe('/?error=LinkFailed');
    expectNoWrites();
  });

  it('returns /?error=LinkFailed when the session expired', async () => {
    jar.set('authjs.session-token', 'sess');
    m.session.findUnique.mockResolvedValue({
      userId: 'user-a',
      expires: new Date(Date.now() - 1000),
    });
    jar.set(LINK_COOKIE, createLinkToken('user-a'));
    expect(await signInCallback(params)).toBe('/?error=LinkFailed');
    expectNoWrites();
  });

  it("rejects a valid token for another user's id", async () => {
    loggedInAs('user-a');
    jar.set(LINK_COOKIE, createLinkToken('user-b'));
    expect(await signInCallback(params)).toBe(
      '/account-preferences?error=LinkFailed',
    );
    expectNoWrites();
  });

  it('links the account for the current user', async () => {
    loggedInAs('user-a');
    jar.set(LINK_COOKIE, createLinkToken('user-a'));
    expect(await signInCallback(params)).toBe('/account-preferences');
    expect(m.account.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: 'user-a' }),
      }),
    );
    expect(m.user.create).not.toHaveBeenCalled();
    expect(m.user.deleteMany).not.toHaveBeenCalled();
  });

  it('fails closed when AUTH_SECRET is unset', async () => {
    loggedInAs('user-a');
    jar.set(LINK_COOKIE, createLinkToken('user-a'));
    delete process.env.AUTH_SECRET;
    expect(await signInCallback(params)).toBe(
      '/account-preferences?error=LinkFailed',
    );
    expectNoWrites();
  });
});

describe('signInCallback — normal sign-in', () => {
  it('returns true without a link cookie', async () => {
    expect(await signInCallback(params)).toBe(true);
  });

  it('returns true when cookies() throws', async () => {
    cookiesThrow = true;
    expect(await signInCallback(params)).toBe(true);
  });
});
