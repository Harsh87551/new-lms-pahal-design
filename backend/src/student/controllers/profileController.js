import pool from "../config/db.js";

/**
 * Get Student Full Profile
 */
export const getProfile = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    const [rows] = await pool.query(
      `SELECT ID, name, email, contact, gender, address, city, state, pincode, 
              father_name, mother_name, dob, student_id, admission_date, status, 
              school_college, acontact as emergency_contact, createdon 
       FROM students 
       WHERE ID = ? LIMIT 1`,
      [studentDbId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "Student record not found" });
    }

    const profileData = rows[0];

    // Fetch primary admission details
    const [admissions] = await pool.query(
      `SELECT course, batch_name, admission_no, academic_year 
       FROM admissions 
       WHERE (student_id = ? OR student_id = ? OR student_code = ?)
         AND (is_hidden = 0 OR is_hidden IS NULL)
       ORDER BY id DESC LIMIT 1`,
      [studentDbId, studentCode, studentCode]
    );

    if (admissions.length > 0) {
      profileData.enrolled_course = admissions[0].course;
      profileData.enrolled_batch = admissions[0].batch_name;
      profileData.admission_no = admissions[0].admission_no;
      profileData.academic_year = admissions[0].academic_year;
    }

    return res.json({
      success: true,
      profile: profileData,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Update Student Editable Profile Details
 */
export const updateProfile = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const { email, address, city, state, pincode, emergency_contact, school_college } = req.body;

    await pool.query(
      `UPDATE students 
       SET email = COALESCE(?, email),
           address = COALESCE(?, address),
           city = COALESCE(?, city),
           state = COALESCE(?, state),
           pincode = COALESCE(?, pincode),
           acontact = COALESCE(?, acontact),
           school_college = COALESCE(?, school_college)
       WHERE ID = ?`,
      [email, address, city, state, pincode, emergency_contact, school_college, studentDbId]
    );

    return res.json({
      success: true,
      message: "Profile updated successfully!",
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
