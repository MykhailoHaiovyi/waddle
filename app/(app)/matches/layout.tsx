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
    <div className="flex flex-col h-[calc(100svh-54px-16px-96px)] lg:h-[calc(100svh-54px-28px-28px)]">
      <div className="shrink-0">
        <MatchesTabBar requestCount={requestCount} />
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {children}
      </div>
    </div>
  );
}
