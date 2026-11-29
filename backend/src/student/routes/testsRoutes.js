import express from "express";
import {
  getStudentTestsAndResults,
  getTestDetails,
  getTestQuestionsForExam,
  submitTestAttempt,
  getTestAttemptReport,
} from "../controllers/testsController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentTestsAndResults);
router.get("/:id", requireStudentAuth, getTestDetails);
router.get("/:id/questions", requireStudentAuth, getTestQuestionsForExam);
router.post("/:id/submit", requireStudentAuth, submitTestAttempt);
router.get("/attempt/:attemptId", requireStudentAuth, getTestAttemptReport);

export default router;
