import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env is loaded regardless of current working directory
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

const rawHost = (process.env.DB_HOST || "localhost").trim();
// Strip PHP persistent connection prefix "p:" if present
const host = rawHost.replace(/^p:/i, "") || "localhost";
const user = (process.env.DB_USER || "paha_crm2025").trim();
const password = (process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "2sp#b!h3zTThLZ68").trim();
const database = (process.env.DB_NAME || "paha_crm2025").trim();

let activePool = mysql.createPool({
  host,
  user,
  password,
  database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

let checked = false;

async function checkPool() {
  if (checked) return;
  try {
    await activePool.query("SELECT 1");
    checked = true;
  } catch (err) {
    if (
      (err.code === "ER_ACCESS_DENIED_ERROR" || err.code === "ER_BAD_DB_ERROR") &&
      (host === "localhost" || host === "127.0.0.1")
    ) {
      console.warn(`[DB] Primary credentials (${user}@${database}) failed on local dev. Auto-connecting to local XAMPP (root@pahal_crm)...`);
      try {
        const localPool = mysql.createPool({
          host: "localhost",
          user: "root",
          password: "",
          database: "pahal_crm",
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0,
        });
        await localPool.query("SELECT 1");
        console.log("[DB] Connected to local XAMPP database (pahal_crm) successfully.");
        activePool = localPool;
      } catch (err2) {
        console.error("[DB] Local fallback also failed:", err2.message);
      }
    }
    checked = true;
  }
}

export const pool = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof activePool[prop] === "function") {
        return async (...args) => {
          await checkPool();
          return activePool[prop](...args);
        };
      }
      return activePool[prop];
    },
  }
);

export default pool;