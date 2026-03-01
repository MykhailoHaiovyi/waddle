import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { ProfilePreferences } from '@/components/profile/profile-preferences';

export default async function AccountPreferencesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: {
      accounts: {
        select: { provider: true, providerAccountId: true },
        take: 1,
      },
    },
  });

  if (!user) {
    redirect('/');
  }

  const account = user.accounts[0] ?? null;

  return (
    <div className="max-w-4xl">
      <ProfilePreferences account={account} />
    </div>
  );
}
