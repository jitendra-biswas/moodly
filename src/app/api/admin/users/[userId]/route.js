import { z } from "zod";
import { getPrismaClient } from "@/lib/prisma";
import { isConfiguredAdminEmail } from "@/auth";
import { jsonError, logServerError, readJson, requireAdmin, uuidSchema } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

const userUpdateSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  email_verified: z.boolean().optional(),
}).strict().refine((data) => data.role !== undefined || data.email_verified !== undefined, {
  message: "Provide a role or email_verified update.",
});

export async function PATCH(request, context) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const { userId } = await context.params;
  if (!uuidSchema.safeParse(userId).success) {
    return jsonError("Invalid user ID.", 400);
  }

  const parsed = await readJson(request, userUpdateSchema);
  if (parsed.response) return parsed.response;

  if (userId === auth.user.id && parsed.data.role !== undefined && parsed.data.role !== "admin") {
    return jsonError("You cannot remove your own admin access.", 400);
  }

  try {
    const prisma = getPrismaClient();
    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });

    if (!target) {
      return jsonError("That user could not be found.", 404);
    }

    if (isConfiguredAdminEmail(target.email) && parsed.data.role !== undefined && parsed.data.role !== "admin") {
      return jsonError("This account is configured as an admin via ADMIN_EMAILS.", 400);
    }

    const updateData = {};
    if (parsed.data.role !== undefined) {
      updateData.role = parsed.data.role;
    }
    if (parsed.data.email_verified !== undefined) {
      updateData.emailVerifiedAt = parsed.data.email_verified ? new Date() : null;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: { id: true, role: true, emailVerifiedAt: true },
    });

    return Response.json({ user: updated });
  } catch (error) {
    logServerError("Unable to update Moodly user role", error);
    return jsonError("User role could not be updated.", 500);
  }
}

export async function DELETE(request, context) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const { userId } = await context.params;
  if (!uuidSchema.safeParse(userId).success) {
    return jsonError("Invalid user ID.", 400);
  }

  if (userId === auth.user.id) {
    return jsonError("Use Settings to delete your own account.", 400);
  }

  try {
    const prisma = getPrismaClient();
    const deleted = await prisma.user.deleteMany({
      where: { id: userId },
    });

    if (!deleted.count) {
      return jsonError("That user could not be found.", 404);
    }

    return Response.json({ ok: true });
  } catch (error) {
    logServerError("Unable to delete Moodly user", error);
    return jsonError("That user could not be deleted.", 500);
  }
}
