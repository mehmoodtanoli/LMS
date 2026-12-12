import test from "node:test";
import assert from "node:assert/strict";
import { recordSubscriptionPayment } from "../src/services/platform.service.js";

const laboratoryId = "8e9122cf-4663-4ad0-9f34-64f13a40ac21";

test("subscription payments require a supported method", async () => {
  for (const method of [undefined, "CARD", "OTHER"]) {
    await assert.rejects(
      recordSubscriptionPayment({
        actor: { id: "c693e020-9012-44f4-94b9-7dd378034f9d" },
        laboratoryId,
        data: { amount: 100, method },
      }),
      (error) =>
        error.statusCode === 400 &&
        error.details.field === "method" &&
        error.details.validValues.join(",") ===
          "BANK_TRANSFER,JAZZCASH,EASYPAISA,CASH",
    );
  }
});

test("subscription payments reject a blank paidAt instead of storing 1970", async () => {
  for (const paidAt of [null, ""]) {
    await assert.rejects(
      recordSubscriptionPayment({
        actor: { id: "c693e020-9012-44f4-94b9-7dd378034f9d" },
        laboratoryId,
        data: { amount: 100, method: "CASH", paidAt },
      }),
      (error) => error.statusCode === 400 && error.details.field === "paidAt",
    );
  }
});
