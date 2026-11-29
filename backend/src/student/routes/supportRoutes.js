import express from "express";
import { getStudentTickets, createStudentTicket } from "../controllers/supportController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.get("/", requireStudentAuth, getStudentTickets);
router.post("/", requireStudentAuth, createStudentTicket);

export default router;
