'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';

import type { IncomingRequest } from '@/types';

export async function getIncomingRequests(): Promise<IncomingRequest[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const viewerId = session.user.id;

  const [viewer, requests] = await Promise.all([
    db.user.findUnique({
      where: { id: viewerId },
      select: { skills: true, goals: true, timezone: true, experience: true },
    }),
    db.partnerRequest.findMany({
      where: { receiverId: viewerId, status: 'PENDING' },
      include: {
        sender: {
          include: {
            skills: { include: { skill: true } },
            goals: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!viewer) return [];

  const result: IncomingRequest[] = requests.map((r) => ({
    id: r.id,
    matchScore: computeMatchScore(
      {
        skills: viewer.skills,
        goals: viewer.goals,
        timezone: viewer.timezone ?? 'UTC',
        experience: viewer.experience,
      },
      {
        skills: r.sender.skills,
        goals: r.sender.goals,
        timezone: r.sender.timezone ?? 'UTC',
        experience: r.sender.experience,
      },
    ),
    sender: {
      id: r.sender.id,
      name: r.sender.name,
      avatar: r.sender.avatar,
      city: r.sender.city,
      timezone: r.sender.timezone,
      experience: r.sender.experience,
      skills: r.sender.skills.map((s) => ({ skill: { name: s.skill.name } })),
    },
  }));

  return JSON.parse(JSON.stringify(result)) as IncomingRequest[];
}

export async function getIncomingRequestCount(): Promise<number> {
  const session = await auth();
  if (!session?.user?.id) return 0;

  return db.partnerRequest.count({
    where: { receiverId: session.user.id, status: 'PENDING' },
  });
}
