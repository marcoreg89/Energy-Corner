import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';

function cleanEnv(val) {
  if (!val) return '';
  return String(val)
    .trim()
    .replace(/,+$/, '')
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.storageBucket,
);

let app = null;
let auth = null;
let db = null;
let storage = null;
export let firebaseInitError = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  } catch (err) {
    firebaseInitError = err instanceof Error ? err.message : String(err);
    console.error('Errore inizializzazione Firebase:', err);
  }
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { auth, db, storage };

export function subscribeAuth(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle() {
  if (!auth) {
    throw new Error('Firebase non configurato. Controlla le variabili VITE_FIREBASE_*.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser() {
  if (!auth) return;
  await signOut(auth);
}

/**
 * Calcola lo SHA-256 esadecimale dei byte di un File/Blob (per deduplicazione esatta).
 */
export async function computeFileSha256(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function docIdFromHash(sha256Hex) {
  return sha256Hex.slice(0, 32);
}

/**
 * Ascolta in tempo reale la collection `bills` ordinata per periodo_inizio.
 * Se l'utente non è autorizzato dalle Firestore Rules, onError riceve permission-denied.
 */
export function subscribeBills(onData, onError) {
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'bills'), orderBy('periodo_inizio', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

/**
 * Verifica se esiste già una bolletta con lo stesso hash PDF (Check 1).
 */
export async function checkBillExistsByHash(sha256Hex) {
  if (!db) return false;
  const docId = docIdFromHash(sha256Hex);
  const snap = await getDoc(doc(db, 'bills', docId));
  return snap.exists();
}

/**
 * Verifica se esiste già una bolletta con stessa utenza + periodo + fornitore (Check 2).
 */
export async function checkBillExistsLogical(bill) {
  if (!db) return false;
  const q = query(
    collection(db, 'bills'),
    where('utenza', '==', bill.utenza),
    where('periodo_inizio', '==', bill.periodo_inizio),
    where('periodo_fine', '==', bill.periodo_fine),
    where('fornitore', '==', bill.fornitore),
  );
  const snap = await getDocs(q);
  return !snap.empty;
}

/**
 * Carica l'eventuale PDF su Firebase Storage e salva il documento strutturato su Firestore.
 * `file` può essere null durante un import bulk da storico_energia.json senza PDF collegati.
 */
export async function saveBillWithPdf(bill, file, sha256Hex, userEmail) {
  if (!db) {
    throw new Error('Firebase non configurato.');
  }
  const docId = docIdFromHash(sha256Hex);
  let storagePath = null;

  if (file && storage) {
    storagePath = `bills/${docId}.pdf`;
    const fileRef = ref(storage, storagePath);
    await uploadBytes(fileRef, file, {
      contentType: 'application/pdf',
      customMetadata: {
        originalName: file.name,
        uploadedBy: userEmail || '',
      },
    });
  }

  const payload = {
    file_origine: bill.file_origine || (file ? file.name : ''),
    utenza: bill.utenza,
    fornitore: bill.fornitore,
    tipo_tariffa: bill.tipo_tariffa || 'Altro',
    periodo_inizio: bill.periodo_inizio,
    periodo_fine: bill.periodo_fine,
    mesi_fatturati: Math.max(1, Number(bill.mesi_fatturati) || 1),
    consumo_totale: Number(bill.consumo_totale) || 0,
    consumo_f1: bill.utenza === 'gas' ? null : bill.consumo_f1 != null ? Number(bill.consumo_f1) : null,
    consumo_f2: bill.utenza === 'gas' ? null : bill.consumo_f2 != null ? Number(bill.consumo_f2) : null,
    consumo_f3: bill.utenza === 'gas' ? null : bill.consumo_f3 != null ? Number(bill.consumo_f3) : null,
    spesa_totale: Number(bill.spesa_totale) || 0,
    spesa_materia_energia: Number(bill.spesa_materia_energia) || 0,
    spesa_trasporto_oneri: Number(bill.spesa_trasporto_oneri) || 0,
    imposte_iva: Number(bill.imposte_iva) || 0,
    note_anomalia: bill.note_anomalia ? String(bill.note_anomalia).trim() : null,
    pdf_hash: sha256Hex,
    pdf_storage_path: storagePath,
    uploaded_by: userEmail || '',
    created_at: serverTimestamp(),
  };

  await setDoc(doc(db, 'bills', docId), payload);
  return { id: docId, ...payload };
}

/**
 * Restituisce un URL firmato temporaneo per aprire il PDF da Firebase Storage.
 */
export async function getBillPdfUrl(storagePath) {
  if (!storage || !storagePath) {
    throw new Error('Percorso PDF non disponibile.');
  }
  const fileRef = ref(storage, storagePath);
  return getDownloadURL(fileRef);
}

/**
 * Legge la Gemini API key dal documento privato Firestore `settings/gemini`
 * (accessibile solo alle email autorizzate dalle Security Rules).
 */
export async function fetchGeminiApiKeyFromFirestore() {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'settings', 'gemini'));
  if (!snap.exists()) return null;
  const key = snap.data()?.apiKey;
  return typeof key === 'string' && key.trim() ? key.trim() : null;
}

/**
 * Salva/aggiorna la Gemini API key nel documento privato Firestore `settings/gemini`.
 */
export async function saveGeminiApiKeyToFirestore(apiKey, userEmail) {
  if (!db) throw new Error('Firebase non configurato.');
  await setDoc(
    doc(db, 'settings', 'gemini'),
    {
      apiKey: apiKey.trim(),
      updated_by: userEmail || '',
      updated_at: serverTimestamp(),
    },
    { merge: true },
  );
}

