import { initializeApp, getApps, getApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// Firebase web config is public by design (it identifies the project; security is enforced
// by Firestore/Storage rules and Cloud Functions). Values can be overridden per environment.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "zeeprep01.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "zeeprep01",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "zeeprep01.firebasestorage.app",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1032565153081",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "1:1032565153081:web:48015a20f9cb2ad345dce8",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

/**
 * AsyncStorage-compatible adapter over expo-secure-store for Firebase Auth persistence.
 * SecureStore keys may only contain [A-Za-z0-9._-], so Firebase's keys
 * ("firebase:authUser:<apiKey>:[DEFAULT]") are sanitised.
 */
const secureStoreAuthStorage = {
  sanitize(key: string) {
    return key.replace(/[^A-Za-z0-9._-]/g, "_");
  },
  async getItem(key: string) {
    return SecureStore.getItemAsync(this.sanitize(key));
  },
  async setItem(key: string, value: string) {
    await SecureStore.setItemAsync(this.sanitize(key), value);
  },
  async removeItem(key: string) {
    await SecureStore.deleteItemAsync(this.sanitize(key));
  },
};

function createAuth(): FirebaseAuth.Auth {
  if (Platform.OS === "web") {
    return FirebaseAuth.getAuth(app);
  }
  // On React Native, `firebase/auth` resolves to the RN build at runtime (Metro "react-native"
  // export condition), which provides getReactNativePersistence. Its TypeScript typings come
  // from the browser build, hence the narrow cast. Without this, the session is in-memory only
  // and every app restart leaves Firestore requests unauthenticated.
  const getRNPersistence = (FirebaseAuth as unknown as {
    getReactNativePersistence?: (storage: typeof secureStoreAuthStorage) => FirebaseAuth.Persistence;
  }).getReactNativePersistence;
  try {
    return FirebaseAuth.initializeAuth(app, {
      persistence: getRNPersistence ? getRNPersistence(secureStoreAuthStorage) : FirebaseAuth.inMemoryPersistence,
    });
  } catch {
    // initializeAuth throws if auth was already initialised (fast refresh).
    return FirebaseAuth.getAuth(app);
  }
}

export const auth = createAuth();
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, "us-central1");

// Local development against the Firebase Emulator Suite: EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true
if (process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === "true") {
  const host = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST || (Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1");
  try {
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
    FirebaseAuth.connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  } catch (e) {
    console.warn("[firebase] emulator connection skipped:", e);
  }
}

export default app;
