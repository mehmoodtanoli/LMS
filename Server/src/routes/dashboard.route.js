import { Router } from "express";
import authMiddleware, { requireRole } from "../middlewares/auth.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getSummary, getDues } from "../controllers/dashboard.controller.js";

const router = Router();

router.use(authMiddleware, requireRole("SUPERADMIN", "LAB_ADMIN"));

router.get("/", asyncHandler(getSummary));
router.get("/dues", asyncHandler(getDues));

export default router;
