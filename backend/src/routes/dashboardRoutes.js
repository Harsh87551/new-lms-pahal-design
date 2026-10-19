import express from "express";
import {
  getDashboardStats,
  getUserDashboardStats,
  getBranches,
  getLeads,
} from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/dashboard", getDashboardStats);
router.get("/user-dashboard", getUserDashboardStats);
router.get("/branches", getBranches);
router.get("/leads", getLeads);

export default router;