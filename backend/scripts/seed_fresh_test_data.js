import pool from "../src/config/db.js";

async function seedFreshData() {
  console.log("=== SEEDING FRESH TEST DATA FOR LOCAL TESTING ===");

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    console.log("1. Clearing test records from operational tables...");
    await conn.query("DELETE FROM student_payments");
    await conn.query("DELETE FROM outstanding_fee");
    await conn.query("DELETE FROM course_enrollments");
    await conn.query("DELETE FROM admissions");
    await conn.query("DELETE FROM students");

    // Reset auto-increment
    await conn.query("ALTER TABLE students AUTO_INCREMENT = 1");
    await conn.query("ALTER TABLE admissions AUTO_INCREMENT = 1");
    await conn.query("ALTER TABLE student_payments AUTO_INCREMENT = 1");
    await conn.query("ALTER TABLE outstanding_fee AUTO_INCREMENT = 1");

    console.log("2. Inserting 7 clean student profiles...");
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const createdon = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}, 10:00:00 AM`;

    const studentsData = [
      {
        id: 1,
        student_id: "261121852901",
        name: "Aarav Sharma",
        email: "aarav.sharma@example.com",
        contact: "9810123456",
        address: "B-42, Hauz Khas Enclave",
        city: "Delhi",
        state: "Delhi",
        branchid: "1",
        school_college: "DPS R.K. Puram",
        category: "Website",
      },
      {
        id: 2,
        student_id: "261121852902",
        name: "Ananya Verma",
        email: "ananya.verma@example.com",
        contact: "9820987654",
        address: "12, Marine Drive",
        city: "Mumbai",
        state: "Maharashtra",
        branchid: "2",
        school_college: "Cathedral & John Connon",
        category: "Walk-in",
      },
      {
        id: 3,
        student_id: "261121852903",
        name: "Rohan Patel",
        email: "rohan.patel@example.com",
        contact: "9830554433",
        address: "74, CG Road, Navrangpura",
        city: "Ahmedabad",
        state: "Gujarat",
        branchid: "6",
        school_college: "St. Xavier's High School",
        category: "Referral",
      },
      {
        id: 4,
        student_id: "261121852904",
        name: "Isha Nair",
        email: "isha.nair@example.com",
        contact: "9840112233",
        address: "15, Anna Salai",
        city: "Chennai",
        state: "Tamil Nadu",
        branchid: "3",
        school_college: "DAV Boys Senior Secondary",
        category: "Instagram",
      },
      {
        id: 5,
        student_id: "261121852905",
        name: "Kabir Mehta",
        email: "kabir.mehta@example.com",
        contact: "9850778899",
        address: "302, C-Scheme",
        city: "Jaipur",
        state: "Rajasthan",
        branchid: "6",
        school_college: "Maharaja Sawai Man Singh",
        category: "Website",
      },
      {
        id: 6,
        student_id: "261121852906",
        name: "Rahul Kapoor",
        email: "rahul.kapoor@example.com",
        contact: "9811223344", // Shared parent phone with Priya
        address: "E-18, South Extension Part 2",
        city: "Delhi",
        state: "Delhi",
        branchid: "4",
        school_college: "Modern School Barakhamba",
        category: "Parent Walk-in",
      },
      {
        id: 7,
        student_id: "261121852907",
        name: "Priya Kapoor",
        email: "priya.kapoor@example.com",
        contact: "9811223344", // Shared parent phone with Rahul
        address: "E-18, South Extension Part 2",
        city: "Delhi",
        state: "Delhi",
        branchid: "4",
        school_college: "Springdales Dhaula Kuan",
        category: "Parent Walk-in",
      },
    ];

    for (const s of studentsData) {
      await conn.query(
        `INSERT INTO students (
          ID, student_id, name, email, contact, address, city, state, branchid, school_college, category,
          course, batchname, batchid, total_fee, paid_amount, net_fee, discount, status, sessionid, createdon, adminid, is_hidden
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '0', '0', '0', '0', '0', '0', '0', 1, '2025-26', ?, 1, 0)`,
        [
          s.id,
          s.student_id,
          s.name,
          s.email,
          s.contact,
          s.address,
          s.city,
          s.state,
          s.branchid,
          s.school_college,
          s.category,
          createdon,
        ]
      );
    }
    console.log("   Inserted 7 student profiles successfully.");

    console.log("3. Inserting fresh admissions & payment receipts...");
    const admissionsData = [
      // 1. Aarav Sharma -> 1 Course (Fully Paid)
      {
        admission_no: "ADM-2611-0001",
        student_id: 1,
        student_code: "261121852901",
        student_name: "Aarav Sharma",
        contact: "9810123456",
        email: "aarav.sharma@example.com",
        course_id: 1,
        course: "NIFT (B.Des)",
        batch_id: 7,
        batch_name: "NIFT-2027 Comprehensive Foundation",
        branch_id: 1,
        branch_name: "Hauz Khas",
        admission_date: todayStr,
        total_fee: 65000,
        additional_charges: 0,
        discount: 0,
        discount_reason: "",
        net_fee: 65000,
        paid_amount: 65000,
        balance_fee: 0,
        payment_status: "Paid",
        payment_mode: "UPI / Online",
        remarks: "UPI Txn #9823471029",
      },
      // 2. Ananya Verma -> Admission 1 (Partial - Cheque payment)
      {
        admission_no: "ADM-2611-0002",
        student_id: 2,
        student_code: "261121852902",
        student_name: "Ananya Verma",
        contact: "9820987654",
        email: "ananya.verma@example.com",
        course_id: 6,
        course: "NID (B.Des)",
        batch_id: 8,
        batch_name: "NID-B.Des Studio Test & DAT Prelims",
        branch_id: 2,
        branch_name: "Nirman/Preet Vihar",
        admission_date: todayStr,
        total_fee: 58000,
        additional_charges: 0,
        discount: 5000,
        discount_reason: "Merit Scholarship (Design Aptitude 90%+)",
        net_fee: 53000,
        paid_amount: 30000,
        balance_fee: 23000,
        payment_status: "Partial",
        payment_mode: "Cheque",
        remarks: "Cheque #402918 HDFC Bank, Fort Branch",
      },
      // 3. Ananya Verma -> Admission 2 (Second Course - Full Paid)
      {
        admission_no: "ADM-2611-0003",
        student_id: 2,
        student_code: "261121852902",
        student_name: "Ananya Verma",
        contact: "9820987654",
        email: "ananya.verma@example.com",
        course_id: 6,
        course: "NID (B.Des)",
        batch_id: 12,
        batch_name: "Design Portfolio & Studio Test Crash Course",
        branch_id: 2,
        branch_name: "Nirman/Preet Vihar",
        admission_date: todayStr,
        total_fee: 35000,
        additional_charges: 0,
        discount: 0,
        discount_reason: "",
        net_fee: 35000,
        paid_amount: 35000,
        balance_fee: 0,
        payment_status: "Paid",
        payment_mode: "Bank Transfer (NEFT/RTGS)",
        remarks: "NEFT UTR #HDFCN261198231",
      },
      // 4. Rohan Patel -> 1 Course (Pending / Unpaid)
      {
        admission_no: "ADM-2611-0004",
        student_id: 3,
        student_code: "261121852903",
        student_name: "Rohan Patel",
        contact: "9830554433",
        email: "rohan.patel@example.com",
        course_id: 10,
        course: "IIT- CEED (M.Des)",
        batch_id: 9,
        batch_name: "UCEED / CEED Design Aptitude Sprint",
        branch_id: 6,
        branch_name: "Jaipur",
        admission_date: todayStr,
        total_fee: 52000,
        additional_charges: 0,
        discount: 2000,
        discount_reason: "Early Bird",
        net_fee: 50000,
        paid_amount: 0,
        balance_fee: 50000,
        payment_status: "Pending",
        payment_mode: "Cash",
        remarks: "First installment promised by next Monday",
      },
      // 5. Isha Nair -> 1 Course (Fully Paid)
      {
        admission_no: "ADM-2611-0005",
        student_id: 4,
        student_code: "261121852904",
        student_name: "Isha Nair",
        contact: "9840112233",
        email: "isha.nair@example.com",
        course_id: 8,
        course: "NIFT/NID (B.Des)",
        batch_id: 11,
        batch_name: "NIFT / NID Masterclass - Chennai Centre",
        branch_id: 3,
        branch_name: "Chennai",
        admission_date: todayStr,
        total_fee: 62000,
        additional_charges: 0,
        discount: 2000,
        discount_reason: "Sibling Referral",
        net_fee: 60000,
        paid_amount: 60000,
        balance_fee: 0,
        payment_status: "Paid",
        payment_mode: "UPI / Online",
        remarks: "Google Pay UPI #GPay77182903",
      },
      // 6. Rahul Kapoor -> Sibling 1 (Partial)
      {
        admission_no: "ADM-2611-0006",
        student_id: 6,
        student_code: "261121852906",
        student_name: "Rahul Kapoor",
        contact: "9811223344",
        email: "rahul.kapoor@example.com",
        course_id: 1,
        course: "NIFT (B.Des)",
        batch_id: 7,
        batch_name: "NIFT-2027 Comprehensive Foundation",
        branch_id: 4,
        branch_name: "South extension",
        admission_date: todayStr,
        total_fee: 65000,
        additional_charges: 0,
        discount: 5000,
        discount_reason: "Family Package",
        net_fee: 60000,
        paid_amount: 35000,
        balance_fee: 25000,
        payment_status: "Partial",
        payment_mode: "Cash",
        remarks: "Cash receipt #RCP-10492",
      },
      // 7. Priya Kapoor -> Sibling 2 (Fully Paid)
      {
        admission_no: "ADM-2611-0007",
        student_id: 7,
        student_code: "261121852907",
        student_name: "Priya Kapoor",
        contact: "9811223344",
        email: "priya.kapoor@example.com",
        course_id: 6,
        course: "NID (B.Des)",
        batch_id: 8,
        batch_name: "NID-B.Des Studio Test & DAT Prelims",
        branch_id: 4,
        branch_name: "South extension",
        admission_date: todayStr,
        total_fee: 58000,
        additional_charges: 0,
        discount: 5000,
        discount_reason: "Family Package",
        net_fee: 53000,
        paid_amount: 53000,
        balance_fee: 0,
        payment_status: "Paid",
        payment_mode: "Credit / Debit Card",
        remarks: "POS Card swipe Auth #829104",
      },
    ];

    let receiptCounter = 1001;
    for (const a of admissionsData) {
      const [admRes] = await conn.query(
        `INSERT INTO admissions (
          admission_no, student_id, student_code, student_name, contact, email,
          course_id, course, batch_id, batch_name, branch_id, branch_name,
          admission_date, admission_type, academic_year,
          total_fee, additional_charges, discount, discount_reason, net_fee,
          paid_amount, balance_fee, payment_status, payment_mode,
          counselor_id, remarks, is_demo_entry, status, is_hidden, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Regular', '2025-26', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0, 1, 0, NOW(), NOW())`,
        [
          a.admission_no,
          a.student_id,
          a.student_code,
          a.student_name,
          a.contact,
          a.email,
          a.course_id,
          a.course,
          a.batch_id,
          a.batch_name,
          a.branch_id,
          a.branch_name,
          a.admission_date,
          a.total_fee,
          a.additional_charges,
          a.discount,
          a.discount_reason,
          a.net_fee,
          a.paid_amount,
          a.balance_fee,
          a.payment_status,
          a.payment_mode,
          a.remarks,
        ]
      );
      const admissionId = admRes.insertId;

      // Course enrollment
      await conn.query(
        `INSERT INTO course_enrollments (student_id, course_id, batch_id, enrollment_date, status)
         VALUES (?, ?, ?, ?, 1)`,
        [a.student_id, a.course_id, a.batch_id, a.admission_date]
      );

      // Payment receipt if paid > 0
      if (a.paid_amount > 0) {
        const rcptNo = `RCP-2611-${receiptCounter++}`;
        const txnId = `TXN-${Date.now().toString().slice(-6)}${receiptCounter}`;

        await conn.query(
          `INSERT INTO student_payments (
            student_id, admission_id, student_name, receipt_no, amount,
            payment_mode, transaction_id, payment_date, remarks, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Success')`,
          [
            a.student_id,
            admissionId,
            a.student_name,
            rcptNo,
            a.paid_amount,
            a.payment_mode,
            txnId,
            a.admission_date,
            a.remarks,
          ]
        );

        await conn.query(
          `INSERT INTO outstanding_fee (adminid, student_id, total_fee, paid_amount, transaction_date)
           VALUES (1, ?, ?, ?, ?)`,
          [a.student_code, a.paid_amount, a.paid_amount, a.admission_date]
        );
      }
    }

    await conn.commit();
    console.log("   Inserted 7 course admissions and matching payment receipts successfully!");

    // Final verification check
    const [stuFinal] = await conn.query("SELECT COUNT(*) as c FROM students");
    const [admFinal] = await conn.query("SELECT COUNT(*) as c, SUM(total_fee) as tot, SUM(paid_amount) as paid FROM admissions");
    const [payFinal] = await conn.query("SELECT COUNT(*) as c, SUM(amount) as paid FROM student_payments");

    console.log("\n=== DATABASE SEED SUMMARY ===");
    console.log(`Students Table Count:        ${stuFinal[0].c} distinct profiles`);
    console.log(`Admissions Table Count:      ${admFinal[0].c} course admissions`);
    console.log(`Total Billed Course Fees:    ₹${Number(admFinal[0].tot).toLocaleString()}`);
    console.log(`Total Collected Fees:        ₹${Number(admFinal[0].paid).toLocaleString()}`);
    console.log(`Payment Receipts Count:      ${payFinal[0].c} verified transactions totaling ₹${Number(payFinal[0].paid).toLocaleString()}`);
    console.log(`Student #5 (Kabir Mehta):    Registered student with 0 admissions (ready for UI test)`);
    console.log(`Student #2 (Ananya Verma):   Multi-course student with 2 distinct course admissions`);
    console.log(`Students #6 & #7:            Sibling students sharing parent contact with isolated profiles & admissions`);
    console.log("=============================================\n");
  } catch (err) {
    await conn.rollback();
    console.error("Seed error:", err);
    throw err;
  } finally {
    conn.release();
    process.exit(0);
  }
}

seedFreshData().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
