# patterns.md — Waddle

Copy-paste templates for the most common tasks. All patterns follow project conventions.

---

## Auth

### Server Component / page

```ts
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';

const session = await auth();
if (!session) redirect('/');
const userId = session.user.id; // string — narrowed after check
```

### Client Component

```ts
'use client';
import { useCurrentUser } from '@/hooks/use-current-user';

const user = useCurrentUser(); // returns session?.user or null
```

### Sign in (server action)

```ts
import { signIn } from '@/lib/auth';
await signIn('github', { redirectTo: '/dashboard' });
```

### Sign out (client component)

```ts
import { signOut } from 'next-auth/react';
signOut({ callbackUrl: '/' });
```

---

## Protected page with server-side data

```tsx
// app/(app)/<route>/page.tsx
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';

export default async function ExamplePage() {
  const session = await auth();
  if (!session) redirect('/');

  const data = await db.someModel.findMany({
    where: { userId: session.user.id },
  });

  return (
    <div className="space-y-6">
      {data.map((item) => (
        <div key={item.id}>{/* render */}</div>
      ))}
    </div>
  );
}
```

Note: `(app)/layout.tsx` already redirects unauthenticated users, but repeat `await auth()` in each page to narrow `session.user.id` to a non-null `string`.

---

## Server Action

Prefer Server Actions over API routes for all mutations. Co-locate actions next to the page that uses them.

```ts
// app/(app)/<route>/actions.ts
'use server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { redirect } from 'next/navigation';
import { schema } from '@/lib/validations/<domain>';

export async function createSomething(formData: unknown) {
  const session = await auth();
  if (!session) redirect('/');

  const parsed = schema.safeParse(formData);
  if (!parsed.success) throw new Error('Invalid data');

  await db.someModel.create({
    data: { ...parsed.data, userId: session.user.id },
  });
}

export async function updateSomething(id: string, formData: unknown) {
  const session = await auth();
  if (!session) redirect('/');

  const parsed = schema.safeParse(formData);
  if (!parsed.success) throw new Error('Invalid data');

  await db.someModel.update({
    where: { id, userId: session.user.id }, // always scope to current user
    data: parsed.data,
  });
}

export async function deleteSomething(id: string) {
  const session = await auth();
  if (!session) redirect('/');

  await db.someModel.delete({ where: { id, userId: session.user.id } });
}
```

### When to still use an API route

Only reach for `app/api/` when:
- Auth.js requires it (`app/api/auth/[...nextauth]/route.ts` — always needed)
- A client component needs to **poll** on an interval (e.g. notifications)
- An external service sends a **webhook**

---

## Zod validation schema

```ts
// lib/validations/profile.ts
import { z } from 'zod';
import { TECH_SKILLS, GOAL_TYPES } from '@/lib/constants';

const goalValues = GOAL_TYPES.map((g) => g.value) as [string, ...string[]];

export const profileSchema = z.object({
  bio: z.string().max(300).optional(),
  timezone: z.string().optional(),
  experience: z.enum(['JUNIOR', 'MID', 'SENIOR']).optional(),
  contactInfo: z.string().max(100).optional(),
  skills: z.array(z.enum(TECH_SKILLS)).min(1, 'Select at least one skill'),
  goals: z.array(z.enum(goalValues as any)).min(1, 'Select at least one goal'),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
```

Always validate skills against `z.enum(TECH_SKILLS)` — the catalogue is closed.

---

## Form with React Hook Form + Zod + Server Action

```tsx
'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { profileSchema, type ProfileFormValues } from '@/lib/validations/profile';
import { updateProfile } from './actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ProfileForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({ resolver: zodResolver(profileSchema) });

  const onSubmit = async (data: ProfileFormValues) => {
    await updateProfile(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input {...register('bio')} placeholder="Bio" />
      {errors.bio && <p className="text-coral text-sm">{errors.bio.message}</p>}
      <Button type="submit" disabled={isSubmitting}>Save</Button>
    </form>
  );
}
```

- Use shadcn primitives (`<Input>`, `<Textarea>`, `<Select>`, `<Switch>`) — never raw HTML inputs.
- Validation errors: `text-coral text-sm`.

---

## New component skeleton

```tsx
// components/<folder>/<component-name>.tsx
import { cn } from '@/lib/utils';

interface Props {
  className?: string;
}

export function ComponentName({ className }: Props) {
  return (
    <div className={cn('', className)}>
      {/* content */}
    </div>
  );
}
```

- Named export only — no default exports.
- Add `'use client'` only if the component uses hooks or event handlers.
- Place in the correct folder: `shared/` if used in 2+ feature areas; otherwise `<feature>/`.

---

## Key Prisma patterns

```ts
import { db } from '@/lib/db';

// User with skills and goals
const user = await db.user.findUnique({
  where: { id },
  include: {
    skills: { include: { skill: true } },
    goals: true,
  },
});
// user.skills[n].skill.name → 'React'
// user.goals[n].goal        → 'PAIR_PROGRAMMING'

// Active partnership for a user (user can be user1 or user2)
const partnership = await db.partnership.findFirst({
  where: {
    OR: [{ user1Id: userId }, { user2Id: userId }],
    endedAt: null,
  },
  include: { user1: true, user2: true },
});

// Replace a user's skills atomically
const skillRecords = await db.skill.findMany({ where: { name: { in: selectedNames } } });
await db.$transaction([
  db.userSkill.deleteMany({ where: { userId } }),
  db.userSkill.createMany({
    data: skillRecords.map((s) => ({ userId, skillId: s.id })),
  }),
]);

// Log a pair session + award XP atomically
await db.$transaction([
  db.pairSession.create({ data: { partnershipId, loggedById, type, durationMins, xpEarned } }),
  db.user.update({ where: { id: loggedById }, data: { xp: { increment: xpEarned } } }),
]);
```

### Composite PK reminder

`UserSkill`, `UserGoal`, and `UserBadge` have no `id` field — their PK is composite:

```ts
// Delete a specific skill link
db.userSkill.delete({ where: { userId_skillId: { userId, skillId } } });

// Delete a specific goal
db.userGoal.delete({ where: { userId_goal: { userId, goal } } });
```

---

## Server vs Client Component decision

| Use Server Component when…       | Use `'use client'` when…                    |
| -------------------------------- | ------------------------------------------- |
| Fetching data from DB / API      | Using `useState`, `useEffect`, or any hook  |
| Reading auth session             | Handling user events (`onClick`, `onChange`)|
| Rendering static / streamed UI   | Using browser APIs (`window`, `document`)   |
| Keeping secrets off the client   | Using TanStack Query or Zustand             |

Default to Server Components. Push `'use client'` as far down the tree as possible.

---

## Styling quick reference

```tsx
// Primary button
<Button className="bg-teal text-background hover:bg-teal-hover">Connect</Button>

// Danger text
<p className="text-coral text-sm">Something went wrong</p>

// Card
<div className="rounded-lg bg-surface border border-border p-4">…</div>

// Secondary / muted text
<span className="text-text-muted text-sm">Last active 2 days ago</span>

// Loading state placeholder
<div className="text-text-muted">Loading…</div>
```
