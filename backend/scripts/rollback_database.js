import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function rollback(sqlFileName) {
  const backupDir = path.join(__dirname, "../backups");
  let fileToRestore = sqlFileName;

  if (!fileToRestore) {
    // Find latest backup
    const files = fs
      .readdirSync(backupDir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .reverse();
    if (files.length === 0) {
      throw new Error("No backup files found in " + backupDir);
    }
    fileToRestore = path.join(backupDir, files[0]);
  }

  console.log(`Restoring database from backup file: ${fileToRestore}`);
  const sqlContent = fs.readFileSync(fileToRestore, "utf8");
  const statements = sqlContent
    .split(/;\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--"));

  const connection = await pool.getConnection();
  try {
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    console.log(`Executing ${statements.length} SQL statements...`);
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      if (stmt) {
        await connection.query(stmt);
      }
    }
    await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    console.log("Database restore/rollback completed successfully!");
  } finally {
    connection.release();
  }
}

const targetFile = process.argv[2];
rollback(targetFile)
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Rollback failed:", err);
    process.exit(1);
  });
