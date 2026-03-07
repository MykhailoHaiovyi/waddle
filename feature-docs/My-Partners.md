Rebuild the /partner page in Waddle as a "My Partners" page supporting multiple active partnerships. Use Next.js server actions for all data mutations and server components for data fetching — no API routes.

## Rename
- Page title: "My Partners" (update sidebar nav, bottom nav, page title, and route label)
- Route stays: /partner

## Data fetching (server component)
In app/(app)/partner/page.tsx fetch directly using Prisma in the server component:
- Query all partnerships where (user_a_id or user_b_id) = current user id AND status = "active"
- For each partnership include the partner's: id, name, avatar, timezone, experience, bio, contactInfo, skills
- Include computed fields:
  - sessionCount: count of sessions in this partnership
  - daysTogether: days since partnership startedAt
  - streakCurrent: count of consecutive days with at least one session logged
  - matchScore: from the original PartnerRequest row between these two users
- Sort by matchScore descending

## Server actions: lib/actions/partnerships.ts
Create the following server actions using "use server":

endPartnership(partnershipId: string):
- Validate current user is part of this partnership
- Set status to "ended", endedAt to new Date()
- revalidatePath("/partner")

logSession(data: LogSessionInput):
- Input: { partnershipId, sessionType, durationMinutes, notes, rating }
- Validate current user is part of this partnership
- Validate durationMinutes >= 15, return error if not
- Check no session with same sessionType logged today for this partnership, return error if duplicate
- Create Session row, award XP to both users, update streak
- revalidatePath("/partner")
- revalidatePath("/sessions")

## Page: app/(app)/partner/page.tsx (server component)
Render:

### Header
- Label: "ACTIVE PARTNERSHIPS" uppercase muted 11px with letter-spacing
- Large bold counter: "1 / 2" (denominator = free plan limit of 2)
- Right: "⟳ Find more" outline button linking to /matches

### Partners grid (grid-2 desktop, single column mobile)
One card per partnership via components/partners/partner-card.tsx (client component)

Each card top to bottom:
1. Header row: avatar (lg, initials), name (bold 15px), timezone + experience (muted 11px), match % top-right (accent, 17px bold)
2. Online status dot + label
3. Tech stack tags
4. Divider
5. Stats row — three centered columns: Sessions (accent), Together in days (accent2), Streak 🔥 (warning)
6. Divider
7. "CURRENTLY WORKING ON" form-label, bio text (12px text-dim) — if empty show "Nothing shared yet" muted
8. "CONTACT" form-label, contactInfo text — if empty show "No contact info added" muted
9. Footer: "Log Session" btn-primary flex-1 opens modal, "End" btn-danger calls endPartnership action

## Log Session Modal: components/partners/log-session-modal.tsx (client component)
- Modal overlay: fixed, z-50, backdrop rgba(0,0,0,0.6)
- Header: "Logging session with [Name]" — partnership pre-selected, no select input
- Use React Hook Form for all form state
- Fields: session type (toggle chips), duration (select 15/30/45/60/90 min), notes (textarea, optional), star rating (1-5 interactive)
- On submit: call logSession server action
- Show inline error message below submit button if server action returns an error
- On success: close modal
- Close on backdrop click or Escape key

## Empty slot card
If partnerships.length < maxPartners:
- Dashed border card, same dimensions as partner card
- Centered: ◈ icon (accent, opacity 0.5, 30px), "Add a second partner" (13px semi-bold text-dim), "Accept a request or browse matches" (11px muted), "Find matches →" outline button
- Full card clickable → /matches
- Border highlights to var(--accent) on hover

## Styling
Use existing design tokens and classes from the prototype: card, avatar lg, tags, btn btn-primary btn-sm, btn btn-danger btn-sm, form-label, online-dot, text-muted, text-dim, var(--surface), var(--border), var(--accent) #6ecec8

Visual reference: waddle-prototype.html in the project root at id="page-my-partner"