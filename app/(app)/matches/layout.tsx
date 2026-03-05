import { MatchesTabBar } from '@/components/matches/matches-tab-bar';

export default function MatchesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-[calc(100svh-54px-16px-96px)] lg:h-[calc(100svh-54px-28px-28px)]">
      <div className="shrink-0">
        <MatchesTabBar />
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {children}
      </div>
    </div>
  );
}
