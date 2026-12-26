import { getPrismaClient } from "@/lib/prisma";
import { isConfiguredAdminEmail, SESSION_MAX_AGE_SECONDS } from "@/auth";
import { jsonError, logServerError, requireAdmin } from "@/lib/moodly-api";
import { MOODS } from "@/lib/moodly";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) {
    if (auth.response.status === 401 && process.env.DATABASE_URL) {
      try {
        const adminCount = await getPrismaClient().user.count({ where: { role: "admin" } });
        const needsBootstrap = adminCount === 0 && !process.env.ADMIN_EMAILS?.trim();
        return Response.json(
          { error: "Please sign in with an admin account.", needs_bootstrap: needsBootstrap },
          { status: 401 },
        );
      } catch {
        return auth.response;
      }
    }
    return auth.response;
  }

  try {
    const prisma = getPrismaClient();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      verifiedUsers,
      totalMoods,
      totalJournals,
      recentMoodGroups,
      moodGroups,
      users,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { emailVerifiedAt: { not: null } } }),
      prisma.moodEntry.count(),
      prisma.journalEntry.count(),
      prisma.moodEntry.groupBy({
        by: ["userId"],
        where: { createdAt: { gte: sevenDaysAgo } },
      }),
      prisma.moodEntry.groupBy({
        by: ["mood"],
        _count: { mood: true },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          role: true,
          emailVerifiedAt: true,
          createdAt: true,
          profile: {
            select: {
              fullName: true,
              avatarUrl: true,
            },
          },
          _count: {
            select: {
              moodEntries: true,
              journalEntries: true,
            },
          },
        },
      }),
    ]);

    const moodCounts = Object.fromEntries(
      moodGroups.map((group) => [group.mood, group._count.mood]),
    );

    const serializedUsers = users.map((u) => ({
      id: u.id,
      email: u.email,
      full_name: u.profile?.fullName || "",
      avatar_url: u.profile?.avatarUrl || null,
      role: isConfiguredAdminEmail(u.email) ? "admin" : (u.role || "user"),
      is_env_admin: isConfiguredAdminEmail(u.email),
      email_verified: Boolean(u.emailVerifiedAt),
      mood_count: u._count.moodEntries,
      journal_count: u._count.journalEntries,
      created_at: u.createdAt.toISOString(),
    }));

    return Response.json({
      stats: {
        total_users: totalUsers,
        verified_users: verifiedUsers,
        admin_users: serializedUsers.filter((u) => u.role === "admin").length,
        total_moods: totalMoods,
        total_journals: totalJournals,
        active_users_7d: recentMoodGroups.length,
      },
      mood_breakdown: MOODS.map((mood) => ({
        id: mood.id,
        label: mood.label,
        emoji: mood.emoji,
        color: mood.color,
        text: mood.text,
        count: moodCounts[mood.id] || 0,
      })),
      users: serializedUsers,
      session: {
        strategy: "jwt",
        max_age_days: Math.round(SESSION_MAX_AGE_SECONDS / (60 * 60 * 24)),
        expires_at: auth.user.sessionEndsAt
          ? new Date(auth.user.sessionEndsAt).toISOString()
          : null,
      },
    });
  } catch (error) {
    logServerError("Unable to load Moodly admin data", error);
    return jsonError("Admin data couldn’t be loaded. Please try again.", 500);
  }
}
