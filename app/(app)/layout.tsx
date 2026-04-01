import type { Metadata } from 'next';
import { auth } from '@/lib/auth';

import { redirect } from 'next/navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { BottomNav } from '@/components/layout/bottom-nav';
import { Topbar } from '@/components/layout/topbar';
import { Toaster } from '@/components/ui/sonner';
import { PushSubscriptionProvider } from '@/components/providers/push-subscription-provider';
import { QueryProvider } from '@/components/providers/query-provider';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: {
    template: '%s · PairWaddle',
    default: 'PairWaddle',
  },
};

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect('/');
  }

  if (!session.user.onboardingCompleted) {
    redirect('/onboarding');
  }

  return (
    <QueryProvider session={session}>
      <div className="flex min-h-svh bg-[#0c0c0c]">
        <Sidebar user={session.user} />

        <div className="flex-1 flex flex-col lg:ml-60 min-w-0">
          <Topbar />
          <main className="flex-1 py-4 pl-[max(1rem,var(--safe-left))] pr-[max(1rem,var(--safe-right))] pb-24 lg:p-7 lg:pb-7">
            {children}
          </main>
        </div>

        <BottomNav />
      </div>
      <Toaster />
      <PushSubscriptionProvider />
    </QueryProvider>
  );
}
