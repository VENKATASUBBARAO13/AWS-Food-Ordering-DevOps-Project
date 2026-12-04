import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
const required = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"];
for (const name of required) {
  if (!process.env[name]) throw new Error("Missing environment variable: " + name);
}
export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL_CA ? { ca: readFileSync(process.env.DB_SSL_CA, "utf8"), rejectUnauthorized: true, verifyIdentity: true } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 5000,
  queueLimit: 50
});
