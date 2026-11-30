import { initializeApp } from "firebase/app";
import { getAuth, sendPasswordResetEmail } from "firebase/auth";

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

async function testEmail() {
  const email = "pa1@skillizee.io";
  console.log(`Sending Firebase Auth password reset email to ${email}...`);
  try {
    await sendPasswordResetEmail(auth, email);
    console.log(`SUCCESS: Firebase Auth email dispatched to ${email}! Check inbox/spam folder.`);
  } catch (err) {
    console.error("ERROR dispatching Firebase Auth email:", err);
  }
}

testEmail();
