const { spawn } = require("child_process");

function renderProgressBar(percentage, statusText) {
  const barLength = 30;
  const filledLength = Math.round((barLength * percentage) / 100);
  const bar = "█".repeat(filledLength) + "░".repeat(barLength - filledLength);
  
  const paddedPct = String(percentage).padStart(3, " ");
  process.stdout.write(`\r\x1b[K\x1b[36m[${bar}]\x1b[0m \x1b[33m${paddedPct}%\x1b[0m | \x1b[32m${statusText}\x1b[0m`);
}

function runDeployWithProgress() {
  console.log("\x1b[1m\x1b[35m=== Starting ZeePrep Firebase Deployment with Live Progress ===\x1b[0m\n");
  
  renderProgressBar(5, "Initializing Firebase CLI...");

  const isWindows = process.platform === "win32";
  const cmd = isWindows ? "npx.cmd" : "npx";
  const args = ["firebase", "deploy"];

  const child = spawn(cmd, args, { shell: true });

  let currentPercent = 5;

  child.stdout.on("data", (data) => {
    const text = data.toString();

    if (text.includes("Preparing codebase") || text.includes("preparing")) {
      currentPercent = Math.max(currentPercent, 15);
      renderProgressBar(currentPercent, "Preparing codebase & environment...");
    } else if (text.includes("Creating an optimized production build") || text.includes("Compiled successfully")) {
      currentPercent = Math.max(currentPercent, 30);
      renderProgressBar(currentPercent, "Building Next.js production bundle...");
    } else if (text.includes("Building a Cloud Function") || text.includes("Loading and analyzing")) {
      currentPercent = Math.max(currentPercent, 50);
      renderProgressBar(currentPercent, "Packaging Cloud Functions backend...");
    } else if (text.includes("uploading") || text.includes("Uploading") || text.includes("deploying")) {
      currentPercent = Math.max(currentPercent, 70);
      renderProgressBar(currentPercent, "Uploading deployment bundle to Firebase...");
    } else if (text.includes("releasing") || text.includes("Hosting") || text.includes("firestore")) {
      currentPercent = Math.max(currentPercent, 88);
      renderProgressBar(currentPercent, "Updating Firebase CDN Hosting & Rules...");
    } else if (text.includes("Deploy complete!") || text.includes("Successful")) {
      currentPercent = 100;
      renderProgressBar(100, "Deployment Complete!");
    }
  });

  child.stderr.on("data", (data) => {
    const text = data.toString();
    if (text.includes("Deploying")) {
      currentPercent = Math.min(95, currentPercent + 5);
      renderProgressBar(currentPercent, "Deploying resources to Firebase...");
    }
  });

  child.on("close", (code) => {
    console.log("\n");
    if (code === 0) {
      renderProgressBar(100, "Firebase Deployment Succeeded Successfully!");
      console.log("\n\x1b[1m\x1b[32m✔ ZeePrep application is live on Firebase Hosting!\x1b[0m\n");
    } else {
      console.log(`\x1b[1m\x1b[31m✖ Deployment exited with code ${code}\x1b[0m\n`);
    }
  });
}

runDeployWithProgress();
