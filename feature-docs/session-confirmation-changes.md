# Session Confirmation Flow — UI Changes

## User Story

**As a user, I want to log a session with my partner so that our shared progress is tracked and verified by both sides.**

### Acceptance Criteria

- [ ] When I submit a session (type, duration, description, rating), it is saved with a `PENDING` status
- [ ] My partner receives a notification that a session is awaiting their confirmation
- [ ] My partner can confirm or reject the session from the Sessions page or notification
- [ ] If confirmed, both of us earn XP, the streak updates, and the session appears as `CONFIRMED` for both
- [ ] If rejected, the session is marked as `REJECTED`, I am notified, and no XP is awarded
- [ ] If my partner does not respond within 48 hours, the session auto-confirms
- [ ] The session list shows status badges so both partners can see what is pending vs confirmed
- [ ] I cannot log a session unless I have at least one active partnership
- [ ] The one-session-per-type-per-day limit is removed — partners can log multiple session types in the same day

---

## Schema Changes

Three targeted additions to `schema.prisma` — no new models needed.

### 1. Add `SessionStatus` enum

```prisma
enum SessionStatus {
  PENDING
  CONFIRMED
  REJECTED
}
```

### 2. Add `status` and `confirmedAt` to `PairSession`

```prisma
model PairSession {
  ...
  status        SessionStatus @default(PENDING)  // ← add
  confirmedAt   DateTime?                        // ← add
  ...
}
```

### 3. Add new `NotificationType` values

```prisma
enum NotificationType {
  ...
  SESSION_CONFIRMATION_REQUEST  // ← sent to partner
  SESSION_CONFIRMED             // ← sent back to logger
  SESSION_REJECTED              // ← sent back to logger
}
```

> The `Partnership` already links both users, so the confirming party can always be derived from `partnershipId` + `loggedById`.

---

## Migration Notes

Existing `PairSession` rows were logged without a confirmation flow and have no `status` value. When adding the `status` column, backfill all existing sessions to `CONFIRMED` so they are not treated as pending:

```sql
UPDATE "PairSession" SET status = 'CONFIRMED', "confirmedAt" = "createdAt";
```

This preserves historical data and ensures existing XP, streaks, and stats are unaffected.

---

## Prototype Changes

- **Hint text** added under "Log a Session" explaining that the partner needs to confirm before XP is awarded
- **Button** renamed to "Submit session — partner will confirm"
- **Confirmation banner** added at the top of the session list (partner's view) with Confirm / Not accurate buttons — both are interactive and show feedback
- **Status badges** on each session row showing `⏳ awaiting confirmation` or `✓ confirmed`
- **Tab filter** — All / Pending / Confirmed so users can quickly see what needs action
- **Notification** added for the session confirmation request
