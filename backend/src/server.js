import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import crmRoutes from "./routes/crmRoutes.js";
import lmsRoutes from "./routes/lmsRoutes.js";
import { initializeLmsTables } from "./scripts/init_lms_tables.js";

dotenv.config();

// Ensure LMS tables are initialized
initializeLmsTables().catch(err => console.error("LMS init error:", err));

const app = express();
const PORT = process.env.PORT || 5001;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({
  origin: function (origin, callback) {
    // Allow any origin for local development, or fallback to true if no origin
    callback(null, true);
  },
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

// API Routes
app.use("/api", authRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", crmRoutes);
app.use("/api", lmsRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Unhandled Error on", req.method, req.url, ":", err);
  res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
});

// Protect against unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err);
});

app.listen(PORT, () => {
  console.log(`🚀 Pahal CRM Backend Server running at http://localhost:${PORT}`);
});