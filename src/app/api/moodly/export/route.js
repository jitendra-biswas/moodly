import { getPrismaClient } from "@/lib/prisma";
import {
  jsonError, logServerError, requireUser, serializeJournalEntry, serializeMoodEntry, serializeProfile,
} from "@/lib/moodly-api";

function csvCell(value) {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  return `"${text.replace(/"/g, "\"\"")}"`;
}

export async function GET(request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "json";

  try {
    const prisma = getPrismaClient();
    const [user, profile, moods, journals] = await Promise.all([
      prisma.user.findUnique({ where: { id: auth.user.id }, select: { emailVerifiedAt: true } }),
      prisma.profile.findUnique({ where: { id: auth.user.id } }),
      prisma.moodEntry.findMany({ where: { userId: auth.user.id }, orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }] }),
      prisma.journalEntry.findMany({ where: { userId: auth.user.id }, orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }] }),
    ]);

    const serializedMoods = moods.map(serializeMoodEntry);
    const serializedJournals = journals.map(serializeJournalEntry);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      const header = ["type", "date", "label", "mood", "intensity", "emotions_or_tags", "pinned", "title", "content_or_reflection"];
      const rows = [header.map(csvCell).join(",")];
      for (const m of serializedMoods) {
        rows.push(["mood", m.entry_date, m.label, m.mood, m.intensity, m.emotions.join("; "), "", "", m.reflection].map(csvCell).join(","));
      }
      for (const j of serializedJournals) {
        rows.push(["journal", j.created_at.slice(0, 10), "", "", "", j.tags.join("; "), j.is_pinned ? "yes" : "no", j.title, j.content].map(csvCell).join(","));
      }
      return new Response(rows.join("\r\n"), {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="moodly-export-${dateStamp}.csv"`,
          "cache-control": "no-store",
        },
      });
    }

    const payload = {
      exported_at: new Date().toISOString(),
      profile: profile ? serializeProfile(profile, user) : null,
      moods: serializedMoods,
      journals: serializedJournals,
    };

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="moodly-export-${dateStamp}.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    logServerError("Unable to export Moodly data", error);
    return jsonError("Your export couldn’t be created right now. Please try again.", 500);
  }
}
