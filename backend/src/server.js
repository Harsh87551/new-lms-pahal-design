import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import crmRoutes from "./routes/crmRoutes.js";
import lmsRoutes from "./routes/lmsRoutes.js";
import { initializeLmsTables } from "./scripts/init_lms_tables.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env is loaded regardless of current working directory
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

// Ensure LMS tables are initialized
initializeLmsTables().catch((err) => console.error("LMS init error:", err));

const app = express();
const PORT = process.env.PORT || 3009;
const configuredClientUrl = (process.env.CLIENT_URL || "https://lms.pahaldesign.com/lms").replace(/\/+$/, "");

// Enable reverse proxy trust (critical for LiteSpeed / Nginx / Apache / cPanel)
app.set("trust proxy", 1);

// Allowed origins for CORS with credentials
const allowedOrigins = [
  "https://lms.pahaldesign.com",
  "http://lms.pahaldesign.com",
  "https://lms.pahaldesign.com/lms",
  "http://lms.pahaldesign.com/lms",
  "https://apibc.pahaldesign.com",
  configuredClientUrl,
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost:3009",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3009",
];

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow non-browser requests (mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      const normalized = origin.replace(/\/+$/, "");
      if (
        allowedOrigins.includes(normalized) ||
        normalized.endsWith("pahaldesign.com") ||
        normalized.includes("localhost") ||
        normalized.includes("127.0.0.1")
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-active-user-id",
      "x-active-user-role",
      "x-active-user-admin",
      "x-active-user-branch",
      "x-active-user-center",
      "X-Requested-With",
      "Accept",
      "Origin",
    ],
  })
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

// Ensure uploads directories exist
const uploadsDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
const classDocsDir = path.join(uploadsDir, "class_documents");
if (!fs.existsSync(classDocsDir)) {
  fs.mkdirSync(classDocsDir, { recursive: true });
}
const materialsDir = path.join(uploadsDir, "materials");
if (!fs.existsSync(materialsDir)) {
  fs.mkdirSync(materialsDir, { recursive: true });
}

// Enable unrestricted cross-origin and inline preview headers for all uploads
const serveUploadsWithCors = (req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "unsafe-none");
  res.setHeader("Access-Control-Expose-Headers", "Content-Disposition, Content-Type, Content-Length");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
};

const staticOptions = {
  setHeaders: (res, filePath) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    const lower = filePath.toLowerCase();
    if (lower.endsWith(".pdf")) {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "inline");
    } else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Content-Disposition", "inline");
    } else if (lower.endsWith(".png")) {
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Content-Disposition", "inline");
    } else if (lower.endsWith(".txt")) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", "inline");
    }
  },
};

// Serve uploaded files statically
app.use("/uploads", serveUploadsWithCors, express.static(uploadsDir, staticOptions));
app.use("/api/uploads", serveUploadsWithCors, express.static(uploadsDir, staticOptions));
app.use("/lms/api/uploads", serveUploadsWithCors, express.static(uploadsDir, staticOptions));

// API Routes mounted on both /api and /lms/api for reverse proxy support
const apiPrefixes = ["/api", "/lms/api"];
for (const prefix of apiPrefixes) {
  app.use(prefix, authRoutes);
  app.use(prefix, dashboardRoutes);
  app.use(prefix, crmRoutes);
  app.use(prefix, lmsRoutes);
  app.get(`${prefix}/health`, (req, res) => {
    res.json({ status: "OK", timestamp: new Date().toISOString() });
  });
}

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