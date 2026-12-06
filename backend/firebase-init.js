import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";
import { firebaseConfig } from "./firebase-config.js";

const configured = firebaseConfig && firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.startsWith("YOUR_") &&
  firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("YOUR_");

let app = null;
let auth = null;
let db = null;
let storage = null;

if (configured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, auth, db, storage, configured, onAuthStateChanged, signOut };

export async function registerAccount({ name, email, password, role, studentId = "" }) {
  if (!configured) throw new Error("Firebase is not configured. Follow backend/README.md first.");
  const allowedRoles = ["student", "recruiter"]; // Staff roles must be assigned by a trusted administrator.
  if (!allowedRoles.includes(role)) throw new Error("Please select a valid CareerNexus role.");
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });
  await setDoc(doc(db, "profiles", credential.user.uid), {
    uid: credential.user.uid, name, email, role, studentId,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  return credential.user;
}

export async function loginAccount(email, password) {
  if (!configured) throw new Error("Firebase is not configured. Follow backend/README.md first.");
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const profile = await getDoc(doc(db, "profiles", credential.user.uid));
  if (!profile.exists()) {
    await signOut(auth);
    throw new Error("Your CareerNexus profile is missing. Contact the placement administrator.");
  }
  return { user: credential.user, profile: profile.data() };
}

export async function getCurrentProfile(user) {
  if (!configured || !user) return null;
  const snapshot = await getDoc(doc(db, "profiles", user.uid));
  return snapshot.exists() ? snapshot.data() : null;
}
