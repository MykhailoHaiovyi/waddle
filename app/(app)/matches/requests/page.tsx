import { redirect } from 'next/navigation';
import { IncomingRequests } from '@/components/matches/incoming-requests';
import { auth } from '@/lib/auth';
import { getIncomingRequests } from '@/lib/actions/partner-request';

export default async function RequestsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/');
  }

  const incomingRequests = await getIncomingRequests(session.user.id);

  if (incomingRequests.length === 0) {
    return (
      <p className="py-12 text-center text-text-dim">
        No incoming requests yet. Check back later!
      </p>
    );
  }

  return <IncomingRequests requests={incomingRequests} />;
}
