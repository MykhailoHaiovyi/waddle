import { redirect } from 'next/navigation';
import { DiscoverBrowser } from '@/components/matches/discover-browser';
import { auth } from '@/lib/auth';
import { getMatches } from '@/lib/actions/matches';

export default async function DiscoverPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const matches = await getMatches(session.user.id);

  return <DiscoverBrowser matches={matches} />;
}
