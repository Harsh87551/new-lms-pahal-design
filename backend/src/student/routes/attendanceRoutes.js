import express from "express";
import { getStudentAttendance } from "../controllers/attendanceController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentAttendance);

export default router;
