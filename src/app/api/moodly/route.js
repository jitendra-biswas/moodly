import { getPrismaClient } from "@/lib/prisma";
import {
  jsonError, logServerError, requireUser, serializeJournalEntry, serializeMoodEntry, serializeProfile,
} from "@/lib/moodly-api";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    const prisma = getPrismaClient();
    const [user, existingProfile, moods, journals] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.user.id },
        select: { email: true, role: true, emailVerifiedAt: true },
      }),
      prisma.profile.findUnique({ where: { id: auth.user.id } }),
      prisma.moodEntry.findMany({
        where: { userId: auth.user.id },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.journalEntry.findMany({
        where: { userId: auth.user.id },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const profile = existingProfile || await prisma.profile.create({
      data: {
        user: { connect: { id: auth.user.id } },
        fullName: auth.user.name,
        email: auth.user.email || "",
      },
    });

    return Response.json({
      profile: serializeProfile(profile, user),
      moods: moods.map(serializeMoodEntry),
      journals: journals.map(serializeJournalEntry),
    });
  } catch (error) {
    logServerError("Unable to load Moodly data", error);
    return jsonError("Your saved space couldn’t be loaded. Please try again.", 500);
  }
}
