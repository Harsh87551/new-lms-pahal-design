import express from "express";
import { getDashboardSummary } from "../controllers/dashboardController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/summary", requireStudentAuth, getDashboardSummary);

export default router;
