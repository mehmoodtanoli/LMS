import { Router } from "express";
import authMiddleware, { requireRole } from "../middlewares/auth.middleware.js";
import { supportRateLimiter } from "../middlewares/rateLimiter.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getConfig, create } from "../controllers/support.controller.js";
import {
  listMyTickets,
  getMyTicket,
  replyToMyTicket,
} from "../controllers/support-desk.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/config", asyncHandler(getConfig));
router.post("/", supportRateLimiter, asyncHandler(create));
router.get(
  "/tickets",
  requireRole("LAB_ADMIN", "LAB_TECH"),
  asyncHandler(listMyTickets),
);
router.get(
  "/tickets/:id",
  requireRole("LAB_ADMIN", "LAB_TECH"),
  asyncHandler(getMyTicket),
);
router.post(
  "/tickets/:id/replies",
  requireRole("LAB_ADMIN", "LAB_TECH"),
  supportRateLimiter,
  asyncHandler(replyToMyTicket),
);

export default router;
