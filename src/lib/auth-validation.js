import { z } from "zod";

export const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());
export const passwordSchema = z.string().min(8).max(128);
export const tokenSchema = z.string().trim().min(20).max(200);

export const credentialsSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();

export const registrationSchema = credentialsSchema.extend({
  full_name: z.string().trim().min(1).max(70),
  bootstrap_admin: z.boolean().optional(),
}).strict();

export const forgotPasswordSchema = z.object({
  email: emailSchema,
}).strict();

export const resetPasswordSchema = z.object({
  token: tokenSchema,
  password: passwordSchema,
}).strict();

export const verifyEmailSchema = z.object({
  token: tokenSchema,
}).strict();
