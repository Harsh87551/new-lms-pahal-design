import express from "express";
import {
  register,
  login,
  getMe,
  setPassword,
  logout,
  getAdminSwitchStudents,
  switchAdminStudent,
  exchangeStudentImpersonationCode,
} from "../controllers/authController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/exchange-impersonation", exchangeStudentImpersonationCode);
router.get("/me", requireStudentAuth, getMe);
router.post("/set-password", requireStudentAuth, setPassword);
router.post("/logout", requireStudentAuth, logout);
router.get("/admin-students", requireStudentAuth, getAdminSwitchStudents);
router.post("/admin-switch-student", requireStudentAuth, switchAdminStudent);

export default router;
