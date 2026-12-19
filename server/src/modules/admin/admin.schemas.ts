import { z } from 'zod';

export const ROLE_VALUES = ['user', 'moderator', 'admin'] as const;

export const updateUserSchema = z.object({
  name: z.string().min(1, 'Имя обязательно'),
  email: z.string().email('Некорректный email'),
  role: z.enum(ROLE_VALUES, { errorMap: () => ({ message: 'Недопустимая роль' }) }),
});

export const roleSchema = z.object({
  role: z.enum(ROLE_VALUES, { errorMap: () => ({ message: 'Недопустимая роль' }) }),
});

export const listUsersSchema = z.object({
  search: z.string().optional().default(''),
  role: z.enum(ROLE_VALUES).optional(),
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(25),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type RoleInput = z.infer<typeof roleSchema>;
export type ListUsersInput = z.infer<typeof listUsersSchema>;
