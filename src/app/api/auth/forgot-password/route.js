import { getPrismaClient } from "@/lib/prisma";
import { issueAuthToken } from "@/lib/auth-tokens";
import { forgotPasswordSchema } from "@/lib/auth-validation";
import { getAppOrigin, sendEmail } from "@/lib/email";
import { jsonError, logServerError, readJson } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return jsonError("This request isn’t allowed.", 403);
  }
  const parsed = await readJson(request, forgotPasswordSchema);
  if (parsed.response) return parsed.response;

  const genericMessage = "If an account exists for that email, we’ve sent a password reset link.";

  try {
    const user = await getPrismaClient().user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true },
    });

    if (!user) {
      return Response.json({ message: genericMessage });
    }

    const token = await issueAuthToken(user.id, "password_reset");
    const resetUrl = `${getAppOrigin(request)}/reset-password?token=${encodeURIComponent(token)}`;
    const delivery = await sendEmail({
      to: user.email,
      subject: "Reset your Moodly password",
      text: `We received a request to reset your Moodly password.\n\nOpen this link to choose a new password (valid for 1 hour):\n${resetUrl}\n\nIf you didn’t request this, you can safely ignore this email.`,
      html: `<p>We received a request to reset your Moodly password.</p><p><a href="${resetUrl}">Reset your password</a> (valid for 1 hour).</p><p>If you didn’t request this, you can safely ignore this email.</p>`,
    });

    return Response.json({
      message: genericMessage,
      ...(delivery.mode === "dev-log" && process.env.NODE_ENV !== "production" ? { dev_reset_url: resetUrl } : {}),
    });
  } catch (error) {
    logServerError("Unable to start password reset", error);
    return jsonError("We couldn’t send a reset link right now. Please try again.", 500);
  }
}
