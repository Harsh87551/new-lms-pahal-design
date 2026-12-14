import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import crmRoutes from "./routes/crmRoutes.js";
import lmsRoutes from "./routes/lmsRoutes.js";
import studentRouter from "./student/index.js";
import { requireAdminAuth } from "./middleware/adminAuth.js";
import { initializeLmsTables } from "./scripts/init_lms_tables.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Ensure LMS tables are initialized
initializeLmsTables().catch(err => console.error("LMS init error:", err));

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 5001;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  try {
    const { hostname, protocol } = new URL(origin);
    if (hostname === "pahaldesign.com" || hostname.endsWith(".pahaldesign.com")) {
      return protocol === "https:" || protocol === "http:";
    }
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return true;
    }
  } catch (_) {}
  if (CLIENT_URL && origin === CLIENT_URL) return true;
  return false;
};

app.use(cors({
  origin: function (origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error("CORS origin not allowed: " + origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));

app.use(express.json({ limit: "500mb" }));
app.use(express.urlencoded({ extended: true, limit: "500mb" }));

// Serve uploaded static files (PDFs, docs, study material)
const uploadsPath = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use("/uploads", express.static(uploadsPath));
app.use("/api/uploads", express.static(uploadsPath));
app.use(cookieParser());

// API Routes - Student Portal (guarded by student JWT authentication)
app.use("/api/student", studentRouter);

// API Routes - Admin Authentication (login, logout, check_auth)
app.use("/api", authRoutes);

// API Routes - Admin Management & LMS (guarded by strict requireAdminAuth)
app.use("/api", requireAdminAuth, dashboardRoutes);
app.use("/api", requireAdminAuth, crmRoutes);
app.use("/api", requireAdminAuth, lmsRoutes);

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