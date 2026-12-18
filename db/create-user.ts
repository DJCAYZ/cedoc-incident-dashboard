/**
 * Create an account from the command line. Use it for the first CEDOC admin;
 * after that, admins create accounts on the Accounts page.
 *
 *   npm run user:create -- <username> "<Full Name>" [admin|encoder]
 *
 * Writes to DATABASE_URL. Prints a generated password once.
 */
import "dotenv/config";
import { Client } from "pg";
import { generatePassword, hashPassword } from "../lib/password";

async function main() {
  const [rawUsername, displayName, role = "admin"] = process.argv.slice(2);
  const username = rawUsername?.trim().toLowerCase();

  if (!username || !displayName) {
    throw new Error('Usage: npm run user:create -- <username> "<Full Name>" [admin|encoder]');
  }
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new Error("Username must be 3-32 characters: lowercase letters, numbers, dot, dash or underscore.");
  }
  if (role !== "admin" && role !== "encoder") throw new Error("Role must be admin or encoder.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");

  const password = generatePassword();
  const pg = new Client({ connectionString: process.env.DATABASE_URL });
  await pg.connect();
  try {
    const existing = await pg.query("SELECT 1 FROM users WHERE username = $1", [username]);
    if (existing.rowCount) throw new Error(`The username "${username}" already exists.`);

    await pg.query(
      "INSERT INTO users (username, display_name, password_hash, role, active, created_at) VALUES ($1, $2, $3, $4, true, $5)",
      [username, displayName, await hashPassword(password), role, Date.now()]
    );
  } finally {
    await pg.end();
  }

  console.log(`Created ${role} account.`);
  console.log(`  Username: ${username}`);
  console.log(`  Password: ${password}`);
  console.log("Change the password after signing in (Password button in the header).");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
