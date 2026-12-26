import { getPrismaClient } from "@/lib/prisma";
import {
  journalEntrySchema, jsonError, logServerError, readJson, requireUser, serializeJournalEntry,
} from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const parsed = await readJson(request, journalEntrySchema);
  if (parsed.response) return parsed.response;

  try {
    const prisma = getPrismaClient();
    const moodEntryId = parsed.data.mood_entry_id || null;
    if (moodEntryId) {
      const mood = await prisma.moodEntry.findFirst({
        where: { id: moodEntryId, userId: auth.user.id },
        select: { id: true },
      });
      if (!mood) return jsonError("Choose one of your own mood entries.", 400);
    }

    const journal = await prisma.journalEntry.create({
      data: {
        user: { connect: { id: auth.user.id } },
        moodEntryId,
        title: parsed.data.title,
        content: parsed.data.content,
        tags: [...new Set(parsed.data.tags || [])],
        isPinned: Boolean(parsed.data.is_pinned),
      },
    });

    return Response.json({ journal: serializeJournalEntry(journal) }, { status: 201 });
  } catch (error) {
    logServerError("Unable to create Moodly journal entry", error);
    return jsonError("Your journal entry wasn’t saved. Please try again.", 500);
  }
}
