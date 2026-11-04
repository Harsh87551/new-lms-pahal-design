import pool from "../src/config/db.js";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "paha_crm2025",
  password: process.env.DB_PASSWORD || "Nia&2003",
  database: process.env.DB_NAME || "paha_crm2025",
};

async function seedDatabase() {
  console.log("\n========================================================");
  console.log("   PAHAL DESIGN LMS - SEEDING COMPREHENSIVE DATA       ");
  console.log("========================================================\n");

  const conn = pool;
  console.log(`Connected to [${dbConfig.database}] as [${dbConfig.user}]...`);

  // 1. Batches
  console.log("\n1. Seeding Batches...");
  const batches = [
    {
      batchname: "NIFT-2027 Comprehensive Foundation",
      course: 1,
      adminid: 1,
      sortorder: 1,
      year: "2026-2027",
      fees: "65000",
      start_date: "2026-05-15",
      end_date: "2027-01-30",
      faculty: "Shiv Anand, Priya Sharma",
      center_name: "Hauz Khas, New Delhi",
      batch_type: "Classroom / Hybrid",
      seats: "40",
      batch_time: "10:00 AM - 01:00 PM",
      status: 1,
    },
    {
      batchname: "NID-B.Des Studio Test & DAT Prelims",
      course: 6,
      adminid: 1,
      sortorder: 2,
      year: "2026-2027",
      fees: "58000",
      start_date: "2026-06-01",
      end_date: "2027-02-15",
      faculty: "Rahul Verma, Ananya Sen",
      center_name: "South Extension, New Delhi",
      batch_type: "Weekend Batch",
      seats: "35",
      batch_time: "02:00 PM - 06:00 PM",
      status: 1,
    },
    {
      batchname: "UCEED / CEED Design Aptitude Sprint",
      course: 10,
      adminid: 1,
      sortorder: 3,
      year: "2026-2027",
      fees: "52000",
      start_date: "2026-07-10",
      end_date: "2027-01-20",
      faculty: "Ar. Vikram Mehta",
      center_name: "Preet Vihar, Delhi",
      batch_type: "Evening Hybrid",
      seats: "30",
      batch_time: "04:30 PM - 07:30 PM",
      status: 1,
    },
    {
      batchname: "NATA / JEE Paper-2 Architecture Super 30",
      course: 11,
      adminid: 1,
      sortorder: 4,
      year: "2026-2027",
      fees: "48000",
      start_date: "2026-08-01",
      end_date: "2027-04-30",
      faculty: "Ar. Shweta Roy",
      center_name: "Pitampura, Delhi",
      batch_type: "Classroom",
      seats: "30",
      batch_time: "09:00 AM - 12:00 PM",
      status: 1,
    },
    {
      batchname: "NIFT / NID Masterclass - Chennai Centre",
      course: 8,
      adminid: 1,
      sortorder: 5,
      year: "2026-2027",
      fees: "62000",
      start_date: "2026-06-15",
      end_date: "2027-02-28",
      faculty: "Karthik Ramanathan",
      center_name: "Chennai",
      batch_type: "Hybrid",
      seats: "35",
      batch_time: "10:30 AM - 01:30 PM",
      status: 1,
    },
    {
      batchname: "Design Portfolio & Studio Test Crash Course",
      course: 6,
      adminid: 1,
      sortorder: 6,
      year: "2026-2027",
      fees: "35000",
      start_date: "2026-11-01",
      end_date: "2027-03-31",
      faculty: "Shiv Anand",
      center_name: "Hauz Khas, New Delhi",
      batch_type: "Crash Course",
      seats: "25",
      batch_time: "03:00 PM - 06:00 PM",
      status: 1,
    },
  ];

  for (const b of batches) {
    const [exists] = await conn.query("SELECT ID FROM batches WHERE batchname = ?", [b.batchname]);
    if (exists.length === 0) {
      await conn.query(
        `INSERT INTO batches (batchname, course, adminid, sortorder, year, fees, start_date, end_date, faculty, center_name, batch_type, seats, batch_time, status, createdon, sessionid)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), '2026-27')`,
        [b.batchname, b.course, b.adminid, b.sortorder, b.year, b.fees, b.start_date, b.end_date, b.faculty, b.center_name, b.batch_type, b.seats, b.batch_time, b.status]
      );
    }
  }
  console.log(" Batches seeded / verified.");

  // Fetch batch IDs
  const [allBatches] = await conn.query("SELECT ID, batchname FROM batches LIMIT 10");
  const defaultBatchId = allBatches[0]?.ID || 1;

  // 2. Students
  console.log("\n2. Seeding Students...");
  const students = [
    { name: "Aarav Sharma", email: "aarav.sharma@gmail.com", contact: "9811223344", course: "NIFT (B.Des)", total_fee: "65000", paid_amount: "65000", branchid: "1", city: "New Delhi", state: "Delhi" },
    { name: "Diya Patel", email: "diya.patel@gmail.com", contact: "9822334455", course: "NID (B.Des)", total_fee: "58000", paid_amount: "40000", branchid: "4", city: "New Delhi", state: "Delhi" },
    { name: "Rohan Mukherjee", email: "rohan.m@gmail.com", contact: "9833445566", course: "NIFT/NID (B.Des)", total_fee: "62000", paid_amount: "62000", branchid: "1", city: "Kolkata", state: "West Bengal" },
    { name: "Ananya Iyer", email: "ananya.iyer@gmail.com", contact: "9844556677", course: "IIT- CEED (M.Des)", total_fee: "52000", paid_amount: "30000", branchid: "3", city: "Chennai", state: "Tamil Nadu" },
    { name: "Kabir Malhotra", email: "kabir.m@gmail.com", contact: "9855667788", course: "NIFT (B.Des)", total_fee: "65000", paid_amount: "65000", branchid: "5", city: "New Delhi", state: "Delhi" },
    { name: "Sanya Gupta", email: "sanya.gupta@gmail.com", contact: "9866778899", course: "NID (B.Des)", total_fee: "58000", paid_amount: "58000", branchid: "2", city: "New Delhi", state: "Delhi" },
    { name: "Ishaan Verma", email: "ishaan.verma@gmail.com", contact: "9877889900", course: "NIFT (B.Ftech)", total_fee: "55000", paid_amount: "35000", branchid: "1", city: "Noida", state: "Uttar Pradesh" },
    { name: "Meera Nair", email: "meera.nair@gmail.com", contact: "9888990011", course: "NID (M.Des)", total_fee: "60000", paid_amount: "60000", branchid: "3", city: "Chennai", state: "Tamil Nadu" },
    { name: "Aditya Joshi", email: "aditya.joshi@gmail.com", contact: "9899001122", course: "IIT- CEED (M.Des)", total_fee: "52000", paid_amount: "52000", branchid: "4", city: "Gurgaon", state: "Haryana" },
    { name: "Tanvi Saxena", email: "tanvi.s@gmail.com", contact: "9711223344", course: "NIFT (MFM)", total_fee: "50000", paid_amount: "25000", branchid: "2", city: "New Delhi", state: "Delhi" },
    { name: "Vivaan Sen", email: "vivaan.sen@gmail.com", contact: "9722334455", course: "NIFT (B.Des)", total_fee: "65000", paid_amount: "65000", branchid: "1", city: "Faridabad", state: "Haryana" },
    { name: "Rhea Chawla", email: "rhea.chawla@gmail.com", contact: "9733445566", course: "NID (B.Des)", total_fee: "58000", paid_amount: "58000", branchid: "4", city: "New Delhi", state: "Delhi" },
    { name: "Arjun Reddy", email: "arjun.reddy@gmail.com", contact: "9744556677", course: "NIFT/NID (B.Des)", total_fee: "62000", paid_amount: "40000", branchid: "3", city: "Hyderabad", state: "Telangana" },
    { name: "Pooja Hegde", email: "pooja.h@gmail.com", contact: "9755667788", course: "NIFT (B.Des)", total_fee: "65000", paid_amount: "65000", branchid: "3", city: "Bengaluru", state: "Karnataka" },
    { name: "Devansh Rastogi", email: "devansh.r@gmail.com", contact: "9766778899", course: "NID (B.Des)", total_fee: "58000", paid_amount: "30000", branchid: "5", city: "New Delhi", state: "Delhi" },
  ];

  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    const [exists] = await conn.query("SELECT ID FROM students WHERE email = ?", [s.email]);
    if (exists.length === 0) {
      const batchObj = allBatches[i % allBatches.length];
      const netFee = s.total_fee;
      const outstanding = Number(netFee) - Number(s.paid_amount);
      const paymentStatus = outstanding <= 0 ? "Paid" : "Partial";

      const [res] = await conn.query(
        `INSERT INTO students (
          status, adminid, name, email, contact, batchid, batchname, branchid, gender,
          address, state, city, sessionid, createdon, course, total_fee, discount,
          net_fee, paid_amount, payment_mode, admission_date, paymentstatus, student_id
        ) VALUES (
          1, '1', ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, '2026-27', NOW(), ?, ?, '0',
          ?, ?, 'Online Transfer', CURDATE() - INTERVAL ? DAY, ?, ?
        )`,
        [
          s.name, s.email, s.contact, String(batchObj.ID), batchObj.batchname, s.branchid, i % 2 === 0 ? "Male" : "Female",
          `${10 + i}, Pahal Design Enclave`, s.state, s.city, s.course, s.total_fee,
          netFee, s.paid_amount, i * 2, paymentStatus, `PAHAL-2026-${1000 + i}`
        ]
      );

      const insertedStudentId = res.insertId;

      // Seed student payment record
      await conn.query(
        `INSERT INTO student_payments (student_id, student_name, receipt_no, amount, payment_mode, transaction_id, payment_date, status)
         VALUES (?, ?, ?, ?, 'Online UPI / NEFT', ?, CURDATE() - INTERVAL ? DAY, 'Success')`,
        [String(insertedStudentId), s.name, `REC_PAHAL_${100000 + i}`, s.paid_amount, `TXN_PAHAL_${100000 + i}`, i * 2]
      );

      // Seed outstanding fee if remaining
      if (outstanding > 0) {
        await conn.query(
          `INSERT INTO outstanding_fee (adminid, student_id, total_fee, paid_amount, transaction_date)
           VALUES ('1', ?, ?, ?, NOW())`,
          [String(insertedStudentId), netFee, s.paid_amount]
        );
      }
    }
  }
  console.log(" Students and payment records seeded / verified.");

  // 3. Online Classes
  console.log("\n3. Seeding Online Classes...");
  const classes = [
    { classname: "NID Studio Test: 3D Material Manipulation & Clay Modeling", startdate: "2026-10-27", starttime: "10:30 AM", endtime: "12:30 PM", faculty: "Ms. Priya Sharma", classlink: "https://meet.google.com/pahal-nid-live", classstatus: "Live", status: 1 },
    { classname: "UCEED Perspective Drawing & Complex Light Shadows", startdate: "2026-10-27", starttime: "02:00 PM", endtime: "03:30 PM", faculty: "Ar. Rahul Verma", classlink: "https://meet.google.com/pahal-uceed-persp", classstatus: "Upcoming", status: 1 },
    { classname: "NIFT Creative Ability: Color Moodboard & Poster Design", startdate: "2026-10-27", starttime: "04:30 PM", endtime: "06:00 PM", faculty: "Prof. Ananya Sen", classlink: "https://meet.google.com/pahal-nift-color", classstatus: "Upcoming", status: 1 },
    { classname: "NATA Architectural Awareness & 2D-3D Transformation", startdate: "2026-10-28", starttime: "11:00 AM", endtime: "12:30 PM", faculty: "Ar. Vikram Mehta", classlink: "https://meet.google.com/pahal-nata-arch", classstatus: "Upcoming", status: 1 },
    { classname: "General Ability: Quantitative Aptitude & Speed Math Masterclass", startdate: "2026-10-28", starttime: "03:00 PM", endtime: "04:30 PM", faculty: "Er. Amit Kumar", classlink: "https://meet.google.com/pahal-gat-math", classstatus: "Upcoming", status: 1 },
  ];

  for (const c of classes) {
    const [exists] = await conn.query("SELECT ID FROM online_classes WHERE classname = ?", [c.classname]);
    if (exists.length === 0) {
      await conn.query(
        `INSERT INTO online_classes (classname, batchlist, startdate, starttime, endtime, classlink, classstatus, faculty, status, adminid, sessionid, createdon)
         VALUES (?, '1,2,3', ?, ?, ?, ?, ?, ?, ?, '1', '2026-27', NOW())`,
        [c.classname, c.startdate, c.starttime, c.endtime, c.classlink, c.classstatus, c.faculty, c.status]
      );
    }
  }
  console.log(" Online classes seeded / verified.");

  // 4. LMS Lessons & Lectures
  console.log("\n4. Seeding LMS Lessons...");
  const lessons = [
    { title: "Introduction to Perspective Drawing & 2-Point Perspectives", subject_id: 1, duration: "48 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Mastering horizon lines, vanishing points, eye levels, and street views." },
    { title: "NID DAT Prelims: Human Figures & Rapid Pose Sketching", subject_id: 1, duration: "62 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Proportions of male and female bodies, dynamic postures, and gestural sketching." },
    { title: "Color Theory: Wheel, Contrast, Harmony, and Psychological Impact", subject_id: 1, duration: "55 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Primary, secondary, and complementary palettes in design layouts." },
    { title: "GAT Quantitative Aptitude: Ratio, Proportion, & Percentages", subject_id: 2, duration: "50 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Shortcuts and quick formulas tailored for NIFT GAT and UCEED Part-A." },
    { title: "Logical & Analytical Reasoning: Venn Diagrams & Syllogisms", subject_id: 2, duration: "42 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Pattern completion, folding nets, and non-verbal reasoning." },
    { title: "Architecture Drawing: NATA Orthographic Projection & Plan Views", subject_id: 3, duration: "70 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Top, front, and side views with precise scale and dimensions." },
    { title: "Studio Test Masterclass: Wire, Clay, and Corrugated Paper Model Making", subject_id: 4, duration: "80 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Hands-on material exploration under 2-hour exam pressure." },
    { title: "Design Portfolio Curation: Layouts, Typography, & Storytelling", subject_id: 4, duration: "60 Mins", video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "How to showcase your best 10-15 works for top design interviewers." },
  ];

  for (const l of lessons) {
    const [exists] = await conn.query("SELECT id FROM lms_lessons WHERE title = ?", [l.title]);
    if (exists.length === 0) {
      await conn.query(
        `INSERT INTO lms_lessons (title, subject_id, duration, video_type, video_url, description, status, created_by)
         VALUES (?, ?, ?, 'youtube', ?, ?, 'Published', 'Shiv Anand')`,
        [l.title, l.subject_id, l.duration, l.video_url, l.description]
      );
    }
  }
  console.log(" LMS lessons seeded / verified.");

  // 5. LMS Study Materials & Notes
  console.log("\n5. Seeding LMS Study Materials...");
  const materials = [
    { title: "NID DAT Prelims 10-Year Solved Question Papers (2014-2024)", subject_id: 1, category: "Question Paper", file_size: "14.2 MB", file_type: "pdf" },
    { title: "Human Anatomy & Rapid Gesture Sketching Handbook", subject_id: 1, category: "E-Book", file_size: "8.5 MB", file_type: "pdf" },
    { title: "Color Theory & Creative Composition Visual Reference Guide", subject_id: 1, category: "Notes", file_size: "5.1 MB", file_type: "pdf" },
    { title: "NIFT GAT Comprehensive Formula Sheet & Shortcut Handbook", subject_id: 2, category: "Notes", file_size: "3.8 MB", file_type: "pdf" },
    { title: "Vocabulary & Idiom Builder for NIFT English Section", subject_id: 2, category: "Reference", file_size: "2.4 MB", file_type: "pdf" },
    { title: "Architecture Awareness & Famous World Landmarks compendium", subject_id: 3, category: "Notes", file_size: "12.0 MB", file_type: "pdf" },
    { title: "NATA 2026 Official Syllabus & Step-by-Step Drawing Guide", subject_id: 3, category: "Syllabus", file_size: "1.9 MB", file_type: "pdf" },
    { title: "NID Studio Test Model Making Material Techniques & Checklist", subject_id: 4, category: "Notes", file_size: "6.7 MB", file_type: "pdf" },
  ];

  for (const m of materials) {
    const [exists] = await conn.query("SELECT id FROM lms_materials WHERE title = ?", [m.title]);
    if (exists.length === 0) {
      await conn.query(
        `INSERT INTO lms_materials (title, subject_id, category, file_url, file_name, file_size, file_type, description, status, created_by)
         VALUES (?, ?, ?, 'https://apibc.pahaldesign.com/uploads/materials/sample.pdf', 'handbook.pdf', ?, ?, 'Official Pahal Design study material.', 'Published', 'Faculty Team')`,
        [m.title, m.subject_id, m.category, m.file_size, m.file_type]
      );
    }
  }
  console.log(" LMS study materials seeded / verified.");

  // 6. LMS Assignments & Submissions
  console.log("\n6. Seeding LMS Assignments...");
  const assignments = [
    { title: "2-Point Perspective: A Crowded Indian Marketplace", subject_id: 1, total_marks: 50, days_due: 7, desc: "Draw a dynamic eye-level perspective of a bustling Sunday market with at least 5 people in action." },
    { title: "Design a Stamp & Postal Cover for National Handloom Day", subject_id: 1, total_marks: 30, days_due: 5, desc: "Create an intricate postage stamp illustrating Indian weaving heritage with a fitting slogan." },
    { title: "Product Redesign: An Ergonomic Tea Strainer for Senior Citizens", subject_id: 1, total_marks: 40, days_due: 10, desc: "Provide 3 concept sketches, explain material selection, and render the final concept." },
    { title: "GAT Quantitative Speed Drill: 50 Questions in 45 Minutes", subject_id: 2, total_marks: 50, days_due: 3, desc: "Complete Section A and upload your rough solution sheets." },
    { title: "Architectural Memory Drawing: Inside of a Metro Station", subject_id: 3, total_marks: 50, days_due: 8, desc: "Render appropriate scale, ticket counters, turnstiles, passengers, and directional signage." },
    { title: "Creative Model Making: Shelter for an Origami Bird", subject_id: 4, total_marks: 40, days_due: 6, desc: "Using only corrugated cardboard and twine, construct a 6x6x6 inch self-standing structure." },
  ];

  for (const a of assignments) {
    const [exists] = await conn.query("SELECT id FROM lms_assignments WHERE title = ?", [a.title]);
    if (exists.length === 0) {
      const [res] = await conn.query(
        `INSERT INTO lms_assignments (title, subject_id, description, total_marks, due_date, status, created_by)
         VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY), 'Active', 'Shiv Anand')`,
        [a.title, a.subject_id, a.desc, a.total_marks, a.days_due]
      );

      const assignmentId = res.insertId;

      // Seed 2 submissions for each assignment
      await conn.query(
        `INSERT INTO lms_submissions (assignment_id, student_id, student_name, student_email, submission_text, marks_awarded, feedback, status, submitted_at, graded_at, graded_by)
         VALUES
         (?, 1, 'Aarav Sharma', 'aarav.sharma@gmail.com', 'Completed the perspective drawing with detailed cross-hatching.', 46.50, 'Excellent vanishing point precision and human scale!', 'Graded', DATE_SUB(NOW(), INTERVAL 2 DAY), NOW(), 'Shiv Anand'),
         (?, 2, 'Diya Patel', 'diya.patel@gmail.com', 'Here is my assignment submission.', NULL, NULL, 'Submitted', DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, NULL)`,
        [assignmentId, assignmentId]
      );
    }
  }
  console.log(" LMS assignments and submissions seeded / verified.");

  // 7. LMS Quizzes & Quiz Questions
  console.log("\n7. Seeding LMS Quizzes...");
  const quizzes = [
    { title: "NID DAT Prelims: Design History, Principles & Visual Thinking", subject_id: 1, total_marks: 30, duration: 30, pass_marks: 18 },
    { title: "Color Theory & Optical Illusion Mastery Quiz", subject_id: 1, total_marks: 20, duration: 20, pass_marks: 12 },
    { title: "General Ability Test: Vocabulary & Analytical Skills Mock", subject_id: 2, total_marks: 25, duration: 25, pass_marks: 15 },
  ];

  for (const q of quizzes) {
    const [exists] = await conn.query("SELECT id FROM lms_quizzes WHERE title = ?", [q.title]);
    if (exists.length === 0) {
      const [res] = await conn.query(
        `INSERT INTO lms_quizzes (title, subject_id, total_marks, duration_minutes, passing_marks, status, created_by)
         VALUES (?, ?, ?, ?, ?, 'Published', 'Pahal Examination Cell')`,
        [q.title, q.subject_id, q.total_marks, q.duration, q.pass_marks]
      );

      const quizId = res.insertId;

      // Seed 3 questions matching options_json & correct_answer schema
      await conn.query(
        `INSERT INTO lms_quiz_questions (quiz_id, question_text, question_type, options_json, correct_answer, marks, explanation, sort_order)
         VALUES
         (?, 'Which Bauhaus master is renowned for the Basic Design Course and color interaction theory?', 'mcq', ?, 'Johannes Itten', 4, 'Johannes Itten formulated the preliminary course at Bauhaus focusing on color contrast and texture.', 1),
         (?, 'In 3-point perspective, what do the three vanishing points represent?', 'mcq', ?, 'Left Horizon, Right Horizon, and Zenith/Nadir', 4, 'The third vanishing point lies either above (zenith) or below (nadir) the horizon line to show height/depth.', 2),
         (?, 'Which color model is subtractive and used primarily for commercial physical printing?', 'mcq', ?, 'CMYK', 4, 'CMYK stands for Cyan, Magenta, Yellow, Key (Black) and works by subtracting light reflected from paper.', 3)`,
        [
          quizId, JSON.stringify(["Walter Gropius", "Johannes Itten", "Paul Klee", "Mies van der Rohe"]),
          quizId, JSON.stringify(["Length, Breadth, and Light Source", "Left Horizon, Right Horizon, and Zenith/Nadir", "Foreground, Midground, and Background", "Hue, Value, and Chroma"]),
          quizId, JSON.stringify(["RGB", "CMYK", "HSB", "Pantone Hex"])
        ]
      );
    }
  }
  console.log(" LMS quizzes and questions seeded / verified.");

  // 8. LMS Announcements
  console.log("\n8. Seeding Announcements...");
  const announcements = [
    { title: "NID DAT 2027 All-India Mock Test Series Begins Next Week", message: "All enrolled classroom and hybrid students must register their exam slots through the LMS test series section before Friday.", priority: "Urgent", target: "All" },
    { title: "Special Masterclass on Portfolio Curation by NID Alumnus", message: "Join us this Saturday at 4 PM for an exclusive session with senior UX Designer and NID alumnus Mr. Rohit Mehta.", priority: "High", target: "Students" },
    { title: "Library & Material Workshop Extended Hours for Hauz Khas Campus", message: "In view of upcoming studio test preparations, the design library and model-making lab will remain open until 8:00 PM daily.", priority: "Medium", target: "Students" },
    { title: "National Design Scholarship Test (NDST) Result Declaration", message: "Scholarship test evaluation is complete. Merit discount certificates have been credited to eligible student profiles.", priority: "High", target: "All" },
  ];

  for (const a of announcements) {
    const [exists] = await conn.query("SELECT id FROM lms_announcements WHERE title = ?", [a.title]);
    if (exists.length === 0) {
      await conn.query(
        `INSERT INTO lms_announcements (title, message, priority, target_role, created_by)
         VALUES (?, ?, ?, ?, 'Administration')`,
        [a.title, a.message, a.priority, a.target]
      );
    }
  }
  console.log(" LMS announcements seeded / verified.");

  // 9. LMS Attendance Records
  console.log("\n9. Seeding Attendance Records...");
  const [attCount] = await conn.query("SELECT COUNT(*) as cnt FROM lms_attendance");
  if (attCount[0].cnt === 0) {
    const [studs] = await conn.query("SELECT ID, name FROM students LIMIT 10");
    for (let day = 1; day <= 5; day++) {
      for (const st of studs) {
        const statuses = ["Present", "Present", "Present", "Present", "Late", "Absent"];
        const randStatus = statuses[Math.floor(Math.random() * statuses.length)];
        await conn.query(
          `INSERT INTO lms_attendance (batch_id, class_date, student_id, student_name, status, marked_by)
           VALUES (?, CURDATE() - INTERVAL ? DAY, ?, ?, ?, 'Priya Sharma')`,
          [defaultBatchId, day, st.ID, st.name, randStatus]
        );
      }
    }
    console.log(" Seeded 50 attendance logs.");
  } else {
    console.log(" Attendance records already present.");
  }

  // 10. LMS Test Series (Exams, Subjects, Classifications, Papers)
  console.log("\n10. Seeding Test Series Exams & Papers...");
  const exams = [
    { name: "NIFT Entrance Examination (B.Des / M.Des)", slug: "nift-entrance", desc: "National Institute of Fashion Technology Entrance Examination Papers" },
    { name: "NID Design Aptitude Test (DAT)", slug: "nid-dat", desc: "National Institute of Design DAT Prelims & Mains Test Papers" },
    { name: "UCEED / CEED Examination", slug: "uceed-ceed", desc: "IIT Undergraduate & Common Entrance Examination for Design" },
    { name: "NATA Architecture Aptitude Examination", slug: "nata-architecture", desc: "National Aptitude Test in Architecture Mock Series" },
  ];

  for (let eIdx = 0; eIdx < exams.length; eIdx++) {
    const ex = exams[eIdx];
    let examId;
    const [existingExam] = await conn.query("SELECT id FROM lms_test_exams WHERE slug = ?", [ex.slug]);
    if (existingExam.length === 0) {
      const [res] = await conn.query(
        `INSERT INTO lms_test_exams (name, slug, description, upcoming, sort_order, status)
         VALUES (?, ?, ?, 1, ?, 'Published')`,
        [ex.name, ex.slug, ex.desc, eIdx + 1]
      );
      examId = res.insertId;
    } else {
      examId = existingExam[0].id;
    }

    // Add subject
    let subjectId;
    const [existingSub] = await conn.query("SELECT id FROM lms_test_subjects WHERE exam_id = ? LIMIT 1", [examId]);
    if (existingSub.length === 0) {
      const [subRes] = await conn.query(
        `INSERT INTO lms_test_subjects (exam_id, name, description, sort_order, status)
         VALUES (?, 'Creative Ability Test (CAT)', 'Comprehensive design, sketching, composition tests', 1, 'Published')`,
        [examId]
      );
      subjectId = subRes.insertId;
    } else {
      subjectId = existingSub[0].id;
    }

    // Add classification
    let classId;
    const [existingClass] = await conn.query("SELECT id FROM lms_test_classifications WHERE exam_id = ? LIMIT 1", [examId]);
    if (existingClass.length === 0) {
      const [classRes] = await conn.query(
        `INSERT INTO lms_test_classifications (exam_id, subject_id, name, year, sort_order, status)
         VALUES (?, ?, 'Full Length Mock Tests', 2026, 1, 'Published')`,
        [examId, subjectId]
      );
      classId = classRes.insertId;
    } else {
      classId = existingClass[0].id;
    }

    // Add test papers
    const [existingPapers] = await conn.query("SELECT id FROM lms_test_papers WHERE exam_id = ?", [examId]);
    if (existingPapers.length === 0) {
      await conn.query(
        `INSERT INTO lms_test_papers (exam_id, subject_id, classification_id, title, paper_format, paper_scope, year, total_questions, duration_minutes, total_marks, passing_marks, difficulty, status, created_by)
         VALUES
         (?, ?, ?, '${ex.name} - Full All India Mock Test 01', 'Hybrid', 'Full', 2026, 45, 180, 100, 50, 'Moderate', 'Published', 'Examination Cell'),
         (?, ?, ?, '${ex.name} - Speed & Accuracy Sectional Mock 02', 'MCQ', 'Sectional', 2026, 30, 60, 60, 30, 'Hard', 'Published', 'Examination Cell')`,
        [examId, subjectId, classId, examId, subjectId, classId]
      );
    }
  }
  console.log(" Test series exams, classifications, and mock papers seeded / verified.");

  // Summary counts
  console.log("\n========================================================");
  console.log("   CURRENT LMS TABLE POPULATION SUMMARY                 ");
  console.log("========================================================");
  const tables = [
    "students", "batches", "course", "branches", "online_classes",
    "lms_lessons", "lms_materials", "lms_assignments", "lms_submissions",
    "lms_quizzes", "lms_quiz_questions", "lms_attendance", "lms_announcements",
    "student_payments", "outstanding_fee", "lms_test_exams", "lms_test_papers"
  ];
  for (const t of tables) {
    const [[{ cnt }]] = await conn.query(`SELECT COUNT(*) as cnt FROM \`${t}\``);
    console.log(` - ${t.padEnd(25)}: ${String(cnt).padStart(5)} records`);
  }
  console.log("========================================================\n");

  process.exit(0);
}

seedDatabase().catch((err) => {
  console.error("Seeding Error:", err);
  process.exit(1);
});
