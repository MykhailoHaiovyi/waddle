import { afterEach, describe, expect, it } from 'vitest';

import {
  createLinkToken,
  LINK_TTL_SECONDS,
  verifyLinkToken,
} from '@/lib/link-account-token';

const secret = 'test-secret';
const now = 1_700_000_000_000;
const opts = { secret, now };

describe('link account token', () => {
  it('returns uid for a valid token', () => {
    const t = createLinkToken('user-a', opts);
    expect(verifyLinkToken(t, 'user-a', opts)).toBe('user-a');
  });

  it('rejects a swapped payload with the old signature', () => {
    const [, sig] = createLinkToken('user-a', opts).split('.');
    const [forged] = createLinkToken('user-b', opts).split('.');
    expect(verifyLinkToken(`${forged}.${sig}`, 'user-b', opts)).toBeNull();
  });

  it('rejects a flipped signature character', () => {
    const t = createLinkToken('user-a', opts);
    const last = t.at(-1) === 'A' ? 'B' : 'A';
    expect(verifyLinkToken(t.slice(0, -1) + last, 'user-a', opts)).toBeNull();
  });

  it('rejects a wrong secret', () => {
    const t = createLinkToken('user-a', opts);
    expect(verifyLinkToken(t, 'user-a', { now, secret: 'other' })).toBeNull();
  });

  it.each(['', 'abc', 'a.b.c', 'user-a'])('rejects malformed %j', (t) => {
    expect(verifyLinkToken(t, 'user-a', opts)).toBeNull();
  });

  it('expires after the TTL', () => {
    const t = createLinkToken('user-a', opts);
    const ttl = LINK_TTL_SECONDS * 1000;
    expect(verifyLinkToken(t, 'user-a', { secret, now: now + ttl - 1 })).toBe(
      'user-a',
    );
    expect(
      verifyLinkToken(t, 'user-a', { secret, now: now + ttl + 1 }),
    ).toBeNull();
  });

  it("rejects another user's token", () => {
    const t = createLinkToken('user-b', opts);
    expect(verifyLinkToken(t, 'user-a', opts)).toBeNull();
    expect(verifyLinkToken(t, undefined, opts)).toBeNull();
  });

  describe('without AUTH_SECRET', () => {
    const prev = process.env.AUTH_SECRET;
    afterEach(() => {
      process.env.AUTH_SECRET = prev;
    });
    it('throws', () => {
      delete process.env.AUTH_SECRET;
      expect(() => createLinkToken('user-a')).toThrow();
      expect(() => verifyLinkToken('a.b', 'user-a')).toThrow();
    });
  });
});
