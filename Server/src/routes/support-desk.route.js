import { Router } from "express";
import authMiddleware, { requireRole } from "../middlewares/auth.middleware.js";
import { supportRateLimiter } from "../middlewares/rateLimiter.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  listTickets,
  getTicket,
  reply,
  changeStatus,
  registerLaboratory,
} from "../controllers/support-desk.controller.js";

const router = Router();

router.use(authMiddleware, requireRole("SUPERADMIN", "SUPPORT_STAFF"));

router.get("/tickets", asyncHandler(listTickets));
router.get("/tickets/:id", asyncHandler(getTicket));
router.post(
  "/tickets/:id/replies",
  supportRateLimiter,
  asyncHandler(reply),
);
router.patch("/tickets/:id/status", asyncHandler(changeStatus));
router.post(
  "/laboratories",
  requireRole("SUPERADMIN"),
  asyncHandler(registerLaboratory),
);

export default router;
