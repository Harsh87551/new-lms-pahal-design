import express from "express";
import { getStudentClasses } from "../controllers/classesController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentClasses);

export default router;
