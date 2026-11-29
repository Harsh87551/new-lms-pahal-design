import express from "express";
import { getStudentCertificates } from "../controllers/certificatesController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentCertificates);

export default router;
