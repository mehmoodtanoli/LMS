import { Router } from "express";
import authMiddleware, { requireRole } from "../middlewares/auth.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  adminList,
  adminGet,
  adminCreate,
  adminUpdate,
  adminDelete,
} from "../controllers/announcement.controller.js";

const router = Router();
router.use(authMiddleware, requireRole("SUPERADMIN"));
router.get("/", asyncHandler(adminList));
router.post("/", asyncHandler(adminCreate));
router.get("/:id", asyncHandler(adminGet));
router.patch("/:id", asyncHandler(adminUpdate));
router.delete("/:id", asyncHandler(adminDelete));

export default router;
