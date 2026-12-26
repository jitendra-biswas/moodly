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
    const prisma = getPrismaClient();
    const { id, entry_date, ...values } = parsed.data;
    const entryDate = new Date(`${entry_date}T00:00:00.000Z`);

    let mood;
    if (id) {
      const updated = await prisma.moodEntry.updateMany({
        where: { id, userId: auth.user.id },
        data: { ...values, entryDate },
      });
      if (!updated.count) return jsonError("That mood check-in could not be found.", 404);
      mood = await prisma.moodEntry.findFirst({ where: { id, userId: auth.user.id } });
    } else {
      mood = await prisma.moodEntry.create({
        data: {
          ...values,
          user: { connect: { id: auth.user.id } },
          entryDate,
        },
      });
    }

    return Response.json({ mood: serializeMoodEntry(mood) }, { status: id ? 200 : 201 });
  } catch (error) {
    logServerError("Unable to save Moodly mood", error);
    return jsonError("Your mood wasn’t saved. Please try again.", 500);
  }
}
