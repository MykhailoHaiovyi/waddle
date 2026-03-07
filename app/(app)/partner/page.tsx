import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';
import { EmptyPartnerSlot } from '@/components/partners/empty-partner-slot';
import { PartnerCard } from '@/components/partners/partner-card';
import type { PartnerCardData } from '@/components/partners/partner-card';

function computeStreak(sessionDates: Date[]): number {
  if (sessionDates.length === 0) return 0;

  const dateSet = new Set(
    sessionDates.map((d) => d.toISOString().slice(0, 10)),
  );

  let streak = 0;
  const today = new Date();

  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (dateSet.has(key)) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  return streak;
}

export default async function PartnerPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/');

  const userId = session.user.id;

  const [viewer, partnerships] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      include: { skills: true, goals: true },
    }),
    db.partnership.findMany({
      where: {
        OR: [{ user1Id: userId }, { user2Id: userId }],
        endedAt: null,
      },
      include: {
        user1: {
          include: {
            skills: { include: { skill: true } },
            goals: true,
          },
        },
        user2: {
          include: {
            skills: { include: { skill: true } },
            goals: true,
          },
        },
        sessions: { select: { createdAt: true } },
      },
    }),
  ]);

  if (!viewer) redirect('/');

  const maxPartners = viewer.maxPartners;

  const partners: PartnerCardData[] = partnerships
    .map((p) => {
      const partner = p.user1Id === userId ? p.user2 : p.user1;
      const matchScore = computeMatchScore(
        {
          skills: viewer.skills,
          goals: viewer.goals,
          timezone: viewer.timezone ?? 'UTC',
          experience: viewer.experience,
        },
        {
          skills: partner.skills,
          goals: partner.goals,
          timezone: partner.timezone ?? 'UTC',
          experience: partner.experience,
        },
      );

      const sessionDates = p.sessions.map((s) => s.createdAt);
      const daysTogether = Math.floor(
        (Date.now() - p.startedAt.getTime()) / (1000 * 60 * 60 * 24),
      );

      return {
        partnershipId: p.id,
        partner: {
          id: partner.id,
          name: partner.name,
          avatar: partner.avatar ?? partner.image,
          timezone: partner.timezone,
          experience: partner.experience,
          bio: partner.bio,
          contactInfo: partner.contactInfo,
          skills: partner.skills.map((s) => s.skill.name),
          lastActiveAt: partner.lastActiveAt?.toISOString() ?? null,
        },
        sessionCount: sessionDates.length,
        daysTogether,
        streakCurrent: computeStreak(sessionDates),
        matchScore,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  const emptySlots = Math.max(0, maxPartners - partnerships.length);

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-text-muted">
            Active Partnerships
          </p>
          <p className="text-3xl font-bold text-foreground">
            {partnerships.length}{' '}
            <span className="text-text-muted">/ {maxPartners}</span>
          </p>
        </div>
        <Link
          href="/matches"
          className="rounded-lg border border-border px-3 py-1.5 text-sm text-text-dim transition-colors hover:border-teal hover:text-teal"
        >
          ⟳ Find more
        </Link>
      </div>

      {/* Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {partners.map((p) => (
          <PartnerCard key={p.partnershipId} data={p} />
        ))}
        {Array.from({ length: emptySlots }).map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static empty slots
          <EmptyPartnerSlot key={i} />
        ))}
      </div>
    </div>
  );
}
