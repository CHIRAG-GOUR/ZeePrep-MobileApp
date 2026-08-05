const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

// Easy = 1 (Level 1), Medium = 2 (Level 2), Hard = 3 (Level 3)
const DIFFICULTY_MAP = {
  1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1,
  7: 2, 8: 1, 9: 2, 10: 3,
  11: 1, 12: 1, 13: 1, 14: 2, 15: 1, 16: 1, 17: 1, 18: 2, 19: 2, 20: 3,
  21: 1, 22: 1, 23: 2, 24: 2, 25: 1, 26: 2, 27: 2, 28: 3, 29: 2, 30: 1,
  31: 1, 32: 2, 33: 2, 34: 1, 35: 2, 36: 3, 37: 1, 38: 1, 39: 2, 40: 2,
  41: 1, 42: 1, 43: 1, 44: 1, 45: 2, 46: 2, 47: 2, 48: 2, 49: 2, 50: 1,
};

async function fixQuestions() {
  console.log("=== Updating Firestore Questions with Grade 6 Science & Levels 1, 2, 3 ===");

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

  console.log(`Found ${docs.length} total questions in Firestore.`);

  let updatedCount = 0;

  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    const fields = doc.fields || {};
    const docName = doc.name;

    const qNum = i + 1;
    const level = DIFFICULTY_MAP[qNum] || ((i % 3) + 1);

    const updateFields = {
      ...fields,
      grade: { stringValue: "6" },
      subjectId: { stringValue: "Science" },
      board: { stringValue: "CBSE" },
      section: { stringValue: "Section A" },
      difficulty: { integerValue: level },
    };

    const patchRes = await fetch(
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

    if (patchRes.ok) {
      updatedCount++;
    } else {
      console.error(`Failed to patch ${docName}`);
    }
  }

  console.log(`🎉 Successfully updated all ${updatedCount} questions!`);
}

fixQuestions().catch(console.error);
