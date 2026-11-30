const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

const usersToCreate = [
  { email: "teacher1@zeeprep.com", password: "password123", name: "Physics Teacher", role: "teacher", subject: "Physics" },
  { email: "teacher2@zeeprep.com", password: "password123", name: "Chemistry Teacher", role: "teacher", subject: "Chemistry" },
  { email: "student1@zeeprep.com", password: "password123", name: "Aarav Sharma", role: "student", grade: "6" },
  { email: "student2@zeeprep.com", password: "password123", name: "Ananya Patel", role: "student", grade: "7" },
  { email: "student3@zeeprep.com", password: "password123", name: "Rohan Verma", role: "student", grade: "8" },
  { email: "admin1@zeeprep.com", password: "password123", name: "School Administrator", role: "admin" },
  { email: "superadmin@zeeprep.com", password: "password123", name: "Super Admin", role: "superadmin" },
];

async function createAccounts() {
  console.log("Starting creation of 10 Firebase users...\n");

  for (const u of usersToCreate) {
    try {
      console.log(`Processing: ${u.email}...`);

      // 1. Try Signing Up via Firebase Auth REST API
      let res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: u.email,
            password: u.password,
            returnSecureToken: true,
          }),
        }
      );

      let data = await res.json();

      // If user already exists, sign in to get their idToken & uid
      if (data.error && data.error.message.includes("EMAIL_EXISTS")) {
        console.log(`  Account already exists in Auth. Signing in to sync profile...`);
        res = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: u.email,
              password: u.password,
              returnSecureToken: true,
            }),
          }
        );
        data = await res.json();
      }

      if (data.error) {
        console.error(`  ❌ Error for ${u.email}:`, data.error.message);
        continue;
      }

      const { localId: uid, idToken } = data;
      console.log(`  ✅ Auth OK! UID: ${uid}`);

      // 2. Write User profile document to Firestore REST API
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=name&updateMask.fieldPaths=email&updateMask.fieldPaths=role&updateMask.fieldPaths=status&updateMask.fieldPaths=classIds&updateMask.fieldPaths=subjectIds&updateMask.fieldPaths=grade&updateMask.fieldPaths=updatedAt`;

      const firestoreDoc = {
        fields: {
          uid: { stringValue: uid },
          name: { stringValue: u.name },
          email: { stringValue: u.email },
          role: { stringValue: u.role },
          status: { stringValue: "active" },
          classIds: { arrayValue: { values: [{ stringValue: u.grade ? `class-${u.grade}` : "class-10a" }] } },
          subjectIds: u.subject ? { arrayValue: { values: [{ stringValue: u.subject }] } } : { arrayValue: { values: [] } },
          grade: u.grade ? { stringValue: u.grade } : { stringValue: "10" },
          createdAt: { timestampValue: new Date().toISOString() },
          updatedAt: { timestampValue: new Date().toISOString() },
          createdBy: { stringValue: "seed-script" }
        }
      };

      const fsRes = await fetch(firestoreUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify(firestoreDoc)
      });

      const fsData = await fsRes.json();

      if (fsData.error) {
        console.error(`  ❌ Firestore write failed:`, fsData.error.message);
      } else {
        console.log(`  🎉 Firestore profile saved successfully!`);
      }

    } catch (err) {
      console.error(`  ❌ Failed for ${u.email}:`, err.message);
    }
  }

  console.log("\nFinished seeding 10 Firebase accounts!");
}

createAccounts();
