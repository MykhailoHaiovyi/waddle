import { redirect } from 'next/navigation';
import { MatchesBrowser } from '@/components/matches/matches-browser';
import { auth } from '@/lib/auth';
import { getMatches } from '@/lib/actions/matches';

export default async function MatchesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const matches = await getMatches(session.user.id);

  return (
    <MatchesBrowser matches={matches} />
  );
}
