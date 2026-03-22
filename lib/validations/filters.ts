import { z } from 'zod';

export const matchFiltersSchema = z.object({
  experience: z.enum(['ALL', 'JUNIOR', 'MID', 'SENIOR']).default('ALL'),
  timezone: z.string().default('ALL'),
  goal: z
    .enum([
      'ALL',
      'LEARNING_TOGETHER',
      'ACCOUNTABILITY',
      'PAIR_PROGRAMMING',
      'CODE_REVIEWS',
    ])
    .default('ALL'),
});

export type MatchFilters = z.infer<typeof matchFiltersSchema>;

export const DEFAULT_FILTERS: MatchFilters = matchFiltersSchema.parse({});
