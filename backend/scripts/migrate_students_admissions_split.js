import { pool } from "../src/config/db.js";

// Demo/Dummy Student IDs identified as test data (totaling the ₹82,000 unverified difference)
const DEMO_TEST_STUDENT_IDS = [8, 9, 10, 22, 44];

async function runMigration() {
  const conn = await pool.getConnection();
  console.log("Starting Migration: Separation of Students and Admissions...");

  try {
    await conn.query("START TRANSACTION");

    // 1. Create admissions table
    console.log("1. Creating admissions table (if not exists)...");
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`admissions\` (
        \`id\` INT(11) NOT NULL AUTO_INCREMENT,
        \`admission_no\` VARCHAR(50) DEFAULT NULL,
        \`student_id\` INT(11) NOT NULL,
        \`student_code\` VARCHAR(100) DEFAULT NULL,
        \`student_name\` VARCHAR(255) DEFAULT NULL,
        \`contact\` VARCHAR(50) DEFAULT NULL,
        \`email\` VARCHAR(150) DEFAULT NULL,
        \`course_id\` INT(11) DEFAULT NULL,
        \`course\` VARCHAR(255) DEFAULT NULL,
        \`batch_id\` INT(11) DEFAULT NULL,
        \`batch_name\` VARCHAR(255) DEFAULT NULL,
        \`branch_id\` INT(11) DEFAULT NULL,
        \`branch_name\` VARCHAR(255) DEFAULT NULL,
        \`admission_date\` DATE DEFAULT NULL,
        \`admission_type\` VARCHAR(50) DEFAULT 'Regular',
        \`academic_year\` VARCHAR(50) DEFAULT '2026-27',
        \`total_fee\` DECIMAL(10,2) DEFAULT 0.00,
        \`additional_charges\` DECIMAL(10,2) DEFAULT 0.00,
        \`discount\` DECIMAL(10,2) DEFAULT 0.00,
        \`discount_reason\` VARCHAR(255) DEFAULT NULL,
        \`net_fee\` DECIMAL(10,2) DEFAULT 0.00,
        \`paid_amount\` DECIMAL(10,2) DEFAULT 0.00,
        \`balance_fee\` DECIMAL(10,2) DEFAULT 0.00,
        \`payment_status\` VARCHAR(20) DEFAULT 'Unpaid',
        \`payment_mode\` VARCHAR(50) DEFAULT 'Cash',
        \`counselor_id\` INT(11) DEFAULT NULL,
        \`remarks\` TEXT DEFAULT NULL,
        \`is_demo_entry\` TINYINT(1) DEFAULT 0,
        \`status\` TINYINT(1) DEFAULT 1,
        \`is_hidden\` TINYINT(1) DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`idx_adm_no\` (\`admission_no\`),
        KEY \`idx_adm_student_id\` (\`student_id\`),
        KEY \`idx_adm_student_code\` (\`student_code\`),
        KEY \`idx_adm_course\` (\`course\`),
        KEY \`idx_adm_batch\` (\`batch_name\`),
        KEY \`idx_adm_date\` (\`admission_date\`),
        KEY \`idx_adm_demo\` (\`is_demo_entry\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Add admission_id column to student_payments if missing
    console.log("2. Checking student_payments for admission_id column...");
    const [spCols] = await conn.query("SHOW COLUMNS FROM student_payments LIKE 'admission_id'");
    if (spCols.length === 0) {
      await conn.query(`
        ALTER TABLE \`student_payments\` 
        ADD COLUMN \`admission_id\` INT(11) NULL DEFAULT NULL AFTER \`student_id\`,
        ADD KEY \`idx_sp_admission_id\` (\`admission_id\`);
      `);
      console.log("   Added admission_id column to student_payments.");
    }

    // 3. Create migration_payment_review table for ambiguous transactions
    console.log("3. Creating migration_payment_review table...");
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`migration_payment_review\` (
        \`id\` INT(11) NOT NULL AUTO_INCREMENT,
        \`payment_id\` INT(11) NOT NULL,
        \`student_id\` INT(11) NOT NULL,
        \`amount\` DECIMAL(10,2) NOT NULL,
        \`receipt_no\` VARCHAR(50) DEFAULT NULL,
        \`payment_date\` DATE DEFAULT NULL,
        \`reason\` VARCHAR(255) DEFAULT 'Ambiguous Course Association',
        \`status\` VARCHAR(50) DEFAULT 'PENDING_REVIEW',
        \`resolved_admission_id\` INT(11) DEFAULT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 4. Migrate student course records into admissions
    console.log("4. Migrating course admissions from students table...");
    const [allStudents] = await conn.query("SELECT * FROM students ORDER BY ID ASC");
    console.log(`   Found ${allStudents.length} student records to process.`);

    let migratedAdmissionsCount = 0;
    const studentIdToAdmissionIdMap = new Map();

    for (const s of allStudents) {
      // Determine if this row has an admission
      const courseName = (s.course || "").trim();
      const hasCourse = courseName !== "" && courseName !== "0" && courseName.toLowerCase() !== "general design";
      
      const totFee = parseFloat(s.total_fee) || 0;
      const addChg = parseFloat(s.additional_charges) || 0;
      const disc = parseFloat(s.discount) || 0;
      const calcNet = Math.max(0, totFee + addChg - disc);
      const paid = parseFloat(s.paid_amount) || 0;
      const bal = Math.max(0, calcNet - paid);
      const pStatus = bal === 0 && paid > 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";

      // Check if flagged as test/demo entry
      const isDemo = DEMO_TEST_STUDENT_IDS.includes(Number(s.ID)) ? 1 : 0;

      // Format admission date
      let admDate = s.admission_date || s.date;
      if (admDate && admDate.includes("-") && admDate.split("-")[0].length === 2) {
        const [d, m, y] = admDate.split("-");
        admDate = `${y}-${m}-${d}`;
      } else if (!admDate || isNaN(new Date(admDate).getTime())) {
        admDate = new Date().toISOString().slice(0, 10);
      }

      const admNo = `ADM-2026-${String(s.ID).padStart(5, "0")}`;

      // Check if admission already migrated for this exact student row
      const [existingAdm] = await conn.query("SELECT id FROM admissions WHERE student_id = ? AND course = ? LIMIT 1", [
        s.ID,
        courseName || "General",
      ]);

      let admissionId;
      if (existingAdm.length === 0) {
        const [insertRes] = await conn.query(
          `INSERT INTO admissions (
            admission_no, student_id, student_code, student_name, contact, email,
            course_id, course, batch_id, batch_name, branch_id, admission_date,
            admission_type, academic_year, total_fee, additional_charges, discount,
            discount_reason, net_fee, paid_amount, balance_fee, payment_status,
            payment_mode, counselor_id, remarks, is_demo_entry, status, is_hidden
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            admNo,
            s.ID,
            s.student_id || `#${s.ID}`,
            s.name || "Student",
            s.contact || "",
            s.email || "",
            null,
            courseName || "Open Enrolment",
            Number(s.batchid) || null,
            s.batchname || "General",
            Number(s.branchid) || null,
            admDate,
            s.admission_type || "Regular",
            s.sessionid && s.sessionid.length <= 9 ? s.sessionid : "2026-27",
            totFee,
            addChg,
            disc,
            s.discount_reason || null,
            calcNet,
            paid,
            bal,
            pStatus,
            s.payment_mode || "Cash",
            Number(s.counselor_id) || null,
            s.remarks || null,
            isDemo,
            s.status !== undefined && s.status !== null ? Number(s.status) : 1,
            s.is_hidden || 0,
          ]
        );
        admissionId = insertRes.insertId;
        migratedAdmissionsCount++;
      } else {
        admissionId = existingAdm[0].id;
      }

      studentIdToAdmissionIdMap.set(Number(s.ID), admissionId);
    }

    console.log(`   Migrated ${migratedAdmissionsCount} admissions records into admissions table.`);

    // 5. Link genuine payments to corresponding admission_id
    console.log("5. Linking genuine payments to corresponding admissions...");
    const [payments] = await conn.query("SELECT * FROM student_payments");
    let linkedCount = 0;
    let ambiguousCount = 0;

    for (const p of payments) {
      const targetAdmissionId = studentIdToAdmissionIdMap.get(Number(p.student_id));
      if (targetAdmissionId) {
        await conn.query("UPDATE student_payments SET admission_id = ? WHERE id = ?", [targetAdmissionId, p.id]);
        linkedCount++;
      } else {
        // Flag for review
        await conn.query(
          "INSERT INTO migration_payment_review (payment_id, student_id, amount, receipt_no, payment_date, reason) VALUES (?, ?, ?, ?, ?, ?)",
          [p.id, p.student_id, p.amount, p.receipt_no, p.payment_date, "No direct matching admission found"]
        );
        ambiguousCount++;
      }
    }
    console.log(`   Linked ${linkedCount} payments directly to admissions.`);
    if (ambiguousCount > 0) {
      console.log(`   Flagged ${ambiguousCount} payments in migration_payment_review queue.`);
    }

    // 6. Reconciliation Verification Checks
    console.log("6. Running reconciliation verification checks...");
    const [[admStats]] = await conn.query(`
      SELECT 
        COUNT(*) as totalCount,
        SUM(CASE WHEN is_demo_entry = 0 THEN total_fee ELSE 0 END) as genuineTotalFee,
        SUM(CASE WHEN is_demo_entry = 0 THEN paid_amount ELSE 0 END) as genuinePaidAmount,
        SUM(CASE WHEN is_demo_entry = 1 THEN total_fee ELSE 0 END) as demoTotalFee,
        SUM(CASE WHEN is_demo_entry = 1 THEN paid_amount ELSE 0 END) as demoPaidAmount,
        SUM(total_fee) as allTotalFee,
        SUM(paid_amount) as allPaidAmount
      FROM admissions
    `);

    const [[spStats]] = await conn.query("SELECT COUNT(*) as pCount, SUM(amount) as pSum FROM student_payments");

    console.log("-----------------------------------------------------------------");
    console.log("RECONCILIATION SUMMARY:");
    console.log(`- Total Admissions Created: ${admStats.totalCount}`);
    console.log(`- Gross Fee (All): ₹${Number(admStats.allTotalFee).toLocaleString()}`);
    console.log(`- Gross Paid (All): ₹${Number(admStats.allPaidAmount).toLocaleString()}`);
    console.log(`- Genuine Billed Revenue: ₹${Number(admStats.genuineTotalFee).toLocaleString()}`);
    console.log(`- Genuine Payments In Ledger: ₹${Number(spStats.pSum).toLocaleString()}`);
    console.log(`- Flagged Demo/Test Paid Amount: ₹${Number(admStats.demoPaidAmount).toLocaleString()}`);
    console.log(`- Demo + Genuine Paid Sum: ₹${(Number(spStats.pSum) + Number(admStats.demoPaidAmount)).toLocaleString()}`);
    console.log("-----------------------------------------------------------------");

    // Commit Transaction
    await conn.query("COMMIT");
    console.log("MIGRATION COMPLETED AND COMMITTED SUCCESSFULLY!");
  } catch (err) {
    await conn.query("ROLLBACK");
    console.error("Migration encountered error and rolled back cleanly:", err);
    throw err;
  } finally {
    conn.release();
  }
}

runMigration()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
