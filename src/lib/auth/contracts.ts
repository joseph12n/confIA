import { z } from "zod";

export const LoginRequestSchema = z.object({
  document: z.string().trim().regex(/^\d{6,10}$/, {
    message: "El documento debe tener entre 6 y 10 dígitos.",
  }),
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

export const SessionUserSchema = z.object({
  id: z.string(),
  displayAlias: z.string(),
  entityId: z.string().nullable(),
  entityName: z.string().nullable(),
  role: z.enum(["server", "entity_lead", "admin"]),
  mustChangePassword: z.boolean(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const UserProgressSchema = z.object({
  sessions: z.number().int().nonnegative(),
  averageScore: z.number().min(0).max(10),
  streakDays: z.number().int().nonnegative(),
  points: z.number().int().nonnegative(),
});
export type UserProgress = z.infer<typeof UserProgressSchema>;
