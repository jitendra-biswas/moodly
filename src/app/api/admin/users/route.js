import { z } from "zod";
import { getPrismaClient } from "@/lib/prisma";
import { isConfiguredAdminEmail } from "@/auth";
import { registrationSchema } from "@/lib/auth-validation";
import { hashPassword } from "@/lib/password";
import { jsonError, logServerError, readJson, requireAdmin } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

const adminCreateUserSchema = registrationSchema.omit({ bootstrap_admin: true }).extend({
  role: z.enum(["user", "admin"]).default("admin"),
}).strict();

export async function POST(request) {
  if (!isSameOriginRequest(request)) return jsonError("This request isn’t allowed.", 403);
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const parsed = await readJson(request, adminCreateUserSchema);
  if (parsed.response) return parsed.response;

  try {
    const prisma = getPrismaClient();
    const passwordHash = await hashPassword(parsed.data.password);
    const role = isConfiguredAdminEmail(parsed.data.email) ? "admin" : parsed.data.role;

    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        passwordHash,
        role,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            fullName: parsed.data.full_name,
            email: parsed.data.email,
          },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    return Response.json({ user }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return jsonError("An account with that email address already exists.", 409);
    }
    logServerError("Unable to create Moodly user from admin", error);
    return jsonError("The account couldn’t be created.", 500);
  }
}
