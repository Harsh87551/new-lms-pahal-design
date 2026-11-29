import express from "express";
import { getStudentFeeDetails } from "../controllers/feesController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentFeeDetails);

export default router;
