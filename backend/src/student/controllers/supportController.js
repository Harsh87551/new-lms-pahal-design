import pool from "../config/db.js";

/**
 * Get Student Support Tickets
 */
export const getStudentTickets = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    const [tickets] = await pool.query(
      `SELECT id, student_id, subject, category, message, status, priority, 
              admin_reply, replied_at, created_at, updated_at 
       FROM student_support_tickets 
       WHERE student_id = ? OR student_id = ? 
       ORDER BY id DESC`,
      [studentDbId, studentCode]
    );

    return res.json({
      success: true,
      tickets,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Create a Support Ticket
 */
export const createStudentTicket = async (req, res) => {
  try {
    const { subject, category, message, priority } = req.body;
    const studentDbId = req.student.id;

    if (!subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Subject and message are required.",
      });
    }

    const [result] = await pool.query(
      `INSERT INTO student_support_tickets 
       (student_id, subject, category, message, priority, status) 
       VALUES (?, ?, ?, ?, ?, 'Open')`,
      [studentDbId, subject, category || "General Query", message, priority || "Medium"]
    );

    return res.json({
      success: true,
      message: "Your support request has been submitted successfully! Ticket #" + result.insertId,
      ticketId: result.insertId,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
