import express from "express";

import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import coursesRoutes from "./routes/coursesRoutes.js";
import batchesRoutes from "./routes/batchesRoutes.js";
import classesRoutes from "./routes/classesRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import materialsRoutes from "./routes/materialsRoutes.js";
import assignmentsRoutes from "./routes/assignmentsRoutes.js";
import testsRoutes from "./routes/testsRoutes.js";
import feesRoutes from "./routes/feesRoutes.js";
import certificatesRoutes from "./routes/certificatesRoutes.js";
import announcementsRoutes from "./routes/announcementsRoutes.js";
import supportRoutes from "./routes/supportRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";

const studentRouter = express.Router();

// Mount all student panel routes
studentRouter.use("/auth", authRoutes);
studentRouter.use("/dashboard", dashboardRoutes);
studentRouter.use("/courses", coursesRoutes);
studentRouter.use("/batches", batchesRoutes);
studentRouter.use("/classes", classesRoutes);
studentRouter.use("/attendance", attendanceRoutes);
studentRouter.use("/materials", materialsRoutes);
studentRouter.use("/assignments", assignmentsRoutes);
studentRouter.use("/tests", testsRoutes);
studentRouter.use("/fees", feesRoutes);
studentRouter.use("/certificates", certificatesRoutes);
studentRouter.use("/announcements", announcementsRoutes);
studentRouter.use("/support", supportRoutes);
studentRouter.use("/profile", profileRoutes);

export default studentRouter;
