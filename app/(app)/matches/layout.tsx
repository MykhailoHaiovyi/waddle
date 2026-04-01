import { MatchesTabBar } from '@/components/matches/matches-tab-bar';

export default function MatchesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <div className="sticky top-[calc(3.375rem+var(--safe-top))] z-40 bg-[#0c0c0c]">
        <MatchesTabBar />
      </div>
      {children}
    </div>
  );
}
