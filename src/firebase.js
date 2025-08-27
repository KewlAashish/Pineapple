// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";


// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAlo8XwAAGkLTCGD5cpVGJlcPMSCdQseOg",
  authDomain: "pineapple-36ae6.firebaseapp.com",
  projectId: "pineapple-36ae6",
  storageBucket: "pineapple-36ae6.firebasestorage.app",
  messagingSenderId: "804000993681",
  appId: "1:804000993681:web:a6e838551af89fe3ef4a30",
  measurementId: "G-E05Y5J5KDR"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);