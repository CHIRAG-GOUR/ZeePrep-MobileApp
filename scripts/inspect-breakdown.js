const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

async function inspectQuestions() {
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

  const diffs = {};
  const grades = {};
  const subjects = {};
  const boards = {};
  const sections = {};

  docs.forEach((doc) => {
    const f = doc.fields || {};
    const diff = f.difficulty ? (f.difficulty.integerValue || f.difficulty.stringValue) : "undefined";
    const grade = f.grade ? f.grade.stringValue : "undefined";
    const subj = f.subjectId ? f.subjectId.stringValue : "undefined";
    const brd = f.board ? f.board.stringValue : "undefined";
    const sec = f.section ? f.section.stringValue : "undefined";

    diffs[diff] = (diffs[diff] || 0) + 1;
    grades[grade] = (grades[grade] || 0) + 1;
    subjects[subj] = (subjects[subj] || 0) + 1;
    boards[brd] = (boards[brd] || 0) + 1;
    sections[sec] = (sections[sec] || 0) + 1;
  });

  console.log("Breakdown by Difficulty (Level 1/2/3):", diffs);
  console.log("Breakdown by Grade:", grades);
  console.log("Breakdown by Subject:", subjects);
  console.log("Breakdown by Board:", boards);
  console.log("Breakdown by Section:", sections);
}

inspectQuestions().catch(console.error);
