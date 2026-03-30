# Email Notifications — User Stories

## Overview

Users receive transactional emails for key lifecycle events around partner requests and coding sessions. Emails are triggered server-side after successful DB writes and respect per-user opt-out preferences.

---

## US-001: Partner Request Received

**As a** Waddle user,
**I want to** receive an email when another user sends me a partner request,
**So that** I don't miss potential accountability partner matches even when I'm not actively using the app.

**Acceptance criteria:**
- Email is sent when a `PartnerRequest` with `status: PENDING` is created targeting me
- Email includes the sender's name, avatar URL, and a brief profile summary (tech skills, goals)
- Email contains a deep-link CTA to `/matches` where I can accept or decline
- Email is not sent if I have email notifications disabled in profile settings

---

## US-002: Partner Request Accepted

**As a** Waddle user who sent a partner request,
**I want to** receive an email when my request is accepted,
**So that** I know I have a new partner and can start planning sessions.

**Acceptance criteria:**
- Email is sent when `PartnerRequest.status` transitions `PENDING → ACCEPTED`
- Email includes the accepting user's name and a CTA to `/partner`
- Email confirms the partnership is now active

---

## US-003: Partner Request Declined

**As a** Waddle user who sent a partner request,
**I want to** receive an email when my request is declined,
**So that** I can continue looking for other compatible partners.

**Acceptance criteria:**
- Email is sent when `PartnerRequest.status` transitions `PENDING → DECLINED`
- Email is tactful — no reason is exposed, just a neutral "they aren't available"
- Email includes a CTA back to `/matches` to find other partners

---

## US-004: Session Log Confirmation Request

**As a** Waddle user,
**I want to** receive an email when my partner logs a completed session that includes me,
**So that** I can confirm or reject it even when I'm not actively using the app.

**Acceptance criteria:**
- Email is sent when a `PairSession` is created with `status: PENDING` where I am not `loggedById`
- Email includes session type, duration, and description (if provided) as logged by my partner
- Email contains a CTA to `/sessions` to confirm or reject
- Email includes the logger's name

---

## US-005: Session Log Confirmed

**As a** Waddle user who logged a session,
**I want to** receive an email when my partner confirms it,
**So that** I know the session is verified and XP has been awarded.

**Acceptance criteria:**
- Email is sent when `PairSession.status` transitions `PENDING → CONFIRMED`
- Email recaps the confirmed session details (type, duration, XP earned)

---

## US-006: Session Log Rejected

**As a** Waddle user who logged a session,
**I want to** receive an email when my partner rejects it,
**So that** I'm aware the session was not verified and no XP was awarded.

**Acceptance criteria:**
- Email is sent when `PairSession.status` transitions `PENDING → REJECTED`
- Email is neutral in tone — no blame, just states the session was not confirmed
- Email includes a CTA to `/sessions`

---

## Technical notes

| Concern | Approach |
|---|---|
| Email delivery | Resend or Nodemailer (env-configured SMTP) — add `EMAIL_FROM`, `RESEND_API_KEY` to `.env` |
| Trigger point | Server actions in `lib/actions/partnerships/` and `lib/actions/sessions/` — send email after successful DB write |
| Templates | React Email components in `lib/emails/` — one component per notification type |
| User opt-out | Add `emailNotifications: Boolean @default(true)` to `User` in `prisma/schema.prisma` |
| Idempotency | Guard sends with a status check before emailing — never re-send for the same transition |
