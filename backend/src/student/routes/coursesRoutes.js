import express from "express";
import { getStudentCourses } from "../controllers/coursesController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentCourses);

export default router;
