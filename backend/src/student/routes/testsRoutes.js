  import express from "express";
import {
  getStudentTestsAndResults,
  getTestDetails,
  getTestQuestionsForExam,
  uploadStudentAnswerFile,
  submitTestAttempt,
  getTestAttemptReport,
  getPublicTestSeriesCatalog,
  selectTestAndAutoAdmit,
} from "../controllers/testsController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/public/catalog", getPublicTestSeriesCatalog);
router.get("/", requireStudentAuth, getStudentTestsAndResults);
router.get("/my-reports", requireStudentAuth, getStudentTestsAndResults);
router.get("/attempt/:attemptId", requireStudentAuth, getTestAttemptReport);
router.post("/:id/select", requireStudentAuth, selectTestAndAutoAdmit);
router.get("/:id", requireStudentAuth, getTestDetails);
router.get("/:id/questions", requireStudentAuth, getTestQuestionsForExam);
router.post("/:id/upload-answer", requireStudentAuth, uploadStudentAnswerFile);
router.post("/:id/submit", requireStudentAuth, submitTestAttempt);

export default router;
