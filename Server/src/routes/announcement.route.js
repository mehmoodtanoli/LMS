import { Router } from "express";
import authMiddleware, { requireRole } from "../middlewares/auth.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  activeList,
  pastList,
  dismiss,
} from "../controllers/announcement.controller.js";

const router = Router();
router.use(authMiddleware, requireRole("LAB_ADMIN", "LAB_TECH"));
router.get("/active", asyncHandler(activeList));
router.get("/past", asyncHandler(pastList));
router.post("/:id/dismiss", asyncHandler(dismiss));

export default router;
