import { getPrismaClient } from "@/lib/prisma";
import { issueAuthToken } from "@/lib/auth-tokens";
import { getAppOrigin, sendEmail } from "@/lib/email";
import { jsonError, logServerError, requireUser } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return jsonError("This request isn’t allowed.", 403);
  }
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    const user = await getPrismaClient().user.findUnique({
      where: { id: auth.user.id },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
    if (!user) return jsonError("Account not found.", 404);
    if (user.emailVerifiedAt) {
      return Response.json({ message: "Your email is already verified.", email_verified: true });
    }

    const token = await issueAuthToken(user.id, "email_verification");
    const verifyUrl = `${getAppOrigin(request)}/verify-email?token=${encodeURIComponent(token)}`;
    const delivery = await sendEmail({
      to: user.email,
      subject: "Verify your Moodly email address",
      text: `Confirm your email address for Moodly by opening this link (valid for 24 hours):\n${verifyUrl}`,
      html: `<p>Confirm your email address for Moodly:</p><p><a href="${verifyUrl}">Verify my email</a> (valid for 24 hours).</p>`,
    });

    return Response.json({
      message: "Verification link sent. Check your inbox.",
      ...(delivery.mode === "dev-log" && process.env.NODE_ENV !== "production" ? { dev_verify_url: verifyUrl } : {}),
    });
  } catch (error) {
    logServerError("Unable to send verification email", error);
    return jsonError("We couldn’t send a verification link right now.", 500);
  }
}
