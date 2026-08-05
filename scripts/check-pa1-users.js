const { initializeApp, getApps } = require("firebase/app");
const { getFirestore, collection, getDocs, query, where } = require("firebase/firestore");

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDummyKey",
  authDomain: "zeeprep01.firebaseapp.com",
  projectId: "zeeprep01",
  storageBucket: "zeeprep01.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);

async function checkPa1() {
  const snapshot = await getDocs(collection(db, "users"));
  console.log(`Total users in Firestore: ${snapshot.docs.length}`);
  snapshot.docs.forEach(doc => {
    const data = doc.data();
    if (data.email && (data.email.includes("pa1") || data.email.includes("tech"))) {
      console.log(`Doc ID: ${doc.id} | Email: ${data.email} | Role: ${data.role} | Name: ${data.name}`);
    }
  });
  process.exit(0);
}

checkPa1();
