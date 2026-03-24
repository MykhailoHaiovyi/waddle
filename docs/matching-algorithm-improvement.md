# Matching Algorithm Improvement — Skill Overlap

## Problem

The current skill overlap formula in `lib/matching.ts` divides shared skills by the **viewer's** skill count:

```ts
score += Math.min(sharedSkills.length / viewer.skills.length, 1) * 50;
```

This penalizes users with large tech stacks. A viewer with 20 skills sharing 2 with a candidate scores only `(2/20) * 50 = 5 points`, even when the candidate shares all of their own skills. In practice, this causes strong matches (same level, same timezone, overlapping core stack) to appear as low as 50%.

**Example:**
| Factor | Points |
|---|---|
| Skill overlap: 2 shared / 20 viewer skills | 5 |
| Timezone: same (Europe/Kyiv) | 15 |
| Experience: both Senior | 10 |
| Goals: partial overlap | ~20 |
| **Total** | **~50%** |

## Proposed Fix

Use the **smaller set** as the denominator — if a candidate shares all skills from their own (smaller) stack, that should be considered a strong overlap regardless of how many extra skills the viewer has.

```ts
// Before
score += Math.min(sharedSkills.length / viewer.skills.length, 1) * 50;

// After
const minLen = Math.min(viewer.skills.length, candidate.skills.length);
score += Math.min(sharedSkills.length / minLen, 1) * 50;
```

With the fix, the example above becomes `(2/5) * 50 = 20 points` — a more accurate reflection of the overlap.

### Alternative considered: Jaccard index

```ts
const union = new Set([
  ...viewer.skills.map((s) => s.skillId),
  ...candidate.skills.map((s) => s.skillId),
]);
score += (sharedSkills.length / union.size) * 50;
```

Jaccard is symmetric and mathematically sound but tends to produce lower scores when one user has a much larger stack than the other (union grows fast). The min-denominator approach is more lenient and better matches user expectations for this use case.

## Score breakdown after fix

| Factor | Max points | Notes |
|---|---|---|
| Skill overlap | 50 | `shared / min(viewer skills, candidate skills)` |
| Goal overlap | 25 | unchanged |
| Timezone proximity | 15 | unchanged |
| Experience parity | 10 | unchanged |
| **Total** | **100** | |

## Files to change

- `lib/matching.ts` — update the skill overlap calculation (line 39)

## Test updates required

The existing tests in `lib/__tests__/matching.test.ts` use the old viewer-denominator formula, so several expected values will change.

**Tests that need new expected values:**

| Test | Old logic | New logic |
|---|---|---|
| `gives 50 points for full skill overlap` | viewer 2 skills, all match → 50. Candidate has 3 skills, min is 2 → **still 50** (unchanged) | no change needed |
| `gives 25 points for half skill overlap` | `1/2 * 50 = 25`. Candidate also has 2 skills, min is 2 → **still 25** | no change needed |
| `computes correct composite score` | skills `2/4 → 25`. Candidate has 2 skills, min is 2 → `2/2 * 50 = 50`. New total ≈ **80** | update expected range to `75–85` |

**New test cases to add** (covering the bug that was reported):

```ts
it('does not penalise viewer with a large skill set', () => {
  // viewer has 20 skills, candidate has 5, all 5 overlap
  const viewerSkills = Array.from({ length: 20 }, (_, i) => skill(`s${i}`));
  const candidateSkills = viewerSkills.slice(0, 5);
  const viewer = makeUser({ skills: viewerSkills });
  const candidate = makeUser({ skills: candidateSkills });
  // min=5, 5/5 → 50 skill pts + tz 15 + exp 10 = 75
  expect(computeMatchScore(viewer, candidate)).toBe(75);
});

it('partial overlap uses smaller set as denominator', () => {
  // viewer 20 skills, candidate 5, only 2 overlap
  const viewerSkills = Array.from({ length: 20 }, (_, i) => skill(`s${i}`));
  const candidateSkills = [skill('sx'), skill('sy'), skill('sz'), skill('sw'), skill('sv')];
  const sharedSkills = [candidateSkills[0], candidateSkills[1]]; // 2 of candidate's 5
  const viewer = makeUser({ skills: [...viewerSkills, ...sharedSkills] });
  const candidate = makeUser({ skills: candidateSkills });
  // min=5, 2/5 → 20 skill pts + tz 15 + exp 10 = 45
  expect(computeMatchScore(viewer, candidate)).toBe(45);
});
```
