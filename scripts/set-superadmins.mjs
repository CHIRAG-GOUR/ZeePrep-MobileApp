// Creates or updates superadmin accounts with a password you choose (never stored in a file).
//
//   node scripts/set-superadmins.mjs email=ZP-SUP-0003 [email=ZP-SUP-0004 ...]
//
// Prompts for the password without echoing it (keeps it out of shell history).
// --password=<pw> or ZP_PASSWORD still work for non-interactive use.
//
// Uses the token-guarded provisionAccounts function; its token is read from the git-ignored
// functions/.env.zeeprep01. Roles live in Firestore profiles; no email is hard-coded anywhere.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const pairs = args.filter((a) => !a.startsWith("--")).map((a) => a.split("="));
const password = (args.find((a) => a.startsWith("--password=")) || "").slice("--password=".length)
  || process.env.ZP_PASSWORD || (pairs.length && process.stdin.isTTY ? await askHidden("Password: ") : "");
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

function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    let value = "";
    const onData = (buf) => {
      for (const ch of buf.toString("utf8")) {
        if (ch === "\u0003") process.exit(130); // Ctrl+C
        if (ch === "\r" || ch === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        value = ch === "\u007f" || ch === "\b" ? value.slice(0, -1) : value + ch;
      }
    };
    process.stdin.on("data", onData);
  });
}
