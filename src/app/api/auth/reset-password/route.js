import { getPrismaClient } from "@/lib/prisma";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { resetPasswordSchema } from "@/lib/auth-validation";
import { hashPassword } from "@/lib/password";
import { jsonError, logServerError, readJson } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return jsonError("This request isn’t allowed.", 403);
  }
  const parsed = await readJson(request, resetPasswordSchema);
  if (parsed.response) return parsed.response;

  try {
    const user = await consumeAuthToken(parsed.data.token, "password_reset");
    if (!user) {
      return jsonError("This reset link is invalid or has expired. Please request a new one.", 400);
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await getPrismaClient().user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return Response.json({ message: "Your password has been updated. You can sign in now." });
  } catch (error) {
    logServerError("Unable to reset password", error);
    return jsonError("Your password couldn’t be reset. Please try again.", 500);
  }
}
