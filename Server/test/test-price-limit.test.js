import test from "node:test";
import assert from "node:assert/strict";
import { createTestDefinition } from "../src/services/test.service.js";

test("a test price above the Decimal(12, 2) limit is a 400, not a database 500", async () => {
  const user = { id: "00000000-0000-0000-0000-000000000010", role: "LAB_ADMIN", laboratoryId: "00000000-0000-0000-0000-000000000001" };
  await assert.rejects(
    createTestDefinition({ user, data: { name: "Big", code: "BIG", price: 1e15 } }),
    { statusCode: 400 }
  );
});
