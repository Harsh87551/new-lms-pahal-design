import express from "express";
import { getProfile, updateProfile } from "../controllers/profileController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getProfile);
router.put("/", requireStudentAuth, updateProfile);

export default router;
