import type { ExperienceLevel, UserGoal, UserSkill } from "@/generated/prisma";

type UserForMatching = {
  skills: UserSkill[];
  goals: UserGoal[];
  timezone: string | null;
  experience: ExperienceLevel;
};

function parseUTCOffset(timezone: string | null): number {
  if (!timezone) return 0;
  const match = timezone.match(/UTC([+-])(\d+)/);
  if (!match) return 0;
  const sign = match[1] === "+" ? 1 : -1;
  return sign * parseInt(match[2], 10);
}

function expToNum(level: ExperienceLevel): number {
  const map: Record<ExperienceLevel, number> = { JUNIOR: 0, MID: 1, SENIOR: 2 };
  return map[level];
}

export function computeMatchScore(
  viewer: UserForMatching,
  candidate: UserForMatching,
): number {
  let score = 0;

  // Skill overlap — up to 50 points
  if (viewer.skills.length > 0) {
    const sharedSkills = viewer.skills.filter((s) =>
      candidate.skills.some((cs) => cs.skillId === s.skillId),
    );
    score += Math.min(sharedSkills.length / viewer.skills.length, 1) * 50;
  }

  // Goal overlap — up to 25 points
  if (viewer.goals.length > 0) {
    const sharedGoals = viewer.goals.filter((g) =>
      candidate.goals.some((cg) => cg.goal === g.goal),
    );
    score += Math.min(sharedGoals.length / viewer.goals.length, 1) * 25;
  }

  // Timezone proximity — up to 15 points
  const tzDiff = Math.abs(
    parseUTCOffset(viewer.timezone) - parseUTCOffset(candidate.timezone),
  );
  score += tzDiff <= 1 ? 15 : tzDiff <= 3 ? 8 : 0;

  // Experience parity — up to 10 points
  if (viewer.experience === candidate.experience) {
    score += 10;
  } else if (
    Math.abs(expToNum(viewer.experience) - expToNum(candidate.experience)) === 1
  ) {
    score += 5;
  }

  return Math.round(score);
}
