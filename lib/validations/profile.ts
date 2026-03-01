import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  bio: z.string().max(500).optional(),
  experience: z.enum(['JUNIOR', 'MID', 'SENIOR']),
  skills: z.array(z.string()).min(1, 'Select at least one skill'),
  goals: z
    .array(
      z.enum([
        'LEARNING_TOGETHER',
        'ACCOUNTABILITY',
        'PAIR_PROGRAMMING',
        'CODE_REVIEWS',
      ]),
    )
    .min(1, 'Select at least one goal'),
  timezone: z.string().min(1, 'Timezone is required'),
  contactInfo: z.string().max(200).optional(),
  isLooking: z.boolean(),
});

export type ProfileData = z.infer<typeof profileSchema>;
