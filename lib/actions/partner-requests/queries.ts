'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

import type { IncomingRequest } from '@/types';

export async function getIncomingRequests(): Promise<IncomingRequest[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const viewerId = session.user.id;

  const [requests, scoreRows] = await Promise.all([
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
    db.matchScore.findMany({
      where: { OR: [{ user1Id: viewerId }, { user2Id: viewerId }] },
      select: { user1Id: true, user2Id: true, score: true },
    }),
  ]);

  const scoreMap = new Map(
    scoreRows.map((s) => [`${s.user1Id}:${s.user2Id}`, s.score]),
  );

  const result: IncomingRequest[] = requests.map((r) => {
    const [u1, u2] = [viewerId, r.senderId].sort();
    return {
      id: r.id,
      matchScore: scoreMap.get(`${u1}:${u2}`) ?? 0,
      sender: {
        id: r.sender.id,
        name: r.sender.name,
        avatar: r.sender.avatar,
        city: r.sender.city,
        timezone: r.sender.timezone,
        experience: r.sender.experience,
        skills: r.sender.skills.map((s) => ({ skill: { name: s.skill.name } })),
      },
    };
  });

  return JSON.parse(JSON.stringify(result)) as IncomingRequest[];
}

export async function getIncomingRequestCount(): Promise<number> {
  const session = await auth();
  if (!session?.user?.id) return 0;

  return db.partnerRequest.count({
    where: { receiverId: session.user.id, status: 'PENDING' },
  });
}
