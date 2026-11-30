// One-shot production rollout for zeeprep01. Run from the mobile repository root:
//
//   node scripts/go-live.mjs
//
// Needs: `firebase login` (Firebase CLI), secrets-accounts.json (git-ignored account list
// with passwords), and the website repository at ../Zee Prep (or WEBSITE_DIR).
// Every step stops the script on failure; re-running is safe (all steps are idempotent).
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

import path from "node:path";

const PROJECT = "zeeprep01";
const REGION_URL = `https://us-central1-${PROJECT}.cloudfunctions.net`;
const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914"; // public web config key
const WEBSITE_DIR = process.env.WEBSITE_DIR || path.resolve("..", "Zee Prep");


function run(cmd, opts = {}) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: "inherit", ...opts });
}
// Functions configuration as environment variables (functions/.env.<project>, git-ignored).
// Secret Manager would need the secretmanager.secrets.setIamPolicy permission on the project.
const ENV_FILE = path.join("functions", `.env.${PROJECT}`);
function writeFunctionsEnv(values) {
  const lines = Object.entries(values).map(([k, v]) => `${k}=${String(v).replace(/[\r\n]/g, "")}`);
  writeFileSync(ENV_FILE, lines.join("\n") + "\n");
}
function envValue(file, key) {
  if (!existsSync(file)) return "";
  const line = readFileSync(file, "utf8").split(/\r?\n/).find((l) => l.startsWith(`${key}=`));
  return line ? line.slice(key.length + 1).trim() : "";
}
async function postJson(url, body, headers = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    if (res.ok) return json;
    // A just-created function can answer 401/403 (non-JSON) until its public invoker binding propagates.
    if (json === null && (res.status === 401 || res.status === 403) && attempt < 12) {
      console.log(`  ${url} not reachable yet (${res.status}); retrying in 10s`);
      await new Promise((r) => setTimeout(r, 10000));
      continue;
    }
    throw new Error(`${url} -> ${res.status} ${JSON.stringify(json)}`);
  }
}

const accounts = JSON.parse(readFileSync("secrets-accounts.json", "utf8")).accounts;

// 1. Functions configuration. SMTP stays a placeholder until real Gmail credentials are put in
//    functions/.env.zeeprep01 (then: firebase deploy --only functions).
const provisionToken = randomBytes(32).toString("hex");
const functionsEnv = {
  SMTP_USER: process.env.SMTP_USER || envValue(ENV_FILE, "SMTP_USER") || "not-configured@invalid.example",
  SMTP_PASSWORD: process.env.SMTP_PASSWORD || envValue(ENV_FILE, "SMTP_PASSWORD") || "not-configured",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || envValue(".env", "EXPO_PUBLIC_GEMINI_API_KEY") || "not-configured",
  PROVISION_TOKEN: provisionToken,
};
writeFunctionsEnv(functionsEnv);

// 2. Functions + indexes (rules are deployed last, after data and clients are ready).
run("npm run build:functions");
run(`firebase deploy --only functions,firestore:indexes --project ${PROJECT} --force`);

// 3. Accounts (Admin SDK through the token-guarded provisionAccounts function).
console.log("\n# Provisioning accounts");
const { results } = await postJson(`${REGION_URL}/provisionAccounts`, { accounts }, { Authorization: `Bearer ${provisionToken}` });
console.table(results.map((r) => ({ email: r.email, loginId: r.loginId, role: r.role, action: r.action || r.error })));
if (results.some((r) => r.error)) throw new Error("Some accounts failed to provision");

// 4. Data migrations as a superadmin.
const sa = accounts.find((a) => a.role === "superadmin");
const signIn = await postJson(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
  email: sa.email, password: sa.password, returnSecureToken: true,
});
const callBackfill = (data) => postJson(`${REGION_URL}/adminBackfill`, { data }, { Authorization: `Bearer ${signIn.idToken}` });
for (const collection of ["reports", "examAttempts"]) {
  let cursor = null;
  do {
    const { result } = await callBackfill({ mode: "scopes", collection, cursor });
    console.log(`backfill ${collection}: scanned ${result.scanned}, updated ${result.updated}`);
    cursor = result.nextCursor;
  } while (cursor);
}
const lb = await callBackfill({ mode: "leaderboard" });
console.log(`leaderboard rebuilt: ${lb.result.students} students from ${lb.result.reports} reports`);

// 5. Website (hosting only; its build talks to production Firebase).
run("npm run build", { cwd: WEBSITE_DIR, env: { ...process.env, NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false" } });
run(`firebase deploy --only hosting --project ${PROJECT}`, { cwd: WEBSITE_DIR });

// 6. Security rules last: closes public access now that functions, data and website are ready.
run(`firebase deploy --only firestore:rules,storage --project ${PROJECT}`);

// 7. Retire the provisioning token.
writeFunctionsEnv({ ...functionsEnv, PROVISION_TOKEN: randomBytes(32).toString("hex") });
run(`firebase deploy --only functions:provisionAccounts --project ${PROJECT} --force`);

console.log("\nLive: https://zeeprep01.web.app");
