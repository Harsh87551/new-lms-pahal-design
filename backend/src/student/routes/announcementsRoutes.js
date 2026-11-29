import express from "express";
import { getStudentAnnouncements } from "../controllers/announcementsController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentAnnouncements);

export default router;
