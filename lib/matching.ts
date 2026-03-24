import type { ExperienceLevel, UserGoal, UserSkill } from '@prisma/client';
import { DateTime } from 'luxon';

type UserForMatching = {
  skills: UserSkill[];
  goals: UserGoal[];
  timezone: string;
  experience: ExperienceLevel;
};

function expToNum(level: ExperienceLevel): number {
  const map: Record<ExperienceLevel, number> = { JUNIOR: 0, MID: 1, SENIOR: 2 };
  return map[level];
}

function timezoneCompatibility(userA: string, userB: string): number {
  const now = DateTime.utc();

  const offsetA = now.setZone(userA).offset;
  const offsetB = now.setZone(userB).offset;

  const diffHours = Math.abs(offsetA - offsetB) / 60;

  const score = Math.max(0, Math.round(25 - (diffHours / 12) * 25));
  return score;
}

export function computeMatchScore(
  viewer: UserForMatching,
  candidate: UserForMatching,
): number {
  let score = 0;

  // Skill overlap — up to 35 points
  const minSkillLen = Math.min(viewer.skills.length, candidate.skills.length);
  if (minSkillLen > 0) {
    const sharedSkills = viewer.skills.filter((s) =>
      candidate.skills.some((cs) => cs.skillId === s.skillId),
    );
    score += Math.min(sharedSkills.length / minSkillLen, 1) * 35;
  }

  // Goal overlap — up to 25 points
  if (viewer.goals.length > 0) {
    const sharedGoals = viewer.goals.filter((g) =>
      candidate.goals.some((cg) => cg.goal === g.goal),
    );
    score += Math.min(sharedGoals.length / viewer.goals.length, 1) * 25;
  }

  // Timezone proximity — up to 25 points
  score += timezoneCompatibility(viewer.timezone, candidate.timezone);

  // Experience parity — up to 15 points
  if (viewer.experience === candidate.experience) {
    score += 15;
  } else if (
    Math.abs(expToNum(viewer.experience) - expToNum(candidate.experience)) === 1
  ) {
    score += 7;
  }

  return Math.round(score);
}
