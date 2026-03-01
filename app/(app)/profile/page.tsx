import { ArrowRight, Settings } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { ProfileForm } from '@/components/profile/profile-form';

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
    },
  });

  if (!user) {
    redirect('/');
  }

  return (
    <div className="max-w-4xl">

      <div className="grid grid-cols-1 gap-5">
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

        <Link
          href="/account-preferences"
          className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-dim transition-colors hover:border-border-hv hover:text-foreground lg:hidden"
        >
          <span className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Account Preferences
          </span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
