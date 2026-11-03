import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function seedBatchClassesAndAttendance() {
  const host = (process.env.DB_HOST || "localhost").replace(/^p:/i, "");
  const user = process.env.DB_USER || "root";
  const password = process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "";
  const database = process.env.DB_NAME || "paha_crm2025";

  console.log(`Connecting to MySQL database ${database}...`);
  let conn;
  try {
    conn = await mysql.createConnection({ host, user, password, database });
  } catch (err) {
    conn = await mysql.createConnection({ host: "localhost", user: "root", password: "", database: "paha_crm2025" });
  }

  console.log("Connected successfully.");

  // Ensure class_id column exists on lms_attendance
  try {
    await conn.query("ALTER TABLE lms_attendance ADD COLUMN class_id INT NULL DEFAULT NULL AFTER batch_id");
  } catch (_e) { }

  // Fetch batches
  const [batches] = await conn.query("SELECT ID, batchname, package, faculty FROM batches WHERE status = 1 OR status IS NULL");
  console.log(`Found ${batches.length} active batches.`);

  // Sample class curricula per package
  const classCurriculumMap = {
    "CUET": [
      { name: "CUET General Test & Logical Reasoning", time: "10:00 AM - 11:30 AM", daysAgo: 14, status: "Completed" },
      { name: "English Language Comprehension & Verbal Ability", time: "11:30 AM - 01:00 PM", daysAgo: 7, status: "Completed" },
      { name: "Domain Specific: Fine Arts & Visual Aptitude", time: "02:00 PM - 03:30 PM", daysAgo: 2, status: "Completed" },
      { name: "Mock Test Discussion & Speed Practice", time: "10:00 AM - 12:00 PM", daysAgo: -3, status: "Upcoming" },
    ],
    "UI/UX Design": [
      { name: "UI Design Fundamentals & Design Systems", time: "10:00 AM - 11:30 AM", daysAgo: 16, status: "Completed" },
      { name: "Wireframing, User Journey Maps & Information Architecture", time: "02:00 PM - 03:30 PM", daysAgo: 10, status: "Completed" },
      { name: "Interactive Prototyping & Figma Masterclass", time: "10:00 AM - 12:00 PM", daysAgo: 3, status: "Completed" },
      { name: "Design Critique & Portfolio Review Sprint", time: "03:00 PM - 04:30 PM", daysAgo: -4, status: "Upcoming" },
    ],
    "Graphic Design": [
      { name: "Typography, Grid Systems & Visual Hierarchy", time: "11:00 AM - 12:30 PM", daysAgo: 18, status: "Completed" },
      { name: "Brand Identity Design & Vector Art in Illustrator", time: "01:30 PM - 03:00 PM", daysAgo: 11, status: "Completed" },
      { name: "Editorial Layout & Photoshop Post-Processing", time: "11:00 AM - 01:00 PM", daysAgo: 4, status: "Completed" },
      { name: "Packaging & Print Production Pre-Flight", time: "02:00 PM - 03:30 PM", daysAgo: -2, status: "Upcoming" },
    ],
    "Design Thinking": [
      { name: "Empathy Interviews & Need Finding", time: "10:30 AM - 12:00 PM", daysAgo: 15, status: "Completed" },
      { name: "Problem Definition & Point-of-View Statements", time: "02:00 PM - 03:30 PM", daysAgo: 8, status: "Completed" },
      { name: "Rapid Ideation & Low-Fidelity Prototyping Sprint", time: "10:30 AM - 12:30 PM", daysAgo: 2, status: "Completed" },
      { name: "User Testing & Iterative Feedback Synthesis", time: "02:00 PM - 03:30 PM", daysAgo: -5, status: "Upcoming" },
    ],
    "Fine Arts": [
      { name: "Perspective Drawing & 3D Spatial Rendering", time: "09:30 AM - 11:30 AM", daysAgo: 20, status: "Completed" },
      { name: "Human Anatomy & Live Figure Sketching", time: "01:00 PM - 03:00 PM", daysAgo: 12, status: "Completed" },
      { name: "Color Harmony, Medium Exploration & Shading", time: "10:00 AM - 12:00 PM", daysAgo: 5, status: "Completed" },
      { name: "Creative Composition & Portfolio Review", time: "01:30 PM - 03:30 PM", daysAgo: -3, status: "Upcoming" },
    ],
    "Web Development": [
      { name: "Modern HTML5 Semantic Architecture & Responsive CSS", time: "10:00 AM - 11:30 AM", daysAgo: 14, status: "Completed" },
      { name: "JavaScript ES6+ Fundamentals & DOM Manipulation", time: "02:00 PM - 03:30 PM", daysAgo: 7, status: "Completed" },
      { name: "React Components, State Management & Hooks", time: "10:00 AM - 12:00 PM", daysAgo: 1, status: "Completed" },
      { name: "REST API Integration & Async Workflow", time: "03:00 PM - 04:30 PM", daysAgo: -4, status: "Upcoming" },
    ],
    "Digital Marketing": [
      { name: "SEO Fundamentals & Keyword Strategy", time: "11:00 AM - 12:30 PM", daysAgo: 12, status: "Completed" },
      { name: "Paid Acquisition & Meta Ads Performance Marketing", time: "02:30 PM - 04:00 PM", daysAgo: 5, status: "Completed" },
      { name: "Analytics, Funnel Optimization & Growth Experiments", time: "11:00 AM - 01:00 PM", daysAgo: -2, status: "Upcoming" },
    ],
  };

  const defaultClasses = [
    { name: "Foundational Design Principles & Visual Literacy", time: "10:00 AM - 11:30 AM", daysAgo: 14, status: "Completed" },
    { name: "Creative Strategy, Brainstorming & Concept Development", time: "02:00 PM - 03:30 PM", daysAgo: 7, status: "Completed" },
    { name: "Practical Studio Lab & Live Critique", time: "10:00 AM - 12:00 PM", daysAgo: 2, status: "Completed" },
    { name: "Comprehensive Assessment & Next Milestone Brief", time: "03:00 PM - 04:30 PM", daysAgo: -3, status: "Upcoming" },
  ];

  for (const b of batches) {
    // Get students for this batch
    const [students] = await conn.query(
      "SELECT ID, name FROM students WHERE (batchid = ? OR batchname = ?) AND (status = 1 OR status IS NULL)",
      [b.ID, b.batchname]
    );

    const classesPlan = classCurriculumMap[b.package] || defaultClasses;
    console.log(`\nBatch #${b.ID} (${b.batchname}) - ${students.length} students enrolled.`);

    for (const c of classesPlan) {
      // Calculate date
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() - c.daysAgo);
      const dateStr = targetDate.toISOString().split("T")[0];

      // Check if class already exists in online_classes
      const [existingClass] = await conn.query(
        "SELECT ID FROM online_classes WHERE (batchlist = ? OR batchlist LIKE ?) AND classname = ?",
        [b.batchname, `%${b.batchname}%`, c.name]
      );

      let classId;
      const times = c.time.split(" - ");
      const startTime = times[0] || "10:00 AM";
      const endTime = times[1] || "11:30 AM";

      if (existingClass.length > 0) {
        classId = existingClass[0].ID;
        await conn.query(
          "UPDATE online_classes SET startdate = ?, starttime = ?, endtime = ?, classstatus = ?, faculty = ? WHERE ID = ?",
          [dateStr, startTime, endTime, c.status, b.faculty || "Faculty Assigned", classId]
        );
      } else {
        const sessionId = Date.now().toString().slice(0, 15);
        const [res] = await conn.query(
          `INSERT INTO online_classes (classname, batchlist, startdate, starttime, endtime, classlink, youtube_url, classstatus, faculty, status, adminid, sessionid, sortorder, createdon)
           VALUES (?, ?, ?, ?, ?, 'https://meet.google.com/pahal-classroom', 'https://youtube.com/live/pahal-demo', ?, ?, '1', 1, ?, 1, NOW())`,
          [c.name, b.batchname, dateStr, startTime, endTime, c.status, b.faculty || "Faculty Assigned", sessionId]
        );
        classId = res.insertId;
      }

      // If class is completed or today, seed attendance for enrolled students
      if (c.status === "Completed" && students.length > 0) {
        for (let sIdx = 0; sIdx < students.length; sIdx++) {
          const st = students[sIdx];
          // Determine realistic attendance: first students mostly present, occasionally absent/late
          let attStatus = "Present";
          let remark = "Attended full lecture and participated";
          if (c.daysAgo === 7 && sIdx === students.length - 1 && students.length > 1) {
            attStatus = "Absent";
            remark = "Sick leave communicated";
          } else if (c.daysAgo === 10 && sIdx === 1 && students.length > 2) {
            attStatus = "Late";
            remark = "Joined 15 mins late due to transit";
          }

          await conn.query(
            `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE class_id = VALUES(class_id), status = VALUES(status), remarks = VALUES(remarks), marked_by = VALUES(marked_by)`,
            [b.ID, classId, dateStr, st.ID, st.name, attStatus, remark, b.faculty || "Faculty Lead"]
          );
        }
      }
    }
  }

  console.log("\nFinished seeding batch classes and attendance records!");
  await conn.end();
  process.exit(0);
}

seedBatchClassesAndAttendance().catch((err) => {
  console.error("Seeder error:", err);
  process.exit(1);
});
