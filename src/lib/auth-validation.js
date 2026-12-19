import { z } from "zod";

const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());
const passwordSchema = z.string().min(8).max(128);

export const credentialsSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();

export const registrationSchema = credentialsSchema.extend({
  full_name: z.string().trim().min(1).max(70),
}).strict();
