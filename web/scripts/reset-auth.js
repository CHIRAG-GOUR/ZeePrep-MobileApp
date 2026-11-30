const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

const usersToDelete = [
  "teacher1@zeeprep.com",
  "teacher2@zeeprep.com",
  "student1@zeeprep.com",
  "student2@zeeprep.com",
  "student3@zeeprep.com",
  "admin1@zeeprep.com",
  "superadmin@zeeprep.com"
];

async function resetAuth() {
  console.log("Starting reset process...");
  
  // 1. Delete old demo users
  for (const email of usersToDelete) {
    try {
      console.log(`Deleting ${email}...`);
      let res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: "password123", returnSecureToken: true }),
        }
      );
      let data = await res.json();
      
      if (data.error) {
        console.log(`  User not found or error: ${data.error.message}`);
        continue;
      }
      
      const { localId: uid, idToken } = data;
      
      // Delete from Firestore
      const fsUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`;
      await fetch(fsUrl, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${idToken}` }
      });
      console.log(`  Deleted from Firestore.`);
      
      // Delete from Auth
      await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        }
      );
      console.log(`  Deleted from Auth.`);
    } catch (err) {
      console.log(`  Failed: ${err.message}`);
    }
  }

  // 2. Create pa1@skillizee.io
  console.log("\nCreating pa1@skillizee.io...");
  try {
    let res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "pa1@skillizee.io",
          password: "787700",
          returnSecureToken: true,
        }),
      }
    );
    let data = await res.json();

    if (data.error && data.error.message.includes("EMAIL_EXISTS")) {
      console.log("  Account exists, signing in...");
      res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "pa1@skillizee.io", password: "787700", returnSecureToken: true }),
        }
      );
      data = await res.json();
    }

    if (data.error) {
      console.error("  ❌ Failed to create/sign in:", data.error.message);
      return;
    }

    const { localId: uid, idToken } = data;
    console.log(`  ✅ Auth OK! UID: ${uid}`);

    // Create Firestore Document
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=name&updateMask.fieldPaths=email&updateMask.fieldPaths=role&updateMask.fieldPaths=status&updateMask.fieldPaths=classIds&updateMask.fieldPaths=subjectIds&updateMask.fieldPaths=grade&updateMask.fieldPaths=updatedAt`;
    
    const firestoreDoc = {
      fields: {
        uid: { stringValue: uid },
        name: { stringValue: "Super Admin" },
        email: { stringValue: "pa1@skillizee.io" },
        role: { stringValue: "superadmin" },
        status: { stringValue: "active" },
        classIds: { arrayValue: { values: [
          { stringValue: "class-6" },
          { stringValue: "class-7" },
          { stringValue: "class-8" },
          { stringValue: "class-9" },
          { stringValue: "class-10" },
          { stringValue: "class-11" },
          { stringValue: "class-12" }
        ] } },
        subjectIds: { arrayValue: { values: [{ stringValue: "All Subjects" }] } },
        grade: { stringValue: "12" },
        createdAt: { timestampValue: new Date().toISOString() },
        updatedAt: { timestampValue: new Date().toISOString() },
        createdBy: { stringValue: "system" }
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
    console.log(`  Failed: ${err.message}`);
  }
}

resetAuth();
