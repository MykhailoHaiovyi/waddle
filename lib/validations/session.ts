import { z } from 'zod';

export const sessionSchema = z.object({
  partnershipId: z.string().min(1, 'Partner is required'),
  type: z.enum(['CHECKIN', 'CODE_REVIEW', 'LEARNING', 'PAIR_PROGRAMMING']),
  durationMins: z.union([
    z.literal(15),
    z.literal(30),
    z.literal(45),
    z.literal(60),
    z.literal(90),
  ]),
  description: z.string().max(500).optional(),
  rating: z.number().int().min(1).max(5).optional(),
});

export type SessionData = z.infer<typeof sessionSchema>;
