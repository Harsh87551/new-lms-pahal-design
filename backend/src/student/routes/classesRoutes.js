import express from "express";
import {
  getStudentClasses,
  joinStudentClass,
  heartbeatStudentClass,
  leaveStudentClass,
} from "../controllers/classesController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentClasses);
router.post("/:id/join", requireStudentAuth, joinStudentClass);
router.post("/:id/heartbeat", requireStudentAuth, heartbeatStudentClass);
router.post("/:id/leave", requireStudentAuth, leaveStudentClass);

export default router;
