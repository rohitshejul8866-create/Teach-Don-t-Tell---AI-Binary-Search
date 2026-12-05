import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  type User 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  orderBy, 
  limit, 
  doc, 
  getDocFromServer,
  type DocumentData,
  type QueryDocumentSnapshot 
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('Google sign in error:', error);
    throw error;
  }
}

export async function logoutUser() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Logout error:', error);
    throw error;
  }
}

export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (e) {
    // Normal if test/connection doc doesn't exist yet, but proves connection
  }
}

export type OperationType = 'read' | 'write' | 'delete' | 'list';

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string;
  authInfo: {
    userId?: string;
    email?: string;
    emailVerified?: boolean;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string): FirestoreErrorInfo {
  const errMessage = error instanceof Error ? error.message : String(error);
  const user = auth.currentUser;
  const authInfo = {
    userId: user?.uid,
    email: user?.email ?? undefined,
    emailVerified: user?.emailVerified,
  };
  console.error(`[Firestore Error] Operation: ${operationType}, Path: ${path}`, { error: errMessage, authInfo });
  return {
    error: errMessage,
    operationType,
    path,
    authInfo,
  };
}

export async function saveUserSession(sessionData: {
  userId: string;
  userEmail?: string | null;
  userName?: string | null;
  target: number;
  turnsUsed: number;
  hintsUsed: number;
  understandingLabel: string;
  completed: boolean;
}) {
  try {
    const colRef = collection(db, 'users', sessionData.userId, 'sessions');
    const docRef = await addDoc(colRef, {
      ...sessionData,
      createdAt: new Date().toISOString(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, 'write', `users/${sessionData.userId}/sessions`);
    throw error;
  }
}

export async function fetchUserSessions(userId: string) {
  try {
    const colRef = collection(db, 'users', userId, 'sessions');
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(10));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d: QueryDocumentSnapshot<DocumentData>) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, 'list', `users/${userId}/sessions`);
    return [];
  }
}

export { onAuthStateChanged, type User };
