import { getPrismaClient } from "@/lib/prisma";
import {
  jsonError, logServerError, profileSchema, readJson, requireUser, serializeProfile,
} from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function PUT(request) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const parsed = await readJson(request, profileSchema);
  if (parsed.response) return parsed.response;

  try {
    const prisma = getPrismaClient();
    const reminderFields = {};
    if (parsed.data.reminder_enabled !== undefined) {
      reminderFields.reminderEnabled = parsed.data.reminder_enabled;
    }
    if (parsed.data.reminder_time !== undefined) {
      reminderFields.reminderTime = parsed.data.reminder_time;
    }
    if (parsed.data.reminder_channel !== undefined) {
      reminderFields.reminderChannel = parsed.data.reminder_channel;
    }

    const [profile, user] = await Promise.all([
      prisma.profile.upsert({
        where: { id: auth.user.id },
        create: {
          user: { connect: { id: auth.user.id } },
          fullName: parsed.data.full_name,
          email: auth.user.email || "",
          avatarUrl: parsed.data.avatar_url,
          ...reminderFields,
        },
        update: {
          fullName: parsed.data.full_name,
          email: auth.user.email || "",
          avatarUrl: parsed.data.avatar_url,
          ...reminderFields,
        },
      }),
      prisma.user.findUnique({
        where: { id: auth.user.id },
        select: { emailVerifiedAt: true },
      }),
    ]);

    return Response.json({ profile: serializeProfile(profile, user) });
  } catch (error) {
    logServerError("Unable to update Moodly profile", error);
    return jsonError("Your profile wasn’t updated. Please try again.", 500);
  }
}
