import mysql from 'mysql2/promise';

async function seedHomepageExams() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    database: 'paha_crm2025'
  });

  const examsToAdd = [
    { name: 'CUET (UG)', slug: 'cuet-ug', desc: 'Common University Entrance Test Undergraduate Mock Series', order: 5 },
    { name: 'GK & Current Affairs', slug: 'gk-current-affairs', desc: 'Daily and Monthly Current Affairs Speed Mock Series', order: 6 },
    { name: 'CEED (M.Des)', slug: 'ceed-mdes', desc: 'Common Entrance Examination for Design for Postgraduate Admissions', order: 7 },
  ];

  for (const ex of examsToAdd) {
    const [existing] = await conn.query('SELECT id FROM lms_test_exams WHERE slug = ? OR name = ?', [ex.slug, ex.name]);
    let examId;
    if (existing.length === 0) {
      const [res] = await conn.query(
        'INSERT INTO lms_test_exams (name, slug, description, upcoming, sort_order, status) VALUES (?, ?, ?, 1, ?, "Published")',
        [ex.name, ex.slug, ex.desc, ex.order]
      );
      examId = res.insertId;
      console.log('Added exam:', ex.name, 'with ID:', examId);
    } else {
      examId = existing[0].id;
    }

    const [sub] = await conn.query('SELECT id FROM lms_test_subjects WHERE exam_id = ?', [examId]);
    let subId;
    if (sub.length === 0) {
      const [sRes] = await conn.query(
        'INSERT INTO lms_test_subjects (exam_id, name, sort_order) VALUES (?, "General Aptitude", 1)',
        [examId]
      );
      subId = sRes.insertId;
    } else {
      subId = sub[0].id;
    }

    const [cls] = await conn.query('SELECT id FROM lms_test_classifications WHERE exam_id = ?', [examId]);
    if (cls.length === 0) {
      await conn.query(
        'INSERT INTO lms_test_classifications (exam_id, subject_id, name, sort_order, status) VALUES (?, ?, "Full Mock Test Series", 1, "Published")',
        [examId, subId]
      );
    }
  }

  const papersToAdd = [
    {
      exam_name: 'GK & Current Affairs',
      title: 'Current Affairs 2026-11-13',
      format: 'MCQ',
      scope: 'Sectional',
      questions: 10,
      duration: 10,
      marks: 10,
      passing: 4,
      negative: 0.30,
      difficulty: 'Moderate'
    },
    {
      exam_name: 'NID Design Aptitude Test (DAT)',
      title: 'NID-DAT UG Prelims Mock 1',
      format: 'Hybrid',
      scope: 'Full',
      questions: 10,
      duration: 180,
      marks: 100,
      passing: 40,
      negative: 0.00,
      difficulty: 'Moderate'
    },
    {
      exam_name: 'NIFT Entrance Examination (B.Des / M.Des)',
      title: 'NIFT MFM Mock Test 1',
      format: 'MCQ',
      scope: 'Full',
      questions: 120,
      duration: 150,
      marks: 120,
      passing: 50,
      negative: 0.25,
      difficulty: 'Moderate'
    },
    {
      exam_name: 'CUET (UG)',
      title: 'CUET UG History - Shift 30/05/2025 9:00 AM-12:00 PM',
      format: 'MCQ',
      scope: 'Full',
      questions: 50,
      duration: 60,
      marks: 250,
      passing: 100,
      negative: 0.00,
      difficulty: 'Easy'
    }
  ];

  for (const p of papersToAdd) {
    const [eRows] = await conn.query('SELECT id FROM lms_test_exams WHERE name LIKE ? LIMIT 1', ['%' + p.exam_name + '%']);
    if (eRows.length === 0) continue;
    const examId = eRows[0].id;

    const [sRows] = await conn.query('SELECT id FROM lms_test_subjects WHERE exam_id = ? LIMIT 1', [examId]);
    const subId = sRows.length > 0 ? sRows[0].id : 1;

    const [cRows] = await conn.query('SELECT id FROM lms_test_classifications WHERE exam_id = ? LIMIT 1', [examId]);
    const classId = cRows.length > 0 ? cRows[0].id : 1;

    const [existing] = await conn.query('SELECT id FROM lms_test_papers WHERE title = ?', [p.title]);
    if (existing.length === 0) {
      const [res] = await conn.query(
        'INSERT INTO lms_test_papers (exam_id, subject_id, classification_id, title, paper_format, paper_scope, year, total_questions, duration_minutes, total_marks, passing_marks, negative_marking, difficulty, status, created_by) VALUES (?, ?, ?, ?, ?, ?, 2026, ?, ?, ?, ?, ?, ?, "Published", "Academic Team")',
        [examId, subId, classId, p.title, p.format, p.scope, p.questions, p.duration, p.marks, p.passing, p.negative, p.difficulty]
      );
      console.log('Inserted paper:', p.title, 'with ID:', res.insertId);
    }
  }

  await conn.end();
  console.log('Database ensure completed successfully.');
}

seedHomepageExams().catch(console.error);
