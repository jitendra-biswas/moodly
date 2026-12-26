import { getPrismaClient } from "@/lib/prisma";
import {
  journalEntrySchema, jsonError, logServerError, readJson, requireUser, serializeJournalEntry, uuidSchema,
} from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function PATCH(request, { params }) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { journalId } = await params;
  if (!uuidSchema.safeParse(journalId).success) return jsonError("That journal entry ID is invalid.", 400);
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

    const updated = await prisma.journalEntry.updateMany({
      where: { id: journalId, userId: auth.user.id },
      data: {
        moodEntryId,
        title: parsed.data.title,
        content: parsed.data.content,
        tags: [...new Set(parsed.data.tags || [])],
        isPinned: Boolean(parsed.data.is_pinned),
      },
    });
    if (!updated.count) return jsonError("That journal entry could not be found.", 404);

    const journal = await prisma.journalEntry.findFirst({
      where: { id: journalId, userId: auth.user.id },
    });
    if (!journal) return jsonError("That journal entry could not be found.", 404);
    return Response.json({ journal: serializeJournalEntry(journal) });
  } catch (error) {
    logServerError("Unable to update Moodly journal entry", error);
    return jsonError("Your journal entry wasn’t updated. Please try again.", 500);
  }
}

export async function DELETE(request, { params }) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { journalId } = await params;
  if (!uuidSchema.safeParse(journalId).success) return jsonError("That journal entry ID is invalid.", 400);
  try {
    const result = await getPrismaClient().journalEntry.deleteMany({
      where: { id: journalId, userId: auth.user.id },
    });
    if (!result.count) return jsonError("That journal entry could not be found.", 404);
    return Response.json({ deleted: true });
  } catch (error) {
    logServerError("Unable to delete Moodly journal entry", error);
    return jsonError("This entry wasn’t deleted. Please try again.", 500);
  }
}
