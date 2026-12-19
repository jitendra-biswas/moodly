import { getPrismaClient } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { isSameOriginRequest } from "@/lib/request-security";
import { jsonError, logServerError, readJson } from "@/lib/moodly-api";
import { registrationSchema } from "@/lib/auth-validation";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return jsonError("This account request isn’t allowed.", 403);
  }
  if (
    process.env.NEXT_PUBLIC_AUTH_ENABLED !== "true"
    || !process.env.AUTH_SECRET
    || !process.env.DATABASE_URL
  ) {
    return jsonError("Account sign-in isn’t configured yet.", 503);
  }

  const parsed = await readJson(request, registrationSchema);
  if (parsed.response) return parsed.response;

  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await getPrismaClient().user.create({
      data: {
        email: parsed.data.email,
        passwordHash,
        profile: {
          create: {
            fullName: parsed.data.full_name,
            email: parsed.data.email,
          },
        },
      },
      select: { id: true },
    });

    return Response.json({ user_id: user.id }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return jsonError("An account with that email address already exists.", 409);
    }
    logServerError("Unable to create Moodly account", error);
    return jsonError("Your account couldn’t be created. Please try again.", 500);
  }
}
