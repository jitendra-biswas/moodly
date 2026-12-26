import { getPrismaClient } from "@/lib/prisma";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { verifyEmailSchema } from "@/lib/auth-validation";
import { jsonError, logServerError, readJson } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return jsonError("This request isn’t allowed.", 403);
  }
  const parsed = await readJson(request, verifyEmailSchema);
  if (parsed.response) return parsed.response;

  try {
    const user = await consumeAuthToken(parsed.data.token, "email_verification");
    if (!user) {
      return jsonError("This verification link is invalid or has expired.", 400);
    }

    await getPrismaClient().user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: user.emailVerifiedAt || new Date() },
    });

    return Response.json({ message: "Your email address is verified. Thank you!" });
  } catch (error) {
    logServerError("Unable to verify email", error);
    return jsonError("Your email couldn’t be verified. Please try again.", 500);
  }
}
