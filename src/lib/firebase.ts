import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const rawApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "";
const isValidFormatApiKey = rawApiKey.length > 10 && rawApiKey.startsWith("AIza");

const firebaseConfig = {
  apiKey: isValidFormatApiKey ? rawApiKey : "AIzaSyDummyApiKeyForStaticPrerender000",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "zeeprep01.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "zeeprep01",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "zeeprep01.appspot.com",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "108234567890",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:108234567890:web:abcdef123456",
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };