// Sends one test email through the live sendEmail Cloud Function as the first superadmin
// in secrets-accounts.json. Usage: node scripts/send-test-email.mjs you@example.com
import { readFileSync } from "node:fs";

const to = process.argv[2];
if (!to || !to.includes("@")) {
  console.error("Usage: node scripts/send-test-email.mjs <recipient email>");
  process.exit(1);
}
const KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914"; // public web config key
const sa = JSON.parse(readFileSync("secrets-accounts.json", "utf8")).accounts.find((a) => a.role === "superadmin");

const auth = await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: sa.email, password: sa.password, returnSecureToken: true }),
})).json();
if (!auth.idToken) throw new Error(`Superadmin sign-in failed: ${JSON.stringify(auth.error)}`);

const res = await fetch("https://us-central1-zeeprep01.cloudfunctions.net/sendEmail", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.idToken}` },
  body: JSON.stringify({
    to,
    subject: "ZeePrep email is working",
    text: "This is a test message from the ZeePrep platform (sendEmail Cloud Function).",
  }),
});
console.log(res.status, await res.text());
