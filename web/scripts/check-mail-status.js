const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, query, orderBy, limit } = require("firebase/firestore");

const firebaseConfig = {
  projectId: "zeeprep01",
  authDomain: "zeeprep01.firebaseapp.com",
  storageBucket: "zeeprep01.firebasestorage.app",
  messagingSenderId: "1032565153081",
  appId: "1:1032565153081:web:48015a20f9cb2ad345dce8",
  apiKey: "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkMailDocuments() {
  console.log(`\n======================================================`);
  console.log(`[Firestore Mail Status Checker] Inspecting /mail documents`);
  console.log(`======================================================\n`);

  try {
    const q = query(collection(db, "mail"), limit(10));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      console.log("No documents found in /mail collection.");
      process.exit(0);
    }

    snapshot.forEach((doc) => {
      const data = doc.data();
      console.log(`Doc ID: ${doc.id}`);
      console.log(`  To: ${JSON.stringify(data.to)}`);
      console.log(`  Subject: ${data.message?.subject}`);
      console.log(`  Delivery Status: ${JSON.stringify(data.delivery || data.status || "PENDING (Waiting for Firebase Trigger Email Extension or SMTP runner)")}`);
      console.log(`------------------------------------------------------`);
    });
  } catch (err) {
    console.error("Error querying /mail collection:", err.message);
  }

  process.exit(0);
}

checkMailDocuments();
