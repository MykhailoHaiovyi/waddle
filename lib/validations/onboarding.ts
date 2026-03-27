import { z } from 'zod';

export const onboardingSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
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
  experience: z.enum(['JUNIOR', 'MID', 'SENIOR'], {
    message: 'Select your experience level',
  }),
  timezone: z.string().min(1, 'Select your timezone'),
  contactInfo: z.string().min(1, 'Contact information is required'),
});

export type OnboardingData = z.infer<typeof onboardingSchema>;
