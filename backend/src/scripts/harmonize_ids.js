import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

async function run() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "paha_crm2025",
  });

  console.log("Connected to MySQL, harmonizing existing student IDs...");

  // Harmonize by contact & name
  const [students] = await pool.query(
    "SELECT ID, name, contact, student_id FROM students ORDER BY ID ASC"
  );

  const contactToId = new Map();
  const nameToId = new Map();

  for (const s of students) {
    const c = s.contact && String(s.contact).trim();
    const n = s.name && String(s.name).trim().toLowerCase();
    const sid = s.student_id && String(s.student_id).trim();

    if (sid && c && !contactToId.has(c)) {
      contactToId.set(c, sid);
    }
    if (sid && n && !nameToId.has(n)) {
      nameToId.set(n, sid);
    }
  }

  let updatedCount = 0;
  for (const s of students) {
    const c = s.contact && String(s.contact).trim();
    const n = s.name && String(s.name).trim().toLowerCase();
    const sid = s.student_id && String(s.student_id).trim();

    const canonicalId = (c && contactToId.get(c)) || (n && nameToId.get(n));
    if (canonicalId && canonicalId !== sid) {
      await pool.query("UPDATE students SET student_id = ? WHERE ID = ?", [canonicalId, s.ID]);
      updatedCount++;
    }
  }

  console.log(`Harmonization complete: updated ${updatedCount} records to share their student's canonical ID.`);
  await pool.end();
}

run().catch(console.error);
