const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

async function deduplicateQuestions() {
  console.log("=== Starting Firestore Question Deduplication ===");

  try {
    // 1. Sign in as pa1@skillizee.io to get idToken
    const authRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "pa1@skillizee.io", password: "787700", returnSecureToken: true }),
      }
    );
    const authData = await authRes.json();
    if (authData.error) {
      console.error("Auth error:", authData.error.message);
      return;
    }
    const idToken = authData.idToken;

    // 2. Fetch all documents in 'questions' collection using REST structuredQuery or list
    const listRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/questions?pageSize=1000`,
      {
        headers: { Authorization: `Bearer ${idToken}` },
      }
    );
    const listData = await listRes.json();

    const documents = listData.documents || [];
    console.log(`Total Question Documents in Firestore: ${documents.length}`);

    if (documents.length === 0) {
      console.log("No questions to deduplicate.");
      return;
    }

    // 3. Map documents and track unique questionText
    const seenTexts = new Map(); // questionText -> docName
    const docsToDelete = [];

    for (const doc of documents) {
      const name = doc.name; // Full document resource path
      const fields = doc.fields || {};
      const rawText = fields.questionText ? fields.questionText.stringValue : "";
      const cleanText = rawText.toLowerCase().trim();

      if (!cleanText) {
        // Delete empty questions
        docsToDelete.push(name);
        continue;
      }

      if (seenTexts.has(cleanText)) {
        // Duplicate! Mark for deletion
        docsToDelete.push(name);
      } else {
        // First occurrence -> Keep!
        seenTexts.set(cleanText, name);
      }
    }

    console.log(`Unique Questions to KEEP: ${seenTexts.size}`);
    console.log(`Duplicate Questions to DELETE: ${docsToDelete.length}`);

    // 4. Delete duplicate documents from Firestore
    let deletedCount = 0;
    for (const docName of docsToDelete) {
      const delRes = await fetch(
        `https://firestore.googleapis.com/v1/${docName}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );
      if (delRes.ok) {
        deletedCount++;
      } else {
        const errJson = await delRes.json();
        console.error(`Failed to delete ${docName}:`, errJson.error?.message);
      }
    }

    console.log(`\n🎉 Successfully deleted ${deletedCount} duplicate questions!`);
    console.log(`Final Unique Question Bank Count: ${seenTexts.size} questions remaining.`);

  } catch (err) {
    console.error("Deduplication failed:", err.message);
  }
}

deduplicateQuestions();
