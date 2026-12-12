import test from "node:test";
import assert from "node:assert/strict";
import {
  PLAN_POLICIES,
  assertActiveUserCapacity,
  assertMonthlyOrderCapacity,
  getKarachiCalendarMonthRange,
} from "../src/services/plan-limits.js";

test("plan policies define the agreed caps and unlimited MAX", () => {
  assert.deepEqual(PLAN_POLICIES.LIMITED, {
    maxActiveUsers: 3,
    maxOrdersPerCalendarMonth: 300,
  });
  assert.deepEqual(PLAN_POLICIES.MAX, {
    maxActiveUsers: null,
    maxOrdersPerCalendarMonth: null,
  });
});

test("calendar month boundaries use Asia/Karachi and cross year correctly", () => {
  const { start, end } = getKarachiCalendarMonthRange(
    new Date("2026-12-31T19:00:00.000Z"),
  );
  assert.equal(start.toISOString(), "2026-12-31T19:00:00.000Z");
  assert.equal(end.toISOString(), "2027-01-31T19:00:00.000Z");
});

test("LIMITED blocks a fourth active user", async () => {
  const tx = {
    $queryRaw: async () => [],
    laboratory: { findUnique: async () => ({ id: "lab-id", plan: "LIMITED" }) },
    user: { count: async () => 3 },
  };
  await assert.rejects(
    assertActiveUserCapacity(tx, "lab-id"),
    (error) =>
      error.statusCode === 409 &&
      error.details.code === "PLAN_USER_LIMIT_REACHED",
  );
});

test("LIMITED blocks an order after 300 in the Karachi calendar month", async () => {
  let where;
  const tx = {
    $queryRaw: async () => [],
    laboratory: { findUnique: async () => ({ id: "lab-id", plan: "LIMITED" }) },
    testOrder: {
      count: async (args) => {
        where = args.where;
        return 300;
      },
    },
  };
  await assert.rejects(
    assertMonthlyOrderCapacity(
      tx,
      "lab-id",
      new Date("2026-12-31T19:00:00.000Z"),
    ),
    (error) =>
      error.statusCode === 409 &&
      error.details.code === "PLAN_ORDER_LIMIT_REACHED",
  );
  assert.equal(where.createdAt.gte.toISOString(), "2026-12-31T19:00:00.000Z");
  assert.equal(where.createdAt.lt.toISOString(), "2027-01-31T19:00:00.000Z");
});
