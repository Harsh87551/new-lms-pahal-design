import express from "express";
import { login, logout, checkAuth, forgotPasswordVerify, resetPassword } from "../controllers/authController.js";

const router = express.Router();

router.post("/login", login);
router.post("/logout", logout);
router.get("/check_auth", checkAuth);
router.post("/forgot-password/verify", forgotPasswordVerify);
router.post("/forgot-password/reset", resetPassword);

export default router;