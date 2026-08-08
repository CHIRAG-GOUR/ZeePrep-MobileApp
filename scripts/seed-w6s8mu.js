const { initializeApp, getApps } = require("firebase/app");
const { getAuth, createUserWithEmailAndPassword, updateProfile, signOut } = require("firebase/auth");
const { getFirestore, doc, setDoc, Timestamp } = require("firebase/firestore");

const firebaseConfig = {
  apiKey: "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914",
  authDomain: "zeeprep01.firebaseapp.com",
  projectId: "zeeprep01",
  storageBucket: "zeeprep01.firebasestorage.app",
  messagingSenderId: "1032565153081",
  appId: "1:1032565153081:web:48015a20f9cb2ad345dce8",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function seedUser() {
  const email = "professorheist101@gmail.com";
  const password = "uSR%wPj57W";
  const loginId = "ZP-TCH-W6S8MU";
  const name = "Professor Heist";
  const role = "teacher";

  console.log(`Creating Firebase Auth account for ${email}...`);

  let uid = "";
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    uid = cred.user.uid;
    console.log(`✅ Created Auth account with UID: ${uid}`);
    await signOut(auth);
  } catch (err) {
    if (err.code === "auth/email-already-in-use") {
      console.log(`Account ${email} already exists in Firebase Auth!`);
    } else {
      console.error("Auth error:", err.message);
    }
  }

  const now = Timestamp.now();

  // Save loginIds doc
  await setDoc(doc(db, "loginIds", loginId), {
    uid: uid || "uid_" + loginId,
    email: email,
    role: role,
    createdAt: now,
  });
  console.log(`✅ Saved loginIds doc for ${loginId} -> ${email}`);

  // Save invitation doc
  const token = "inv_w6s8mu_" + Date.now();
  await setDoc(doc(db, "invitations", token), {
    id: token,
    token: token,
    role: role,
    status: "pending",
    email: email,
    name: name,
    phone: "",
    schoolName: "Cambridge Court World School",
    permissions: [],
    academicSession: "2026-2027",
    board: "CBSE",
    assignedClasses: ["6", "7"],
    assignedSections: ["A", "B"],
    assignedSubjects: ["Science", "Mathematics"],
    employeeId: "",
    rollNumber: "",
    admissionNumber: "",
    grade: "6",
    section: "A",
    stream: "",
    parentEmail: "",
    initialUserId: loginId,
    expiresAt: Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdAt: now,
    createdBy: "superadmin_script",
    used: false,
  });
  console.log(`✅ Saved invitation doc for ${email} with initialUserId ${loginId}`);

  if (uid) {
    // Save user doc
    await setDoc(doc(db, "users", uid), {
      uid: uid,
      loginId: loginId,
      name: name,
      email: email,
      role: role,
      status: "active",
      schoolName: "Cambridge Court World School",
      grade: "6",
      classIds: ["class-6"],
      subjectIds: ["Science", "Mathematics"],
      employeeId: "",
      phone: "",
      isOnline: false,
      lastSeenAt: now,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
    }, { merge: true });
    console.log(`✅ Saved users doc for ${uid}`);
  }

  console.log("=========================================");
  console.log("PROVISIONING COMPLETED!");
  console.log(`Email: ${email}`);
  console.log(`Login ID: ${loginId}`);
  console.log(`Password: ${password}`);
  console.log("=========================================");
}

seedUser().catch(console.error);
