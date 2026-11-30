const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

const accountsToProvision = [
  {
    email: "pa1@skillizee.io",
    password: "787700",
    name: "Super Admin",
    role: "superadmin",
    grade: "12",
    classIds: ["class-6", "class-7", "class-8", "class-9", "class-10", "class-11", "class-12"],
    subjectIds: ["All Subjects"],
  },
  {
    email: "teacher.pa1@skillizee.io",
    password: "787700",
    name: "PA1 Teacher",
    role: "teacher",
    grade: "6",
    classIds: ["6", "class-6"],
    subjectIds: ["Science", "Physics", "Chemistry", "Mathematics"],
  },
  {
    email: "student.pa1@skillizee.io",
    password: "787700",
    name: "PA1 Student",
    role: "student",
    grade: "6",
    classIds: ["6", "class-6"],
    subjectIds: ["Science", "Mathematics"],
  },
];

async function setupAccounts() {
  console.log("=== Provisioning Clean PA1 Accounts ===");

  for (const acc of accountsToProvision) {
    console.log(`\nProcessing ${acc.email} (${acc.role})...`);
    try {
      // Sign up or Sign in
      let res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: acc.email,
            password: acc.password,
            returnSecureToken: true,
          }),
        }
      );
      let data = await res.json();

      if (data.error && data.error.message.includes("EMAIL_EXISTS")) {
        console.log("  Account exists, signing in to update profile...");
        res = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: acc.email,
              password: acc.password,
              returnSecureToken: true,
            }),
          }
        );
        data = await res.json();
      }

      if (data.error) {
        console.error(`  ❌ Failed for ${acc.email}:`, data.error.message);
        continue;
      }

      const { localId: uid, idToken } = data;
      console.log(`  ✅ Auth Token OK! UID: ${uid}`);

      // Create/Update Firestore Profile
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=name&updateMask.fieldPaths=email&updateMask.fieldPaths=role&updateMask.fieldPaths=status&updateMask.fieldPaths=classIds&updateMask.fieldPaths=subjectIds&updateMask.fieldPaths=grade&updateMask.fieldPaths=updatedAt`;

      const firestoreDoc = {
        fields: {
          uid: { stringValue: uid },
          name: { stringValue: acc.name },
          email: { stringValue: acc.email },
          role: { stringValue: acc.role },
          status: { stringValue: "active" },
          grade: { stringValue: acc.grade },
          classIds: {
            arrayValue: {
              values: acc.classIds.map((c) => ({ stringValue: c })),
            },
          },
          subjectIds: {
            arrayValue: {
              values: acc.subjectIds.map((s) => ({ stringValue: s })),
            },
          },
          createdAt: { timestampValue: new Date().toISOString() },
          updatedAt: { timestampValue: new Date().toISOString() },
          createdBy: { stringValue: "system" },
        },
      };

      const fsRes = await fetch(firestoreUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(firestoreDoc),
      });

      const fsData = await fsRes.json();
      if (fsData.error) {
        console.error(`  ❌ Firestore write failed:`, fsData.error.message);
      } else {
        console.log(`  🎉 Firestore profile updated successfully for ${acc.role}!`);
      }
    } catch (err) {
      console.error(`  ❌ Unexpected error:`, err.message);
    }
  }

  console.log("\n=== Account Provisioning Complete ===");
}

setupAccounts();
