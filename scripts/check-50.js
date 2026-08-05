const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

async function checkDocs() {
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

  console.log("Total Questions in Firestore:", docs.length);

  docs.forEach((doc, idx) => {
    const f = doc.fields || {};
    const text = f.questionText ? f.questionText.stringValue : "";
    const diff = f.difficulty ? (f.difficulty.integerValue || f.difficulty.stringValue) : "";
    console.log(`[${idx + 1}] ID: ${doc.name.split("/").pop()} | Diff: ${diff} | Text: ${text.substring(0, 50)}`);
  });
}

checkDocs().catch(console.error);
