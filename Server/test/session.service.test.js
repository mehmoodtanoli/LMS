import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import prisma from "../src/config/prisma.js";
import { createSession, revokeAllSessions } from "../src/services/session.service.js";

const userId = "00000000-0000-0000-0000-000000000011";
const token = jwt.sign({ userId }, "test-secret", { expiresIn: "1d" });

function fakeTx(activeCount) {
  const calls = [];
  let active = activeCount;
  const tx = {
    $executeRaw: async () => 0,
    userSession: {
      updateMany: async (args) => { calls.push(["revoke", args]); const c = active; active = 0; return { count: c }; },
      count: async () => active,
      create: async (args) => { calls.push(["create", args]); return args.data; },
    },
  };
  return { tx, calls };
}

async function withTx(tx, fn) {
  const original = prisma.$transaction;
  prisma.$transaction = async (cb) => cb(tx);
  try { return await fn(); } finally { prisma.$transaction = original; }
}

test("login at the session limit is refused", async () => {
  const { tx } = fakeTx(3);
  await withTx(tx, () =>
    assert.rejects(createSession({ sessionId: "s4", userId, token }), { statusCode: 403 })
  );
});

test("login with logoutOtherDevices ends the other sessions, then signs in", async () => {
  const { tx, calls } = fakeTx(3);
  await withTx(tx, () => createSession({ sessionId: "s4", userId, token, logoutOtherDevices: true }));
  assert.deepEqual(calls.map((c) => c[0]), ["revoke", "create"]);
  assert.deepEqual(calls[0][1].where, { userId, revokedAt: null });
});

test("log out other devices keeps the current session", async () => {
  const seen = [];
  const db = { userSession: { updateMany: async (args) => { seen.push(args); return { count: 2 }; } } };
  const count = await revokeAllSessions(userId, db, { exceptSessionId: "current" });
  assert.equal(count, 2);
  assert.deepEqual(seen[0].where, { userId, revokedAt: null, id: { not: "current" } });
});
