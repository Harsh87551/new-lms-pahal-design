import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createBackup() {
  const timestamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const backupDir = path.join(__dirname, "../backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const backupFile = path.join(backupDir, `paha_crm2025_pre_migration_${timestamp}.sql`);
  const stream = fs.createWriteStream(backupFile, { encoding: "utf8" });

  console.log(`Starting backup of database to: ${backupFile}`);
  stream.write(`-- Database Backup Created at: ${new Date().toISOString()}\n`);
  stream.write(`-- Database: paha_crm2025\n\n`);
  stream.write(`SET FOREIGN_KEY_CHECKS = 0;\n\n`);

  try {
    const [tables] = await pool.query("SHOW FULL TABLES WHERE Table_Type = 'BASE TABLE'");
    for (const tRow of tables) {
      const tableName = Object.values(tRow)[0];
      console.log(`Backing up table: ${tableName}`);

      // Structure
      const [[createResult]] = await pool.query(`SHOW CREATE TABLE \`${tableName}\``);
      stream.write(`-- Table structure for \`${tableName}\`\n`);
      stream.write(`DROP TABLE IF EXISTS \`${tableName}\`;\n`);
      stream.write(`${createResult["Create Table"]};\n\n`);

      // Data
      const [rows] = await pool.query(`SELECT * FROM \`${tableName}\``);
      if (rows.length > 0) {
        stream.write(`-- Dumping data for \`${tableName}\` (${rows.length} rows)\n`);
        const columns = Object.keys(rows[0]).map((c) => `\`${c}\``).join(", ");

        for (const row of rows) {
          const values = Object.values(row)
            .map((val) => {
              if (val === null || val === undefined) return "NULL";
              if (typeof val === "number") return val;
              if (val instanceof Date) return `'${val.toISOString().slice(0, 19).replace("T", " ")}'`;
              if (typeof val === "boolean") return val ? 1 : 0;
              // Escape strings
              const str = String(val).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n").replace(/\r/g, "\\r");
              return `'${str}'`;
            })
            .join(", ");

          stream.write(`INSERT INTO \`${tableName}\` (${columns}) VALUES (${values});\n`);
        }
        stream.write(`\n`);
      }
    }

    stream.write(`SET FOREIGN_KEY_CHECKS = 1;\n`);
    stream.end();
    console.log(`Backup completed successfully! Saved to: ${backupFile}`);
    return backupFile;
  } catch (err) {
    console.error("Backup failed:", err);
    stream.end();
    throw err;
  }
}

createBackup()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
