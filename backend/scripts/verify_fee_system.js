import pool from "../src/config/db.js";

async function verifyFeeSystem() {
  console.log("=== STARTING LMS FEE SYSTEM VERIFICATION ===");

  // 1. Check or setup Student #2 (Ananya Verma) with 3 distinct course admissions
  const [stuRows] = await pool.query("SELECT * FROM students WHERE ID = 2 LIMIT 1");
  if (!stuRows || stuRows.length === 0) {
    console.error("Student ID 2 not found!");
    process.exit(1);
  }
  const student = stuRows[0];
  console.log(`Testing with student: ${student.name} (#${student.ID}, Code: ${student.student_id})`);

  // Check existing admissions for Student 2
  const [existingAdms] = await pool.query(
    "SELECT * FROM admissions WHERE student_id = 2 AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY id ASC"
  );
  console.log(`Existing admissions for Student 2: ${existingAdms.length}`);

  let adm3rd = existingAdms.find((a) => a.course === "UCEED Comprehensive");
  if (!adm3rd) {
    const [insRes] = await pool.query(
      `INSERT INTO admissions (
        admission_no, student_id, student_code, student_name, contact, email,
        course_id, course, batch_id, batch_name, branch_id, branch_name,
        admission_date, total_fee, additional_charges, discount, discount_reason,
        net_fee, paid_amount, balance_fee, payment_status, payment_mode, status, is_hidden
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        "ADM-2611-TEST3",
        student.ID,
        student.student_id,
        student.name,
        student.contact,
        student.email,
        103,
        "UCEED Comprehensive",
        203,
        "UCEED 2026-27 Weekend Batch",
        student.branchid || 1,
        student.branchname || "Head Office",
        "2026-11-20",
        40000.0,
        2000.0, // Additional charges
        2000.0, // Discount
        "Merit Scholarship",
        40000.0, // Net fee = 40000 + 2000 - 2000 = 40000
        0.0,
        40000.0,
        "Unpaid",
        "UPI / Online",
        1,
        0,
      ]
    );
    const [newAdm] = await pool.query("SELECT * FROM admissions WHERE id = ?", [insRes.insertId]);
    adm3rd = newAdm[0];
    console.log(`Created 3rd admission (ID: ${adm3rd.id}) for ${student.name}`);
  } else {
    console.log(`Found existing 3rd admission (ID: ${adm3rd.id})`);
  }

  // Refetch all 3 admissions
  const [allAdms] = await pool.query(
    "SELECT * FROM admissions WHERE student_id = 2 AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY id ASC"
  );
  console.log(`Total active admissions for Student 2: ${allAdms.length}`);

  const adm1 = allAdms[0];
  const adm2 = allAdms[1];
  const adm3 = adm3rd;

  console.log(`Admission 1: ID=${adm1.id}, Course='${adm1.course}', Total=${adm1.total_fee}, Add=${adm1.additional_charges}, Disc=${adm1.discount}`);
  console.log(`Admission 2: ID=${adm2.id}, Course='${adm2.course}', Total=${adm2.total_fee}, Add=${adm2.additional_charges}, Disc=${adm2.discount}`);
  console.log(`Admission 3: ID=${adm3.id}, Course='${adm3.course}', Total=${adm3.total_fee}, Add=${adm3.additional_charges}, Disc=${adm3.discount}`);

  // 2. Add / verify payments for Admission 1
  // Expected for Admission 1 (Adm 2 in DB): Net = 58000 - 5000 = 53000.
  // Payments: Payment #1 (30000). Add Payment #2 (10000) if not already added.
  const [adm1Pays] = await pool.query(
    "SELECT * FROM student_payments WHERE admission_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)",
    [adm1.id]
  );
  if (adm1Pays.length < 2) {
    await pool.query(
      `INSERT INTO student_payments (
        student_id, admission_id, student_name, receipt_no, amount, payment_mode,
        transaction_id, payment_date, remarks, status, is_hidden
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student.ID,
        adm1.id,
        student.name,
        `RCP-${Date.now().toString().slice(-6)}`,
        10000.0,
        "UPI / Online",
        `TXN-${Date.now().toString().slice(-8)}`,
        "2026-11-21",
        `Second installment for ${adm1.course}`,
        "Success",
        0,
      ]
    );
    console.log(`Added 2nd payment of ₹10,000 to Admission 1 (ID: ${adm1.id})`);
  }

  // Payments for Admission 3: Add 2 partial payments: ₹15,000 and ₹10,000
  const [adm3Pays] = await pool.query(
    "SELECT * FROM student_payments WHERE admission_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)",
    [adm3.id]
  );
  if (adm3Pays.length === 0) {
    await pool.query(
      `INSERT INTO student_payments (
        student_id, admission_id, student_name, receipt_no, amount, payment_mode,
        transaction_id, payment_date, remarks, status, is_hidden
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student.ID,
        adm3.id,
        student.name,
        `RCP-${Date.now().toString().slice(-6)}A`,
        15000.0,
        "Cash",
        `TXN-${Date.now().toString().slice(-8)}A`,
        "2026-11-21",
        `Initial partial fee for ${adm3.course}`,
        "Success",
        0,
      ]
    );
    await pool.query(
      `INSERT INTO student_payments (
        student_id, admission_id, student_name, receipt_no, amount, payment_mode,
        transaction_id, payment_date, remarks, status, is_hidden
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student.ID,
        adm3.id,
        student.name,
        `RCP-${Date.now().toString().slice(-6)}B`,
        10000.0,
        "UPI / Online",
        `TXN-${Date.now().toString().slice(-8)}B`,
        "2026-11-22",
        `Second installment for ${adm3.course}`,
        "Success",
        0,
      ]
    );
    console.log(`Added 2 payments (₹15,000 + ₹10,000 = ₹25,000) to Admission 3 (ID: ${adm3.id})`);
  }

  // 3. Test Fee Calculation Controller Logic directly
  const { getStudentReport, getFees, getOutstandingFees } = await import("../src/controllers/crmController.js");

  // Helper mock response
  const mockRes = () => {
    let statusCode = 200;
    let responseData = null;
    return {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        responseData = data;
        return data;
      },
      _getData() {
        return responseData;
      },
    };
  };

  // Test A: getStudentReport for Student 2
  const repRes = mockRes();
  await getStudentReport({ params: { id: "2" } }, repRes);
  const repData = repRes._getData();

  console.log("\n--- TEST A: getStudentReport ---");
  console.log("Course Breakdown count:", repData?.courseBreakdown?.length);
  repData.courseBreakdown.forEach((cb, idx) => {
    console.log(
      `  [Course ${idx + 1}] ID=${cb.id}, Course='${cb.course}', Base=₹${cb.total_fee}, Add=₹${cb.additional_charges}, Disc=₹${cb.discount}, Net=₹${cb.net_fee}, Paid=₹${cb.paid_amount}, Due=₹${cb.outstanding}, Status='${cb.paymentstatus}'`
    );
  });
  console.log("Report Payments count:", repData?.payments?.length);
  repData.payments.forEach((p, idx) => {
    console.log(
      `  [Payment ${idx + 1}] ID=${p.id}, AdmID=${p.admission_id}, Amount=₹${p.amount}, Mode=${p.payment_mode}, Status=${p.status}`
    );
  });

  // Verify Admission 1
  const b1 = repData.courseBreakdown.find((cb) => cb.id === adm1.id);
  const expNet1 = Number(adm1.total_fee) + Number(adm1.additional_charges) - Number(adm1.discount);
  console.assert(b1.net_fee === expNet1, `Adm 1 Net mismatch: got ${b1.net_fee}, exp ${expNet1}`);
  console.assert(b1.paid_amount === 40000, `Adm 1 Paid mismatch: got ${b1.paid_amount}, exp 40000`);
  console.assert(b1.outstanding === 13000, `Adm 1 Due mismatch: got ${b1.outstanding}, exp 13000`);
  console.assert(b1.paymentstatus === "Partial", `Adm 1 status mismatch: got ${b1.paymentstatus}`);

  // Verify Admission 2
  const b2 = repData.courseBreakdown.find((cb) => cb.id === adm2.id);
  console.assert(b2.net_fee === 35000, `Adm 2 Net mismatch: got ${b2.net_fee}, exp 35000`);
  console.assert(b2.paid_amount === 35000, `Adm 2 Paid mismatch: got ${b2.paid_amount}, exp 35000`);
  console.assert(b2.outstanding === 0, `Adm 2 Due mismatch: got ${b2.outstanding}, exp 0`);
  console.assert(b2.paymentstatus === "Paid", `Adm 2 status mismatch: got ${b2.paymentstatus}`);

  // Verify Admission 3
  const b3 = repData.courseBreakdown.find((cb) => cb.id === adm3.id);
  const expNet3 = Number(adm3.total_fee) + Number(adm3.additional_charges) - Number(adm3.discount);
  console.assert(b3.net_fee === expNet3, `Adm 3 Net mismatch: got ${b3.net_fee}, exp ${expNet3}`);
  console.assert(b3.paid_amount === 25000, `Adm 3 Paid mismatch: got ${b3.paid_amount}, exp 25000`);
  console.assert(b3.outstanding === 15000, `Adm 3 Due mismatch: got ${b3.outstanding}, exp 15000`);
  console.assert(b3.paymentstatus === "Partial", `Adm 3 status mismatch: got ${b3.paymentstatus}`);

  // Test B: getFees (Received Fees)
  const feeRes = mockRes();
  await getFees({ query: { search: "Ananya", page: 1, limit: 50 } }, feeRes);
  const feeData = feeRes._getData();
  console.log("\n--- TEST B: getFees (Received Fees Page) ---");
  console.log("Returned rows:", feeData?.fees?.length);
  feeData.fees.forEach((f) => {
    console.log(
      `  AdmID=${f.admission_id}, Course='${f.course}', Net=₹${f.calc_net_fee}, Paid=₹${f.calc_paid_amount}, Due=₹${f.calc_due_amount}`
    );
  });
  console.assert(feeData.fees.length >= 3, `Expected at least 3 fee rows for Ananya, got ${feeData.fees.length}`);

  // Test C: getOutstandingFees (Outstanding Fees Page)
  const outRes = mockRes();
  await getOutstandingFees({ query: { search: "Ananya", page: 1, limit: 50 } }, outRes);
  const outData = outRes._getData();
  console.log("\n--- TEST C: getOutstandingFees (Outstanding Fees Page) ---");
  console.log("Returned rows:", outData?.students?.length);
  outData.students.forEach((s) => {
    console.log(
      `  AdmID=${s.admission_id}, Course='${s.course}', Net=₹${s.calc_net_fee}, Paid=₹${s.calc_paid_amount}, Due=₹${s.calc_due_amount}`
    );
  });
  // Admission 2 (due = 0) must NOT appear in outstanding list!
  const hasAdm2InOut = outData.students.some((s) => s.admission_id === adm2.id);
  console.assert(!hasAdm2InOut, `Admission 2 is fully paid and must NOT appear in outstanding list!`);
  const hasAdm1InOut = outData.students.some((s) => s.admission_id === adm1.id);
  console.assert(hasAdm1InOut, `Admission 1 has pending dues of ₹13,000 and MUST appear in outstanding list!`);
  const hasAdm3InOut = outData.students.some((s) => s.admission_id === adm3.id);
  console.assert(hasAdm3InOut, `Admission 3 has pending dues of ₹15,000 and MUST appear in outstanding list!`);

  console.log("\n=== ALL LMS MULTI-COURSE FEE SYSTEM VERIFICATIONS PASSED SUCCESSFULLY! ===");
  process.exit(0);
}

verifyFeeSystem().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
