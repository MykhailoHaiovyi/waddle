import { redirect } from 'next/navigation';
import { MatchesBrowser } from '@/components/matches/matches-browser';
import { auth } from '@/lib/auth';
import { getMatches } from '@/lib/actions/matches';
import { getIncomingRequests } from '@/lib/actions/partner-request';

export default async function MatchesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const [matches, incomingRequests] = await Promise.all([
    getMatches(session.user.id),
    getIncomingRequests(session.user.id),
  ]);

  return (
    <MatchesBrowser matches={matches} incomingRequests={incomingRequests} />
  );
}
