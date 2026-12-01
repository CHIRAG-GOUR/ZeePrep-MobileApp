// Creates or updates superadmin accounts with a password you choose (never stored in a file).
//
//   node scripts/set-superadmins.mjs --password=<password> email=ZP-SUP-0003 [email=ZP-SUP-0004 ...]
//
// Uses the token-guarded provisionAccounts function; its token is read from the git-ignored
// functions/.env.zeeprep01. Roles live in Firestore profiles; no email is hard-coded anywhere.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const password = (args.find((a) => a.startsWith("--password=")) || "").slice("--password=".length) || process.env.ZP_PASSWORD || "";
const pairs = args.filter((a) => !a.startsWith("--")).map((a) => a.split("="));
if (password.length < 6 || pairs.length === 0 || pairs.some(([e, id]) => !e?.includes("@") || !id)) {
  console.error("Usage: node scripts/set-superadmins.mjs --password=<min 6 chars> email=ZP-SUP-0003 [more]");
  process.exit(1);
}
const env = readFileSync("functions/.env.zeeprep01", "utf8");
const token = (env.match(/^PROVISION_TOKEN=(.+)$/m) || [])[1]?.trim();
if (!token) throw new Error("PROVISION_TOKEN missing in functions/.env.zeeprep01");

const accounts = pairs.map(([email, loginId]) => ({
  email: email.trim().toLowerCase(),
  password,
  role: "superadmin",
  loginId: loginId.trim().toUpperCase(),
  name: `Super Admin (${email.split("@")[0]})`,
}));
const res = await fetch("https://us-central1-zeeprep01.cloudfunctions.net/provisionAccounts", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ accounts }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) throw new Error(`provisionAccounts -> ${res.status} ${JSON.stringify(body)}`);
for (const r of body.results) console.log(r.error ? `FAILED ${r.email}: ${r.error}` : `${r.action.padEnd(8)} ${r.email}  Login ID ${r.loginId}  role ${r.role}`);
