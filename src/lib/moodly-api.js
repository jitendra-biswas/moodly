import "server-only";

import { auth } from "@/auth";
import { z } from "zod";
import { EMOTIONS, MOODS } from "@/lib/moodly";

const moodIds = MOODS.map(({ id }) => id);
export const uuidSchema = z.string().uuid();
const entryDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
});

export const moodEntrySchema = z.object({
  mood: z.enum(moodIds),
  intensity: z.number().int().min(1).max(5),
  emotions: z.array(z.enum(EMOTIONS)).max(EMOTIONS.length),
  reflection: z.string().max(5000),
  entry_date: entryDateSchema,
}).strict();

export const journalEntrySchema = z.object({
  mood_entry_id: z.string().uuid().nullable(),
  title: z.string().trim().min(1).max(90),
  content: z.string().trim().min(1).max(5000),
}).strict();

export const profileSchema = z.object({
  full_name: z.string().trim().min(1).max(70),
  avatar_url: z.string().url().max(2048).refine((value) => ["http:", "https:"].includes(new URL(value).protocol)).nullable(),
}).strict();

export function jsonError(message, status) {
  return Response.json({ error: message }, { status });
}

export function logServerError(operation, error) {
  const details = {
    name: error instanceof Error ? error.name : "UnknownError",
    code: typeof error?.code === "string" ? error.code : undefined,
  };
  console.error(operation, details);
}

export async function requireUser() {
  if (process.env.NEXT_PUBLIC_AUTH_ENABLED !== "true") {
    return { response: jsonError("Account sign-in is not enabled.", 503) };
  }
  if (!process.env.AUTH_SECRET) {
    return { response: jsonError("Auth.js is not configured.", 503) };
  }
  if (!process.env.DATABASE_URL) {
    return { response: jsonError("The database connection is not configured.", 503) };
  }

  let session;
  try {
    session = await auth();
  } catch (error) {
    logServerError("Unable to validate Moodly session", error);
    return { response: jsonError("Your sign-in couldn’t be verified. Please try again.", 503) };
  }

  if (!session?.user?.id) {
    return { response: jsonError("Your session has expired. Please sign in again.", 401) };
  }

  return {
    user: {
      id: session.user.id,
      email: session.user.email || "",
      name: session.user.name || "",
      image: session.user.image || null,
    },
  };
}

export async function readJson(request, schema) {
  let body;
  try {
    body = await request.json();
  } catch {
    return { response: jsonError("The request body must be valid JSON.", 400) };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { response: jsonError(parsed.error.issues[0]?.message || "Check the submitted fields.", 400) };
  }

  return { data: parsed.data };
}

export function serializeProfile(profile) {
  return {
    id: profile.id,
    full_name: profile.fullName,
    email: profile.email,
    avatar_url: profile.avatarUrl,
    created_at: profile.createdAt.toISOString(),
  };
}

export function serializeMoodEntry(entry) {
  return {
    id: entry.id,
    user_id: entry.userId,
    mood: entry.mood,
    intensity: entry.intensity,
    emotions: entry.emotions,
    reflection: entry.reflection,
    entry_date: entry.entryDate.toISOString().slice(0, 10),
    created_at: entry.createdAt.toISOString(),
    updated_at: entry.updatedAt.toISOString(),
  };
}

export function serializeJournalEntry(entry) {
  return {
    id: entry.id,
    user_id: entry.userId,
    mood_entry_id: entry.moodEntryId,
    title: entry.title,
    content: entry.content,
    created_at: entry.createdAt.toISOString(),
    updated_at: entry.updatedAt.toISOString(),
  };
}
