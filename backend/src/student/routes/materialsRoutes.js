import express from "express";
import { getStudentMaterials } from "../controllers/materialsController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentMaterials);

export default router;
