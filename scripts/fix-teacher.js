const API_KEY = "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914";
const PROJECT_ID = "zeeprep01";

async function fixTeacher() {
  const passwordsToTry = ["demo1234", "password123", "teacher123", "password"];
  
  for (const pw of passwordsToTry) {
    console.log(`Trying sign in for teacher@zeeprep.com with password: ${pw}...`);
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "teacher@zeeprep.com",
          password: pw,
          returnSecureToken: true,
        }),
      }
    );

    const data = await res.json();
    if (data.idToken) {
      console.log(`  🎉 Success with password: ${pw}! UID: ${data.localId}`);

      // Now set password to demo1234 so it matches the demo button
      if (pw !== "demo1234") {
        console.log(`  Updating password to demo1234...`);
        const updateRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              idToken: data.idToken,
              password: "demo1234",
              returnSecureToken: true
            }),
          }
        );
        const updateData = await updateRes.json();
        if (updateData.idToken) {
          console.log(`  ✅ Password updated to demo1234 successfully!`);
        }
      }

      // Sync Firestore document
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${data.localId}?updateMask.fieldPaths=name&updateMask.fieldPaths=email&updateMask.fieldPaths=role&updateMask.fieldPaths=status&updateMask.fieldPaths=classIds&updateMask.fieldPaths=updatedAt`;

      const firestoreDoc = {
        fields: {
          uid: { stringValue: data.localId },
          name: { stringValue: "Lead Teacher" },
          email: { stringValue: "teacher@zeeprep.com" },
          role: { stringValue: "teacher" },
          status: { stringValue: "active" },
          classIds: { arrayValue: { values: [{ stringValue: "class-10a" }] } },
          createdAt: { timestampValue: new Date().toISOString() },
          updatedAt: { timestampValue: new Date().toISOString() },
          createdBy: { stringValue: "seed-script" }
        }
      };

      const fsRes = await fetch(firestoreUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${data.idToken}`
        },
        body: JSON.stringify(firestoreDoc)
      });
      const fsData = await fsRes.json();
      console.log(`  🎉 Firestore updated!`, fsData.name ? "OK" : fsData.error);
      return;
    }
  }
}

fixTeacher();
