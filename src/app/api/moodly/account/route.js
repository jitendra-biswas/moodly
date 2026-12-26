import { getPrismaClient } from "@/lib/prisma";
import { jsonError, logServerError, requireUser } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function DELETE(request) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    await getPrismaClient().user.delete({
      where: { id: auth.user.id },
    });
    return Response.json({ deleted: true });
  } catch (error) {
    logServerError("Unable to delete Moodly account", error);
    return jsonError("Your account couldn’t be deleted. Please try again.", 500);
  }
}
