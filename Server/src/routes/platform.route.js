import { Router } from "express";
import authMiddleware, { requireRole } from "../middlewares/auth.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  getDashboard,
  getLabSubscription,
  updateLabSubscription,
  addSubscriptionPayment,
  getDueSubscriptions,
} from "../controllers/platform.controller.js";

const router = Router();

router.use(authMiddleware, requireRole("SUPERADMIN"));
router.get("/platform/dashboard", asyncHandler(getDashboard));
router.get("/subscriptions", asyncHandler(getDueSubscriptions));
router.get("/laboratories/:id/subscription", asyncHandler(getLabSubscription));
router.patch("/laboratories/:id/subscription", asyncHandler(updateLabSubscription));
router.post(
  "/laboratories/:id/subscription/payments",
  asyncHandler(addSubscriptionPayment),
);

export default router;
