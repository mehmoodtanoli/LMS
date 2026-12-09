import test from "node:test";
import assert from "node:assert/strict";
import { createPublicReportRateLimiter } from "../src/middlewares/public-report-rate-limiter.middleware.js";

test("public report rate limiter rejects requests over the configured limit", () => {
  const limiter = createPublicReportRateLimiter({
    windowMs: 1000,
    max: 1,
    now: () => 100,
  });
  const req = { ip: `test-${Math.random()}` };
  let allowed = 0;
  let rejected;

  limiter(req, {}, (error) => {
    if (error) rejected = error;
    else allowed += 1;
  });
  limiter(req, {}, (error) => {
    if (error) rejected = error;
    else allowed += 1;
  });

  assert.equal(allowed, 1);
  assert.equal(rejected.statusCode, 429);
});
