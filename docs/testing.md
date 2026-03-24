# Testing Strategy

## Current state

- **Vitest** is configured (`vitest.config.ts`) with globals enabled and `@` alias pointing to root.
- **3 test files** exist in `lib/__tests__/`: `matching.test.ts`, `sessions.test.ts`, `partnerships.test.ts`.
- **No component tests** (RTL not installed).
- **No Playwright** config or E2E tests.

---

## Tool mapping

| Layer | Tool | Reason |
|---|---|---|
| Pure functions, Zod schemas | Vitest | No DOM, fast, already set up |
| Components with logic, hooks | RTL + Vitest | `@testing-library/react` runs inside Vitest |
| Critical user journeys | Playwright | Full browser, auth flows, multi-step interactions |

---

## Vitest — unit tests

### Already covered
- `lib/__tests__/matching.test.ts` — `computeMatchScore()` (skill/goal/timezone/experience scoring)
- `lib/__tests__/sessions.test.ts` — `calculateXpEarned()`, `calculateStreak()`, `computeSessionGamification()`
- `lib/__tests__/partnerships.test.ts` — partnership utility functions

### Quick wins (not yet covered)

**`lib/utils.ts`**
- `formatRelativeTime()` — boundary cases (just now, minutes, hours, days)
- `initials()` — single name, two names, empty string

**`lib/constants/xp.ts`**
- `xpToLevel()` — level boundaries, beyond max level

**`lib/achievements.ts`**
- Badge unlock conditions — session count thresholds, streak milestones
- Level progression from XP total

**Zod validation schemas** (`lib/validations/`)
- `session.ts` — valid session passes; missing required fields, invalid duration, future date fail
- `profile.ts` — valid profile passes; empty bio, invalid URL, too-long name fail
- `filters.ts` — valid filter combo passes; unknown skill key, bad experience level fail
- `onboarding.ts` — complete wizard payload passes; skipped required steps fail

---

## RTL + Vitest — component & hook tests

Install: `pnpm add -D @testing-library/react @testing-library/user-event @testing-library/jest-dom`

Add to `vitest.config.ts`:
```ts
test: {
  environment: 'jsdom',
  setupFiles: ['./vitest.setup.ts'],
}
```

### Components worth testing

**Forms**
- `components/sessions/log-session-form.tsx` — validation errors surface, submit calls action with correct payload, rating/duration selectors work
- `components/profile/profile-form.tsx` — dirty state, field rendering, submit
- `components/onboarding/` wizard — step transitions, context updates, final submit

**Navigation**
- `components/layout/bottom-nav.tsx` — active link matches current pathname; correct href per tab
- `components/layout/sidebar.tsx` — same active-link logic on desktop

**Interactive UI**
- `components/matches/match-filters.tsx` — filter state changes trigger callback props
- `components/partners/end-partnership-dialog.tsx` — opens/closes, confirm triggers action
- `components/sessions/star-rating.tsx` — clicking a star updates value, hover preview

### Hooks worth testing

- `hooks/use-notifications-subscription.ts` — `renderHook()` + JSDOM events; verify `pagehide` disconnects WebSocket, `pageshow` reconnects
- `hooks/use-nav-badges.ts` — returns correct counts given mocked query data

### Skip
- `components/ui/` — shadcn primitives, tested upstream
- Skeleton/loader components — no logic
- Purely presentational cards (`MatchCardMini`, `StatCard`, etc.)

---

## Playwright — E2E tests

No config yet. Add with: `pnpm create playwright` (choose TypeScript, `e2e/` dir).

### Flows to cover

| Flow | Steps |
|---|---|
| Auth gate | Visit `/dashboard` unauthenticated → redirected to `/`; sign in → lands on `/dashboard` |
| Onboarding | New user completes all wizard steps → profile saved → redirected to dashboard |
| Log session | Open `LogSessionForm`, fill fields, submit → session appears in session list |
| Partner request | User A sends request → User B accepts → partnership visible for both |
| Notifications | Action that triggers notification → bell badge increments → panel shows entry |
| Session confirmation | Partner confirms session → XP awarded → streak updated |

### Notes
- Use a seeded test database or Prisma's `$transaction` + rollback pattern to isolate tests.
- GitHub OAuth cannot be tested end-to-end in CI; mock the session via NextAuth's `unstable_getServerSession` override or use Playwright's `storageState` with a pre-authenticated session fixture.

---

## File locations

```
lib/__tests__/          # Vitest unit tests (existing)
components/__tests__/   # RTL component tests (to create)
hooks/__tests__/        # RTL hook tests (to create)
e2e/                    # Playwright E2E tests (to create)
vitest.setup.ts         # jest-dom matchers setup (to create)
playwright.config.ts    # Playwright config (to create)
```
