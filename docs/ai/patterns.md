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
import { useCurrentUser } from '@/hooks/auth/use-current-user';

const user = useCurrentUser(); // session?.user (undefined when signed out)
```

### Sign in

Use the existing actions in `lib/actions/auth.ts`: `signInWithGitHub`, `signInWithGoogle`, `signInWithEmail(formData)` (Resend magic link).

### Sign out (client component)

```ts
import { signOut } from 'next-auth/react';
signOut({ callbackUrl: '/' });
```

---

## Server Actions (`lib/actions/`)

All reads and mutations called from the client are server actions in `lib/actions/`. Bigger domains are folders:

```
lib/actions/<domain>/
  queries.ts     # 'use server' — reads
  mutations.ts   # 'use server' — writes (.tsx if it renders emails)
  index.ts       # re-exports; import from '@/lib/actions/<domain>'
```

Small domains are single files (`lib/actions/dashboard.ts`, `account.ts`, ...). Return `Result<T>`, never throw for expected errors:

```ts
// lib/actions/<domain>/mutations.ts
'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import type { Result } from '@/lib/types/result';
import { err, ok } from '@/lib/types/result';
import { schema } from '@/lib/validations/<domain>';

export async function updateSomething(
  id: string,
  data: unknown,
): Promise<Result<null>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized'); // fail closed

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid data');
  }

  // Scope to the session user — never to an id from the client alone
  await db.someModel.update({
    where: { id, userId: session.user.id },
    data: parsed.data,
  });
  return ok(null);
}
```

Queries return a safe empty value when unauthenticated (e.g. `return []`). Use `after()` from `next/server` for side effects that should not block the response (badges, score recalculation).

### API routes

Only in `app/api/` when Auth.js needs it, for links opened from email, for browser APIs like push subscriptions, or for dev tools. Check `await auth()` in each route.

---

## TanStack Query hooks (`hooks/<domain>/`)

```ts
// hooks/profile/use-profile.ts
import { useQuery } from '@tanstack/react-query';
import { getProfile } from '@/lib/actions/profile';

export const profileQueryKey = ['profile'] as const;
export function useProfile() {
  return useQuery({ queryKey: profileQueryKey, queryFn: getProfile });
}

// hooks/sessions/use-log-session.ts
'use client';
export function useLogSession() {
  const invalidate = useInvalidate(); // hooks/shared/use-invalidate.ts
  return useMutation({
    mutationFn: (data: SessionFormData) => logSession(data),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.sessions();
      invalidate.dashboard();
    },
  });
}
```

See `docs/ai/tanstack-query.md` for caching rules.

---

## Forms

React Hook Form + `zodResolver(schema)` with the schema from `lib/validations/`; submit through a mutation hook. Use shadcn primitives (`Input`, `Textarea`, `Select`, `Switch`, `Field`), not raw inputs. Validation errors: `text-coral text-sm`.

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
// Active partnerships for a user (also drops ones with no session in 7 days)
import { activePartnershipFilter } from '@/lib/partnerships';
const partnerships = await db.partnership.findMany({
  where: activePartnershipFilter(userId),
});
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
