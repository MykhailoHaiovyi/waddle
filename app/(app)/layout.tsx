import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { BottomNav } from '@/components/layout/bottom-nav';
import { Topbar } from '@/components/layout/topbar';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect('/');
  }

  return (
    <div className="flex min-h-svh bg-[#0c0c0c]">
      <Sidebar user={session.user} />

      <div className="flex-1 flex flex-col lg:ml-55 min-w-0">
        <Topbar />
        <main className="flex-1 p-4 pb-21.5 lg:p-7 lg:pb-7">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
