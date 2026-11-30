const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

// Easy = 1 (Level 1), Medium = 2 (Level 2), Hard = 3 (Level 3) for the 50 uploaded Excel questions:
const EXCEL_DIFFICULTIES = [
  1, 1, 1, 1, 1, 1, // Q001 - Q006 (Easy)
  2,                // Q007 (Medium)
  1,                // Q008 (Easy)
  2,                // Q009 (Medium)
  3,                // Q010 (Hard)
  1, 1, 1,          // Q011 - Q013 (Easy)
  2,                // Q014 (Medium)
  1, 1, 1,          // Q015 - Q017 (Easy)
  2, 2,             // Q018 - Q019 (Medium)
  3,                // Q020 (Hard)
  1, 1,             // Q021 - Q022 (Easy)
  2, 2,             // Q023 - Q024 (Medium)
  1,                // Q025 (Easy)
  2, 2,             // Q026 - Q027 (Medium)
  3,                // Q028 (Hard)
  2,                // Q029 (Medium)
  1, 1,             // Q030 - Q031 (Easy)
  2, 2,             // Q032 - Q033 (Medium)
  1,                // Q034 (Easy)
  2,                // Q035 (Medium)
  3,                // Q036 (Hard)
  1, 1,             // Q037 - Q038 (Easy)
  2, 2,             // Q039 - Q040 (Medium)
  1, 1, 1, 1,       // Q041 - Q044 (Easy)
  2, 2, 2, 2, 2,    // Q045 - Q049 (Medium)
  1                 // Q050 (Easy)
];

async function cleanupAndFix() {
  console.log("=== Cleaning up Firestore to keep ONLY the 50 uploaded Excel questions ===");

  const authRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "pa1@skillizee.io", password: "787700", returnSecureToken: true }),
    }
  );
  const authData = await authRes.json();
  const idToken = authData.idToken;

  const listRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/questions?pageSize=1000`,
    { headers: { Authorization: `Bearer ${idToken}` } }
  );
  const listData = await listRes.json();
  const docs = listData.documents || [];

  let deletedCount = 0;
  let excelDocs = [];

  for (const doc of docs) {
    const docId = doc.name.split("/").pop();
    if (docId.startsWith("sci-q") || docId.startsWith("ss-q")) {
      // Delete old seed/mock question
      await fetch(`https://firestore.googleapis.com/v1/${doc.name}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      deletedCount++;
    } else {
      excelDocs.push(doc);
    }
  }

  console.log(`Deleted ${deletedCount} old seed/mock questions.`);
  console.log(`Remaining Unique Excel Questions: ${excelDocs.length}`);

  // Sort Excel questions deterministically by ID
  excelDocs.sort((a, b) => a.name.localeCompare(b.name));

  const diffCounts = { 1: 0, 2: 0, 3: 0 };

  for (let i = 0; i < excelDocs.length; i++) {
    const doc = excelDocs[i];
    const fields = doc.fields || {};
    const docName = doc.name;
    const level = EXCEL_DIFFICULTIES[i] || 1;

    diffCounts[level] = (diffCounts[level] || 0) + 1;

    const updateFields = {
      ...fields,
      grade: { stringValue: "6" },
      subjectId: { stringValue: "Science" },
      board: { stringValue: "CBSE" },
      section: { stringValue: "Section A" },
      difficulty: { integerValue: level },
    };

    await fetch(
      `https://firestore.googleapis.com/v1/${docName}?updateMask.fieldPaths=grade&updateMask.fieldPaths=subjectId&updateMask.fieldPaths=board&updateMask.fieldPaths=section&updateMask.fieldPaths=difficulty`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fields: updateFields }),
      }
    );
  }

  console.log("\n=== EXACT BREAKDOWN OF YOUR 50 EXCEL QUESTIONS ===");
  console.log(`Level 1 (Easy): ${diffCounts[1]} Questions`);
  console.log(`Level 2 (Medium): ${diffCounts[2]} Questions`);
  console.log(`Level 3 (Hard): ${diffCounts[3]} Questions`);
  console.log(`TOTAL: ${diffCounts[1] + diffCounts[2] + diffCounts[3]} Questions`);
}

cleanupAndFix().catch(console.error);
