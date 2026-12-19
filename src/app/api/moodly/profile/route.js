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
    const profile = await getPrismaClient().profile.upsert({
      where: { id: auth.user.id },
      create: {
        user: { connect: { id: auth.user.id } },
        fullName: parsed.data.full_name,
        email: auth.user.email || "",
        avatarUrl: parsed.data.avatar_url,
      },
      update: {
        fullName: parsed.data.full_name,
        email: auth.user.email || "",
        avatarUrl: parsed.data.avatar_url,
      },
    });

    return Response.json({ profile: serializeProfile(profile) });
  } catch (error) {
    logServerError("Unable to update Moodly profile", error);
    return jsonError("Your profile wasn’t updated. Please try again.", 500);
  }
}
