import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";
import sql from "mssql";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const input = createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();

async function ask(label) {
  process.stdout.write(label);
  const { value = "" } = await lines.next();
  return value;
}

const firstName = (await ask("First name: ")).trim();
const lastName = (await ask("Last name: ")).trim();
const email = (await ask("Email: ")).trim().toLowerCase();
const password = await ask("Password: ");
input.close();

if (!firstName || !lastName || !/^\S+@\S+\.\S+$/.test(email)) {
  console.error("First name, last name and a valid email are required.");
  process.exit(1);
}
if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
  console.error(`Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`);
  process.exit(1);
}

const salt = randomBytes(16);
const passwordHash = `scrypt:${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;

const pool = new sql.ConnectionPool({
  server: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 1433),
  database: process.env.DB_DATABASE,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: process.env.DB_ENCRYPT !== "false",
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === "true",
  },
});

try {
  await pool.connect();
  const result = await pool
    .request()
    .input("FirstName", sql.NVarChar(100), firstName)
    .input("LastName", sql.NVarChar(100), lastName)
    .input("Email", sql.NVarChar(254), email)
    .input("PasswordHash", sql.VarChar(255), passwordHash)
    .input("RoleCode", sql.VarChar(30), "SuperAdmin")
    .execute("dbo.CreateUser");
  console.log(`User ${result.recordset[0].userId} created.`);
} catch (error) {
  console.error(error.number === 2627 ? "A user with that email already exists." : error.message);
  process.exitCode = 1;
} finally {
  await pool.close();
}
