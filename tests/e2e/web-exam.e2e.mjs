// End-to-end test of the website exam flow against the Firebase Emulator Suite.
//
//   npm run test:e2e:web
//
// Student signs in -> opens an exam -> starts it (server attempt) -> answers -> submits
// (server scoring) -> sees the report. A teacher then signs in and loads the monitor.
// Asserts both what the browser shows and what Firestore stored.
//
// Needs: Google Chrome installed, the website at ../Zee Prep (or WEBSITE_DIR), Java 21+.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, createWriteStream } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const admin = require("../../functions/node_modules/firebase-admin");

const here = path.dirname(fileURLToPath(import.meta.url));
const WEBSITE_DIR = process.env.WEBSITE_DIR || path.resolve(here, "..", "..", "..", "Zee Prep");
const PORT = Number(process.env.E2E_PORT || 3123);
const BASE = `http://localhost:${PORT}`;
const PROJECT_ID = process.env.GCLOUD_PROJECT || "demo-zeeprep";
const ARTIFACTS = process.env.E2E_ARTIFACTS || path.join(os.tmpdir(), "zeeprep-e2e");
mkdirSync(ARTIFACTS, { recursive: true });

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error("Run through `npm run test:e2e:web` (needs the auth, firestore and functions emulators).");
  process.exit(1);
}
admin.initializeApp({ projectId: PROJECT_ID });
const db = admin.firestore();

const STUDENT = { uid: "e2e_student", email: "student@e2e.test", password: "Student#12345" };
const TEACHER = { uid: "e2e_teacher", email: "teacher@e2e.test", password: "Teacher#12345" };
const EXAM_ID = "e2e_exam";

async function seed() {
  for (const u of [STUDENT, TEACHER]) {
    await admin.auth().createUser({ uid: u.uid, email: u.email, password: u.password, emailVerified: true }).catch(() => {});
  }
  await db.doc(`users/${STUDENT.uid}`).set({ uid: STUDENT.uid, name: "E2E Student", email: STUDENT.email, role: "student", status: "active", grade: "10", section: "A" });
  await db.doc(`users/${TEACHER.uid}`).set({ uid: TEACHER.uid, name: "E2E Teacher", email: TEACHER.email, role: "teacher", status: "active", grade: "10", classIds: ["10"] });
  const questions = [
    { id: "e2e_q1", questionText: "Capital of France?", questionType: "mcq", options: [{ id: "e2e_q1_a", text: "Paris" }, { id: "e2e_q1_b", text: "Berlin" }], correctAnswer: "e2e_q1_a", marks: 4 },
    { id: "e2e_q2", questionText: "Largest planet?", questionType: "mcq", options: [{ id: "e2e_q2_a", text: "Mars" }, { id: "e2e_q2_b", text: "Jupiter" }], correctAnswer: "e2e_q2_b", marks: 4 },
    { id: "e2e_q3", questionText: "Boiling point of water at sea level (C)?", questionType: "mcq", options: [{ id: "e2e_q3_a", text: "100" }, { id: "e2e_q3_b", text: "90" }], correctAnswer: "e2e_q3_a", marks: 2 },
  ];
  for (const q of questions) await db.doc(`questions/${q.id}`).set(q);
  await db.doc(`exams/${EXAM_ID}`).set({
    title: "E2E Science Check", subject: "Science", grade: "10", status: "published", duration: 20,
    maxAttempts: 1, totalMarks: 10, questionIds: questions.map((q) => q.id), createdBy: TEACHER.uid,
  });
}

function startWebsite() {
  const child = spawn("npx", ["next", "dev", "-p", String(PORT)], {
    cwd: WEBSITE_DIR,
    shell: true,
    env: {
      ...process.env,
      NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT_ID,
      // The website's Admin SDK must not pick up emulator hosts meant for this script.
      FIRESTORE_EMULATOR_HOST: "",
      FIREBASE_AUTH_EMULATOR_HOST: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const log = createWriteStream(path.join(ARTIFACTS, "next-dev.log"));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  return child;
}

async function waitForHttp(url, timeoutMs) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      // The first request triggers Next's compile and can 404 until the route is ready.
      const res = await fetch(url);
      if (res.status === 200) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function signIn(page, user, roleTab) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: roleTab }).click();
  await page.fill("#email", user.email);
  await page.fill("#password", user.password);
  await page.locator('form button[type="submit"]').first().click();
}

const steps = [];
function step(name) {
  steps.push(name);
  console.log(`- ${name}`);
}

async function main() {
  await seed();
  const web = startWebsite();
  let browser;
  let page;
  try {
    step("website dev server starts against the emulators");
    await waitForHttp(`${BASE}/login`, 180000);

    browser = await chromium.launch({ channel: "chrome", headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

    step("student signs in");
    await signIn(page, STUDENT, "Student Login");
    await page.waitForURL(/\/student/, { timeout: 60000 });

    step("student opens the exam and starts it (server attempt)");
    await page.goto(`${BASE}/exam/sample?id=${EXAM_ID}`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Start Examination/ }).click({ timeout: 60000 });
    await page.getByText(/Capital of France|Largest planet|Boiling point/).first().waitFor({ timeout: 60000 });

    step("student answers two questions correctly and one wrong");
    const wanted = { "Capital of France?": "Paris", "Largest planet?": "Jupiter", "Boiling point of water at sea level (C)?": "90" };
    for (let i = 0; i < 3; i++) {
      for (const [q, a] of Object.entries(wanted)) {
        if (await page.getByText(q, { exact: true }).isVisible().catch(() => false)) {
          // Option buttons are named "<letter> <text>".
          await page.getByRole("button", { name: new RegExp(`^[A-H]\\s*${a}$`) }).click();
        }
      }
      if (i < 2) await page.getByRole("button", { name: /Save & Next/ }).click();
    }

    step("autosave reaches the server");
    const attemptId = `${STUDENT.uid}_${EXAM_ID}`;
    await page.waitForTimeout(6500);
    const saved = (await db.doc(`examAttempts/${attemptId}`).get()).data();
    if (!saved || Object.keys(saved.answers || {}).length < 3) throw new Error(`autosave missing: ${JSON.stringify(saved?.answers)}`);

    step("student submits; the server scores and opens the report");
    await page.getByRole("button", { name: /Submit Exam|^Submit$/ }).first().click();
    await page.getByRole("button", { name: "Yes, Submit Final Exam" }).click();
    await page.waitForURL(/\/student\/results\?id=/, { timeout: 60000 });

    const report = (await db.doc(`reports/${attemptId}`).get()).data();
    if (!report) throw new Error("report was not written");
    const expect = { correctAnswers: 2, incorrectAnswers: 1, unattempted: 0, obtainedMarks: 8, totalMarks: 10 };
    for (const [k, v] of Object.entries(expect)) {
      if (report[k] !== v) throw new Error(`report.${k} = ${report[k]}, expected ${v}`);
    }

    step("results page shows the server report");
    await page.getByText("E2E Science Check").first().waitFor({ timeout: 30000 });

    step("a second submit attempt is refused (max attempts 1)");
    await page.goto(`${BASE}/exam/sample?id=${EXAM_ID}`, { waitUntil: "domcontentloaded" });
    await page.getByText(/already|attempt/i).first().waitFor({ timeout: 30000 });

    step("teacher signs in and opens the live monitor");
    await context.clearCookies();
    await page.evaluate(() => { try { localStorage.clear(); indexedDB.deleteDatabase("firebaseLocalStorageDb"); } catch {} });
    await signIn(page, TEACHER, "Teacher Login");
    await page.waitForURL(/\/teacher/, { timeout: 60000 });
    await page.goto(`${BASE}/teacher/monitor`, { waitUntil: "domcontentloaded" });
    await page.getByText(/E2E Student|e2e_student/).first().waitFor({ timeout: 60000 });

    const permissionErrors = consoleErrors.filter((e) => /permission|insufficient/i.test(e));
    if (permissionErrors.length) throw new Error(`Firestore permission errors in console:\n${permissionErrors.slice(0, 5).join("\n")}`);

    console.log(`\nE2E PASSED (${steps.length} steps)`);
  } catch (err) {
    if (page) await page.screenshot({ path: path.join(ARTIFACTS, "failure.png"), fullPage: true }).catch(() => {});
    console.error(`\nE2E FAILED at step: ${steps[steps.length - 1]}\n${err.stack || err}`);
    console.error(`Screenshot: ${path.join(ARTIFACTS, "failure.png")}`);
    process.exitCode = 1;
  } finally {
    await browser?.close().catch(() => {});
    // Kill the whole dev-server tree synchronously; a leftover server keeps the port busy.
    if (process.platform === "win32" && web.pid) spawnSync("taskkill", ["/pid", String(web.pid), "/T", "/F"]);
    else web.kill();
  }
}

main();
