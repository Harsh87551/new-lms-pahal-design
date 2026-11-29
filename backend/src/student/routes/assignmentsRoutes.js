import express from "express";
import { getStudentAssignments, submitAssignment } from "../controllers/assignmentsController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentAssignments);
router.post("/:id/submit", requireStudentAuth, submitAssignment);

export default router;
