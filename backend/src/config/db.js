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
const configuredUser = (process.env.DB_USER || "paha_crm2025").trim();
const rawPassword = process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "2sp#b!h3zTThLZ68";
// Strip outer quotes if enclosed
const configuredPassword = String(rawPassword).replace(/^["']|["']$/g, "").trim();
const configuredDatabase = (process.env.DB_NAME || "paha_crm2025").trim();
const configuredPort = Number(process.env.DB_PORT) || 3306;

function createConnectionPool(options) {
  return mysql.createPool({
    host: options.host || host,
    port: options.port || configuredPort,
    user: options.user,
    password: options.password,
    database: options.database,
    waitForConnections: true,
    connectionLimit: 15,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  });
}

let activePool = createConnectionPool({
  user: configuredUser,
  password: configuredPassword,
  database: configuredDatabase,
});

let checked = false;
let checkPromise = null;

async function checkPool() {
  if (checked) return;
  if (checkPromise) return checkPromise;

  checkPromise = (async () => {
    // 1. First, test primary configured credentials (Live Host server credentials)
    try {
      await activePool.query("SELECT 1");
      console.log(`[DB] Connected to primary MySQL database [${configuredDatabase}] as [${configuredUser}] on [${host}].`);
      checked = true;
      return;
    } catch (primaryErr) {
      const isLocalHost = host === "localhost" || host === "127.0.0.1";
      if (!isLocalHost) {
        console.error(`[DB] Connection failed to remote DB [${configuredDatabase}] on [${host}]:`, primaryErr.message);
        checked = true;
        return;
      }

      console.warn(`[DB] Primary credentials (${configuredUser}@${configuredDatabase}) failed on local host: ${primaryErr.message}`);
      console.log("[DB] Attempting automatic local development MySQL / Beekeeper fallback...");

      // Candidate local configurations for Beekeeper / XAMPP / local MySQL
      const localCandidates = [
        { user: "root", password: "", database: configuredDatabase, label: `Beekeeper / local root (no password) -> ${configuredDatabase}` },
        { user: "root", password: "root", database: configuredDatabase, label: `local root:root -> ${configuredDatabase}` },
        { user: "root", password: "", database: "pahal_crm", label: "local XAMPP root -> pahal_crm" },
        { user: "root", password: "root", database: "pahal_crm", label: "local root:root -> pahal_crm" },
      ];

      for (const candidate of localCandidates) {
        try {
          const testPool = createConnectionPool(candidate);
          await testPool.query("SELECT 1");
          console.log(`[DB] Successfully connected using fallback: ${candidate.label}`);
          activePool = testPool;
          checked = true;
          return;
        } catch (candidateErr) {
          // Continue to next candidate
        }
      }

      console.error("[DB] All local database connection attempts failed. Please ensure MySQL is running in Beekeeper / local server.");
      checked = true;
    }
  })();

  return checkPromise;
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
