import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getPrismaClient } from "@/lib/prisma";

const TOKEN_TTL_MS = {
  email_verification: 1000 * 60 * 60 * 24, // 24 hours
  password_reset: 1000 * 60 * 60, // 1 hour
};

export function hashAuthToken(rawToken) {
  return createHash("sha256").update(String(rawToken || "")).digest("hex");
}

export async function issueAuthToken(userId, type) {
  const ttlMs = TOKEN_TTL_MS[type];
  if (!ttlMs) throw new Error(`Unsupported token type: ${type}`);

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashAuthToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMs);
  const prisma = getPrismaClient();

  await prisma.$transaction([
    prisma.authToken.updateMany({
      where: { userId, type, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.authToken.create({
      data: {
        userId,
        type,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  return rawToken;
}

export async function consumeAuthToken(rawToken, type) {
  const tokenHash = hashAuthToken(rawToken);
  const prisma = getPrismaClient();

  const record = await prisma.authToken.findFirst({
    where: {
      tokenHash,
      type,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: true },
  });
  if (!record) return null;

  const updated = await prisma.authToken.updateMany({
    where: { id: record.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (!updated.count) return null;

  return record.user;
}
