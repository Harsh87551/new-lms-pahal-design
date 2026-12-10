import express from "express";
import { register, login, getMe, setPassword, logout } from "../controllers/authController.js";
import { requireStudentAuth } from "../middleware/studentAuth.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", requireStudentAuth, getMe);
router.post("/set-password", requireStudentAuth, setPassword);
router.post("/logout", requireStudentAuth, logout);

export default router;
