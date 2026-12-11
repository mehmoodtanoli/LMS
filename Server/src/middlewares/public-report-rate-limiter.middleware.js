import ApiError from "../utils/ApiError.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 60;
const MAX_BUCKETS = 10000;
const buckets = new Map();

function cleanExpiredBuckets(now) {
  for (const [ip, bucket] of buckets) {
    if (now - bucket.startedAt >= WINDOW_MS) {
      buckets.delete(ip);
    }
  }
}

setInterval(() => cleanExpiredBuckets(Date.now()), 5 * 60 * 1000).unref();

function createPublicReportRateLimiter({
  windowMs = WINDOW_MS,
  max = MAX_REQUESTS,
  now = Date.now,
} = {}) {
  return (req, res, next) => {
    try {
      const currentTime = now();
      const ip = req.ip || req.socket?.remoteAddress || "unknown";
      let bucket = buckets.get(ip);

      if (!bucket || currentTime - bucket.startedAt >= windowMs) {
        if (buckets.size >= MAX_BUCKETS) {
          cleanExpiredBuckets(currentTime);
        }
        if (buckets.size >= MAX_BUCKETS && !buckets.has(ip)) {
          throw new ApiError(
            429,
            "Too many public report requests. Please try again later.",
          );
        }
        bucket = { count: 0, startedAt: currentTime };
        buckets.set(ip, bucket);
      }

      if (bucket.count >= max) {
        throw new ApiError(
          429,
          "Too many public report requests. Please try again later.",
        );
      }

      bucket.count += 1;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export { createPublicReportRateLimiter };
export default createPublicReportRateLimiter();
