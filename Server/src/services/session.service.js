import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";

const SESSION_LIMIT = 3;
const SESSION_IDLE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
const SESSION_TOUCH_INTERVAL_MS = 60 * 1000;
const SESSION_LIMIT_ERROR =
  "Maximum of 3 active sessions reached. Please log out from another device and try again.";
const SESSION_ENDED_ERROR = "Your session has ended. Please log in again.";

function getTokenExpiration(token) {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded === "string" || !decoded.exp) {
    throw new ApiError(500, "Unable to determine session expiration.");
  }
  return new Date(decoded.exp * 1000);
}

async function createSession({ sessionId, userId, token, meta, logoutOtherDevices = false }) {
  const expiresAt = getTokenExpiration(token);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}::text)::bigint)`;

    // The password was just checked, so the user may end their other sessions to get in
    // when the limit is reached.
    if (logoutOtherDevices) {
      await revokeAllSessions(userId, tx);
    }

    const now = new Date();
    const activeSessionCount = await tx.userSession.count({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        lastSeenAt: { gt: new Date(now.getTime() - SESSION_IDLE_TIMEOUT_MS) },
      },
    });

    if (activeSessionCount >= SESSION_LIMIT) {
      throw new ApiError(403, SESSION_LIMIT_ERROR, {
        code: "SESSION_LIMIT_REACHED",
      });
    }

    return tx.userSession.create({
      data: {
        id: sessionId,
        userId,
        expiresAt,
        userAgent: meta?.userAgent?.slice(0, 255) ?? null,
        ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
      },
    });
  });
}

async function assertSessionActive({ sessionId, userId }) {
  if (!sessionId) {
    throw new ApiError(401, SESSION_ENDED_ERROR);
  }

  const now = new Date();
  const session = await prisma.userSession.findUnique({
    where: { id: sessionId },
  });
  if (
    !session ||
    session.userId !== userId ||
    session.revokedAt ||
    session.expiresAt <= now ||
    session.lastSeenAt <= new Date(now.getTime() - SESSION_IDLE_TIMEOUT_MS)
  ) {
    throw new ApiError(401, SESSION_ENDED_ERROR);
  }

  const touchBefore = new Date(now.getTime() - SESSION_TOUCH_INTERVAL_MS);
  if (session.lastSeenAt < touchBefore) {
    await prisma.userSession.updateMany({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        lastSeenAt: { lt: touchBefore },
      },
      data: { lastSeenAt: now },
    });
  }
}

async function revokeSession(sessionId, userId) {
  if (!sessionId || !userId) {
    return;
  }
  await prisma.userSession.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

// Admin password changes and deactivation end every device's session. Without this the
// kicked devices keep counting toward SESSION_LIMIT until they idle out (8h), locking the
// user out of logging in again.
async function revokeAllSessions(userId, db = prisma, { exceptSessionId } = {}) {
  const result = await db.userSession.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

async function rotateSessionsAfterPasswordChange({ userId, sessionId, token }) {
  const expiresAt = getTokenExpiration(token);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.userSession.updateMany({
      where: {
        userId,
        id: { not: sessionId },
        revokedAt: null,
        expiresAt: { gt: now },
        lastSeenAt: { gt: new Date(now.getTime() - SESSION_IDLE_TIMEOUT_MS) },
      },
      data: { revokedAt: now },
    });

    await tx.userSession.updateMany({
      where: { id: sessionId, userId },
      data: { expiresAt, lastSeenAt: now },
    });
  });
}

export {
  createSession,
  assertSessionActive,
  revokeSession,
  revokeAllSessions,
  rotateSessionsAfterPasswordChange,
};
