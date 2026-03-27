import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';

export default async function OnboardingPage() {
  const session = await auth();
  const user = session?.user?.id
    ? await db.user.findUnique({
        where: { id: session.user.id },
        select: { name: true },
      })
    : null;

  return <OnboardingWizard initialName={user?.name ?? ''} />;
}
