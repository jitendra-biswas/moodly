import { getPrismaClient } from "@/lib/prisma";
import { isConfiguredAdminEmail } from "@/auth";
import { issueAuthToken } from "@/lib/auth-tokens";
import { getAppOrigin, sendEmail } from "@/lib/email";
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
    const prisma = getPrismaClient();
    let role = isConfiguredAdminEmail(parsed.data.email) ? "admin" : "user";

    if (parsed.data.bootstrap_admin) {
      const hasEnvAdmins = Boolean(process.env.ADMIN_EMAILS?.trim());
      const adminCount = await prisma.user.count({ where: { role: "admin" } });
      if (hasEnvAdmins || adminCount > 0) {
        return jsonError("An admin account already exists. Ask an existing admin to promote your account.", 403);
      }
      role = "admin";
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        passwordHash,
        role,
        profile: {
          create: {
            fullName: parsed.data.full_name,
            email: parsed.data.email,
          },
        },
      },
      select: { id: true, role: true },
    });

    const token = await issueAuthToken(user.id, "email_verification");
    const verifyUrl = `${getAppOrigin(request)}/verify-email?token=${encodeURIComponent(token)}`;
    await sendEmail({
      to: parsed.data.email,
      subject: "Welcome to Moodly — verify your email",
      text: `Welcome to Moodly! Confirm your email address by opening this link (valid for 24 hours):\n${verifyUrl}`,
      html: `<p>Welcome to Moodly!</p><p><a href="${verifyUrl}">Verify my email address</a> (valid for 24 hours).</p>`,
    }).catch((mailError) => logServerError("Unable to send signup verification email", mailError));

    return Response.json({ user_id: user.id, role: user.role }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return jsonError("An account with that email address already exists.", 409);
    }
    logServerError("Unable to create Moodly account", error);
    return jsonError("Your account couldn’t be created. Please try again.", 500);
  }
}
