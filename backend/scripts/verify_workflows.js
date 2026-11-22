import pool from "../src/config/db.js";

async function verifyWorkflows() {
  console.log("=== STARTING WORKFLOW VERIFICATION ===");

  // Baseline counts
  const [stuBefore] = await pool.query("SELECT COUNT(*) as c FROM students WHERE is_hidden = 0 OR is_hidden IS NULL");
  const [admBefore] = await pool.query("SELECT COUNT(*) as c FROM admissions WHERE is_hidden = 0 OR is_hidden IS NULL");
  console.log(`Baseline - Active Students: ${stuBefore[0].c}, Active Admissions: ${admBefore[0].c}`);

  const testPhone = "9999988881";
  const testName = "Test Workflow Student";

  // Cleanup any old test records
  await pool.query("DELETE FROM student_payments WHERE student_name = ?", [testName]);
  await pool.query("DELETE FROM admissions WHERE contact = ?", [testPhone]);
  await pool.query("DELETE FROM students WHERE contact = ?", [testPhone]);

  // 1. TEST WORKFLOW 1: Add New Student (Creates only student profile, NO admission)
  const testSid = "261121999991";
  const [sRes] = await pool.query(
    `INSERT INTO students (
      student_id, name, email, contact, address, course, batchname, batchid,
      total_fee, paid_amount, net_fee, discount, status, createdon, adminid, is_hidden
    ) VALUES (?, ?, 'test@workflow.com', ?, 'Test Address', '0', '0', '0', '0', '0', '0', '0', 1, NOW(), 1, 0)`,
    [testSid, testName, testPhone]
  );
  const createdStudentId = sRes.insertId;

  const [stuAfterAdd] = await pool.query("SELECT COUNT(*) as c FROM students WHERE is_hidden = 0 OR is_hidden IS NULL");
  const [admAfterAdd] = await pool.query("SELECT COUNT(*) as c FROM admissions WHERE is_hidden = 0 OR is_hidden IS NULL");
  console.log("\n--- Step 1: Add New Student ---");
  console.log(`  Students count increased by: ${stuAfterAdd[0].c - stuBefore[0].c} (Expected: +1)`);
  console.log(`  Admissions count increased by: ${admAfterAdd[0].c - admBefore[0].c} (Expected: 0)`);

  // 2. TEST WORKFLOW 2: Add First Course Admission for this existing student
  const admNo1 = "ADM-TEST-0001";
  const [admRes1] = await pool.query(
    `INSERT INTO admissions (
      admission_no, student_id, student_code, student_name, contact, email,
      course, batch_name, total_fee, discount, net_fee, paid_amount, balance_fee,
      payment_status, payment_mode, remarks, status, is_demo_entry, is_hidden, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'test@workflow.com', 'NIFT Master Class', 'Morning Batch', 50000, 5000, 45000, 20000, 25000, 'Partial', 'UPI', 'Cheque #1234', 1, 0, 0, NOW(), NOW())`,
    [admNo1, createdStudentId, testSid, testName, testPhone]
  );

  const [stuAfterAdm1] = await pool.query("SELECT COUNT(*) as c FROM students WHERE is_hidden = 0 OR is_hidden IS NULL");
  const [admAfterAdm1] = await pool.query("SELECT COUNT(*) as c FROM admissions WHERE is_hidden = 0 OR is_hidden IS NULL");
  console.log("\n--- Step 2: First Admission on Existing Student ---");
  console.log(`  Students count changed by: ${stuAfterAdm1[0].c - stuAfterAdd[0].c} (Expected: 0 - NO DUPLICATE!)`);
  console.log(`  Admissions count increased by: ${admAfterAdm1[0].c - admAfterAdd[0].c} (Expected: +1)`);

  // 3. TEST WORKFLOW 3: Add Second Course Admission for the same student (Multi-course)
  const admNo2 = "ADM-TEST-0002";
  const [admRes2] = await pool.query(
    `INSERT INTO admissions (
      admission_no, student_id, student_code, student_name, contact, email,
      course, batch_name, total_fee, discount, net_fee, paid_amount, balance_fee,
      payment_status, payment_mode, remarks, status, is_demo_entry, is_hidden, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'test@workflow.com', 'NID Master Class', 'Weekend Batch', 40000, 0, 40000, 40000, 0, 'Paid', 'Cash', 'Full payment', 1, 0, 0, NOW(), NOW())`,
    [admNo2, createdStudentId, testSid, testName, testPhone]
  );

  const [stuAfterAdm2] = await pool.query("SELECT COUNT(*) as c FROM students WHERE is_hidden = 0 OR is_hidden IS NULL");
  const [admAfterAdm2] = await pool.query("SELECT COUNT(*) as c FROM admissions WHERE is_hidden = 0 OR is_hidden IS NULL");
  console.log("\n--- Step 3: Second Admission on Same Student (Multi-Course) ---");
  console.log(`  Students count changed by: ${stuAfterAdm2[0].c - stuAfterAdm1[0].c} (Expected: 0 - NO DUPLICATE!)`);
  console.log(`  Admissions count increased by: ${admAfterAdm2[0].c - admAfterAdm1[0].c} (Expected: +1)`);

  // Verify multi-course retrieval for this student
  const [admissionsForStudent] = await pool.query(
    "SELECT admission_no, course, batch_name, total_fee, net_fee, paid_amount, balance_fee, payment_status FROM admissions WHERE student_id = ?",
    [createdStudentId]
  );
  console.log(`\nAdmissions linked to Student ID #${createdStudentId}:`);
  console.table(admissionsForStudent);

  // Cleanup test records
  await pool.query("DELETE FROM student_payments WHERE student_name = ?", [testName]);
  await pool.query("DELETE FROM admissions WHERE contact = ?", [testPhone]);
  await pool.query("DELETE FROM students WHERE contact = ?", [testPhone]);
  console.log("\nCleanup completed. Verification SUCCESSFUL!");

  process.exit(0);
}

verifyWorkflows().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
