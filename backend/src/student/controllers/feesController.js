import pool from "../config/db.js";

/**
 * Format academic year hash into clean display string
 */
function formatAcademicYear(year) {
  if (!year) return "2026-27";
  if (year.length > 8) return "2026-27"; // Hash fallback
  return year;
}

/**
 * Get Admission-Wise Fee Breakdown, Outstanding Dues & Payment History
 * Strict mathematical formulas:
 * Final Payable = Base Fee + Additional Charges - Discount
 * Outstanding = Final Payable - Total Paid
 */
export const getStudentFeeDetails = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // 1. Fetch Student's Course Admissions
    const [admissions] = await pool.query(
      `SELECT a.id, a.admission_no, a.student_id, a.student_code, a.course_id, a.course, 
              a.batch_id, a.batch_name, a.total_fee, a.additional_charges, 
              a.discount, a.discount_reason, a.net_fee, a.paid_amount, a.balance_fee, 
              a.payment_status, a.payment_mode, a.admission_date, a.academic_year, a.status, a.created_at
       FROM admissions a 
       WHERE (a.student_id = ? OR a.student_code = ?) 
         AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
       ORDER BY a.id DESC`,
      [studentDbId, studentCode]
    );

    const admissionIds = admissions.map((a) => a.id);

    // 2. Fetch all payment records for this student
    let payments = [];
    if (admissionIds.length > 0) {
      const [pmts] = await pool.query(
        `SELECT sp.id, sp.student_id, sp.admission_id, sp.student_name, sp.receipt_no, 
                sp.amount, sp.payment_mode, sp.transaction_id, sp.payment_date, sp.remarks, 
                sp.collected_by, sp.status, sp.created_at,
                a.course as admission_course, a.batch_name as admission_batch
         FROM student_payments sp
         LEFT JOIN admissions a ON sp.admission_id = a.id
         WHERE (sp.admission_id IN (?) OR (sp.student_id = ? AND sp.admission_id IS NULL))
           AND (sp.is_hidden = 0 OR sp.is_hidden IS NULL)
         ORDER BY sp.payment_date DESC, sp.id DESC`,
        [admissionIds, studentDbId]
      );
      payments = pmts;
    }

    // 3. Compute admission-wise ledger
    let grandBase = 0;
    let grandAdditional = 0;
    let grandDiscount = 0;
    let grandNetPayable = 0;
    let grandPaid = 0;

    const admissionBreakdown = admissions.map((adm) => {
      const baseFee = Number(adm.total_fee || 0);
      const additional = Number(adm.additional_charges || 0);
      const discount = Number(adm.discount || 0);
      
      // Net payable: use net_fee from DB or calculate base + additional - discount
      const calculatedNet = Math.max(0, baseFee + additional - discount);
      const finalPayable = Number(adm.net_fee) > 0 ? Number(adm.net_fee) : calculatedNet;

      // Payments specifically recorded in student_payments for this admission
      const admPayments = payments.filter((p) => String(p.admission_id) === String(adm.id));
      const paymentsSum = admPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

      // Total paid: take maximum of recorded payments and admission form paid_amount
      const initialPaid = Number(adm.paid_amount || 0);
      const paidAmount = Math.max(paymentsSum, initialPaid);

      // Remaining outstanding balance
      const outstandingDue = Math.max(0, finalPayable - paidAmount);

      // Progress percentage
      const percentPaid = finalPayable > 0 ? Math.min(100, Math.round((paidAmount / finalPayable) * 100)) : 100;

      // Determine clean status
      let cleanStatus = "Pending Payment";
      if (finalPayable === 0 || outstandingDue === 0) {
        cleanStatus = "Fully Paid";
      } else if (paidAmount > 0) {
        cleanStatus = "Partially Paid";
      }

      grandBase += baseFee;
      grandAdditional += additional;
      grandDiscount += discount;
      grandNetPayable += finalPayable;
      grandPaid += paidAmount;

      // If admission form had a paid_amount but no student_payments entry, synthesize receipt for display/print
      if (admPayments.length === 0 && initialPaid > 0) {
        const syntheticReceipt = {
          id: `adm-${adm.id}`,
          receipt_no: `RCP-${adm.admission_no ? adm.admission_no.replace("ADM-", "") : adm.id}`,
          admission_id: adm.id,
          student_name: req.student.name || "Student",
          amount: initialPaid,
          payment_mode: adm.payment_mode || "Cash / Direct",
          transaction_id: `TXN-ADM-${adm.id}`,
          payment_date: adm.admission_date || adm.created_at,
          remarks: "Admission initial payment recorded on enrollment",
          collected_by: "Accounts Office",
          status: "Success",
          admission_course: adm.course,
          admission_batch: adm.batch_name,
        };
        payments.push(syntheticReceipt);
        admPayments.push(syntheticReceipt);
      }

      return {
        admissionId: adm.id,
        admissionNo: adm.admission_no || `#ADM-${adm.id}`,
        course: adm.course || "Course Admission",
        batchName: adm.batch_name || "Unassigned",
        academicYear: formatAcademicYear(adm.academic_year),
        admissionDate: adm.admission_date || adm.created_at,
        baseCourseFee: baseFee,
        additionalCharges: additional,
        discount: discount,
        discountReason: adm.discount_reason || "",
        finalPayable: finalPayable,
        totalPaid: paidAmount,
        outstandingFee: outstandingDue,
        percentPaid: percentPaid,
        status: cleanStatus,
        paymentMode: adm.payment_mode || "Online / Cash",
        payments: admPayments,
      };
    });

    // Add unlinked payments if any
    const unlinkedPayments = payments.filter((p) => !p.admission_id);
    const unlinkedPaid = unlinkedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    grandPaid += unlinkedPaid;

    const grandOutstanding = Math.max(0, grandNetPayable - grandPaid);
    const overallPercentPaid =
      grandNetPayable > 0 ? Math.min(100, Math.round((grandPaid / grandNetPayable) * 100)) : 100;

    let overallStatus = "Pending Payment";
    if (admissions.length === 0 || grandNetPayable === 0 || grandOutstanding === 0) {
      overallStatus = "Fully Paid";
    } else if (grandPaid > 0) {
      overallStatus = "Partially Paid";
    }

    return res.json({
      success: true,
      summary: {
        totalCourseFee: grandBase,
        totalAdditionalCharges: grandAdditional,
        totalDiscount: grandDiscount,
        totalNetPayable: grandNetPayable,
        totalPaidAmount: grandPaid,
        totalOutstandingFee: grandOutstanding,
        percentPaid: overallPercentPaid,
        hasAdmissions: admissions.length > 0,
        paymentStatus: overallStatus,
      },
      admissions: admissionBreakdown,
      paymentHistory: payments,
    });
  } catch (err) {
    console.error("Fee details error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
