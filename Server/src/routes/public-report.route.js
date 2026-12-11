import { Router } from "express";
import asyncHandler from "../utils/asyncHandler.js";
import publicReportRateLimiter from "../middlewares/public-report-rate-limiter.middleware.js";
import { verify, downloadPdf } from "../controllers/public-report.controller.js";

const router = Router();

router.use(publicReportRateLimiter);
router.get("/:token/pdf", asyncHandler(downloadPdf));
router.get("/:token", asyncHandler(verify));

export default router;
