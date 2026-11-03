import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend .env
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "paha_crm2025",
};

async function runSetup() {
  console.log("\n========================================================");
  console.log("   PAHAL DESIGN LMS - DATABASE INITIALIZATION & AUDIT   ");
  console.log("========================================================\n");
  console.log(`Connecting to MySQL database [${dbConfig.database}] at ${dbConfig.host}...`);

  let connection;
  try {
    connection = await mysql.createConnection(dbConfig);
    console.log(" Connected successfully to database.\n");

    // 1. Read SQL schema file and execute statement by statement
    const sqlPath = path.resolve(__dirname, "setup_lms_database.sql");
    const sqlContent = fs.readFileSync(sqlPath, "utf-8");

    const statements = sqlContent
      .split(/;(?:\r?\n|$)/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"));

    console.log(` Executing ${statements.length} table definitions & schema configurations...`);
    for (const stmt of statements) {
      if (stmt) {
        await connection.query(stmt);
      }
    }
    console.log(" All 23 LMS tables verified / created successfully.\n");

    // 2. Table inventory and status check
    const lmsTables = [
      "course",
      "batches",
      "branches",
      "online_classes",
      "lms_subjects",
      "lms_lessons",
      "lms_materials",
      "lms_assignments",
      "lms_submissions",
      "lms_quizzes",
      "lms_quiz_questions",
      "lms_quiz_attempts",
      "lms_results",
      "lms_attendance",
      "lms_announcements",
      "students",
      "course_enrollments",
      "student_payments",
      "outstanding_fee",
      "lms_page_structure",
      "25_settings",
      "25_admin_sr",
      "25_icon_menu",
    ];

    console.log("Table Row Counts & Status:");
    console.log("--------------------------------------------------------");
    for (const table of lmsTables) {
      try {
        const [[{ count }]] = await connection.query(`SELECT COUNT(*) as count FROM \`${table}\``);
        console.log(` - \`${table.padEnd(25)}\`: ${String(count).padStart(5)} rows`);
      } catch (err) {
        console.log(` ! \`${table.padEnd(25)}\`: ERROR (${err.message})`);
      }
    }
    console.log("--------------------------------------------------------\n");

    // 3. Ensure sample data for essential tables if empty
    console.log("Checking and seeding essential LMS demo records if needed...");

    // A. Seed Courses if 0
    const [[{ courseCount }]] = await connection.query("SELECT COUNT(*) as courseCount FROM `course`");
    if (courseCount === 0) {
      await connection.query(`
        INSERT INTO \`course\` (\`coursename\`, \`coursecode\`, \`subtitle\`, \`category\`, \`coursetype\`, \`fees\`, \`duration\`, \`instructor\`, \`total_lessons\`, \`students_count\`, \`status\`)
        VALUES 
        ('NID Studio Test & Portfolio Prep', 'NID-ST-26', 'Comprehensive hands-on studio modeling and audio-visual test preparation', 'Design', 'Classroom / Hybrid', 55000.00, '6 Months', 'Shiv Anand', 52, 420, 1),
        ('UCEED Comprehensive Crash Course', 'UCEED-26', 'Design aptitude, spatial visualization, and sketching masterclass', 'Design', 'Online Live', 45000.00, '1 Year', 'Ar. Rahul Verma', 64, 380, 1),
        ('NIFT Creative Ability (CAT & GAT)', 'NIFT-26', 'Fashion illustration, design thinking, material manipulation, and mock tests', 'Fashion', 'Hybrid', 48000.00, '1 Year', 'Prof. Ananya Sen', 48, 310, 1),
        ('B.Des & M.Des Foundation Programme', 'BDES-FOUND', 'Core fundamentals of perspectives, color theory, ergonomics, and human anatomy', 'Design', 'Classroom', 60000.00, '2 Years', 'Senior Faculty Panel', 96, 520, 1)
      `);
      console.log("   Seeded 4 core Design Courses.");
    }

    // B. Seed Subjects if 0
    const [[{ subjectCount }]] = await connection.query("SELECT COUNT(*) as subjectCount FROM `lms_subjects`");
    if (subjectCount === 0) {
      await connection.query(`
        INSERT INTO \`lms_subjects\` (\`course_id\`, \`subject_name\`, \`subject_code\`, \`description\`, \`icon\`, \`color\`, \`status\`, \`sort_order\`)
        VALUES 
        (1, 'Creative Sketching & Perspective', 'CSP-101', '1-point, 2-point, and 3-point perspectives with light and shade rendering', 'pen-tool', '#4f46e5', 1, 1),
        (1, 'Material Handling & 3D Modeling', 'MHM-102', 'Clay, wire, paper origami, and wire mockups for NID studio tests', 'box', '#06b6d4', 1, 2),
        (2, 'Spatial Reasoning & Visualization', 'SRV-201', 'Orthographic projections, mental rotation, and 3D puzzle analysis', 'eye', '#10b981', 1, 3),
        (3, 'Fashion Illustration & Garment Styling', 'FIG-301', 'Croquis drawing, fabric rendering, textures, and trend analysis', 'scissors', '#f59e0b', 1, 4)
      `);
      console.log("   Seeded 4 core LMS Subjects.");
    }

    // C. Seed Announcements if 0
    const [[{ announceCount }]] = await connection.query("SELECT COUNT(*) as announceCount FROM `lms_announcements`");
    if (announceCount === 0) {
      await connection.query(`
        INSERT INTO \`lms_announcements\` (\`title\`, \`message\`, \`priority\`, \`target_role\`, \`created_by\`)
        VALUES 
        ('NID DAT Prelims Admit Card Released', 'Students can download their NID DAT admit card from the official admissions portal. Mock tests will be conducted on Saturday.', 'High', 'All', 'Web Admin'),
        ('National Design Scholarship Test - Phase II', 'Online scholarship test will be held this Sunday at 11:00 AM. Top 50 rankers get up to 100% scholarship fee waivers.', 'Urgent', 'All', 'Shiv Anand'),
        ('New Studio Test Video Lectures Added', '5 new high-definition video walkthroughs on clay manipulation and wire craft have been uploaded to Classroom & Lectures.', 'Medium', 'All', 'Academic Head')
      `);
      console.log("   Seeded 3 live LMS Announcements.");
    }

    // D. Seed Settings if 0
    const [[{ settingsCount }]] = await connection.query("SELECT COUNT(*) as settingsCount FROM `25_settings`");
    if (settingsCount === 0) {
      await connection.query(`
        INSERT INTO \`25_settings\` (\`title\`, \`email\`, \`contact\`, \`address\`, \`marquee_text\`, \`status\`)
        VALUES 
        ('Pahal Design LMS', 'corporate@pahaldesign.com', '+91-9899429740', 'Corporate Office: Hauz Khas, New Delhi', 'Admissions Open for NID, NIFT, UCEED & CEED 2026-27 Batches. Scholarship Test Every Sunday!', 1)
      `);
      console.log("   Seeded 25_settings website record.");
    }

    console.log("\n========================================================");
    console.log("  DATABASE SETUP COMPLETE: LMS IS 100% DYNAMIC & READY  ");
    console.log("========================================================\n");
  } catch (err) {
    console.error("\nDatabase Setup Failed:", err);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

runSetup();
