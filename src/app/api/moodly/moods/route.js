import { getPrismaClient } from "@/lib/prisma";
import {
  jsonError, logServerError, moodEntrySchema, readJson, requireUser, serializeMoodEntry,
} from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const parsed = await readJson(request, moodEntrySchema);
  if (parsed.response) return parsed.response;

  try {
    const { entry_date, ...values } = parsed.data;
    const mood = await getPrismaClient().moodEntry.upsert({
      where: {
        userId_entryDate: {
          userId: auth.user.id,
          entryDate: new Date(`${entry_date}T00:00:00.000Z`),
        },
      },
      create: {
        ...values,
        user: { connect: { id: auth.user.id } },
        entryDate: new Date(`${entry_date}T00:00:00.000Z`),
      },
      update: values,
    });

    return Response.json({ mood: serializeMoodEntry(mood) });
  } catch (error) {
    logServerError("Unable to save Moodly mood", error);
    return jsonError("Your mood wasn’t saved. Please try again.", 500);
  }
}
