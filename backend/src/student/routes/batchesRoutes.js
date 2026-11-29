import express from "express";
import { getStudentBatches, getBatchServices } from "../controllers/batchesController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentBatches);
router.get("/:id/services", requireStudentAuth, getBatchServices);

export default router;
