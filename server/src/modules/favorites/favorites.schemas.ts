import { z } from 'zod';

export const addFavoriteSchema = z.object({
  placeId: z.string().min(1, 'placeId обязателен'),
  placeType: z.string().min(1).default('system'),
});

export type AddFavoriteInput = z.infer<typeof addFavoriteSchema>;
