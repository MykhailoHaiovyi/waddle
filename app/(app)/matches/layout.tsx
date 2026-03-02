import { redirect } from 'next/navigation';
import { MatchesTabBar } from '@/components/matches/matches-tab-bar';
import { auth } from '@/lib/auth';
import { getIncomingRequestCount } from '@/lib/actions/partner-request';

export default async function MatchesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const requestCount = await getIncomingRequestCount(session.user.id);

  return (
    <>
      <MatchesTabBar requestCount={requestCount} />
      {children}
    </>
  );
}
