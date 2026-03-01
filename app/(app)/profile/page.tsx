import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { ProfileForm } from '@/components/profile/profile-form';
import { ProfilePreferences } from '@/components/profile/profile-preferences';

export default async function ProfilePage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: {
      skills: { include: { skill: true } },
      goals: true,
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

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <ProfileForm
          user={{
            id: user.id,
            name: user.name,
            image: user.image,
            bio: user.bio,
            experience: user.experience,
            timezone: user.timezone,
            contactInfo: user.contactInfo,
            isLooking: user.isLooking,
            xp: user.xp,
            skills: user.skills,
            goals: user.goals,
          }}
        />

        <ProfilePreferences account={account} />
      </div>
    </div>
  );
}
