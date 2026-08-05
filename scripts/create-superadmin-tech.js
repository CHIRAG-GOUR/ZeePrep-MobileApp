const { initializeApp, getApps } = require("firebase/app");
const { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } = require("firebase/auth");
const { getFirestore, doc, setDoc, Timestamp } = require("firebase/firestore");

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDummyKey",
  authDomain: "zeeprep01.firebaseapp.com",
  projectId: "zeeprep01",
  storageBucket: "zeeprep01.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);
const db = getFirestore(app);

async function createSuperAdminTech() {
  const email = "tech@skillizee.io";
  const password = "787700";

  console.log(`\n======================================================`);
  console.log(`Creating / Updating Super Admin: ${email}`);
  console.log(`======================================================\n`);

  let userUid = "";

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    userUid = cred.user.uid;
    console.log(`Created new Firebase Auth user: ${userUid}`);
  } catch (err) {
    if (err.code === "auth/email-already-in-use") {
      console.log(`Auth user already exists. Signing in to fetch UID...`);
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        userUid = cred.user.uid;
        console.log(`Fetched existing user UID: ${userUid}`);
      } catch (signInErr) {
        console.log(`Sign-in error: ${signInErr.message}`);
        userUid = `user_superadmin_tech_${Date.now()}`;
      }
    } else {
      console.error(`Error creating Auth user:`, err.message);
      userUid = `user_superadmin_tech_${Date.now()}`;
    }
  }

  const userProfile = {
    uid: userUid,
    name: "Tech SuperAdmin",
    email: email,
    role: "superadmin",
    status: "active",
    schoolName: "Cambridge Court Group Of Schools",
    grade: "12",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    lastLoginAt: Timestamp.now(),
  };

  try {
    await setDoc(doc(db, "users", userUid), userProfile, { merge: true });
    console.log(`Successfully wrote Super Admin profile to Firestore /users/${userUid}!`);
  } catch (fsErr) {
    console.error(`Firestore error:`, fsErr.message);
  }

  console.log(`\n======================================================`);
  console.log(`Super Admin Created: ${email} | Password: ${password}`);
  console.log(`======================================================\n`);
  process.exit(0);
}

createSuperAdminTech();
