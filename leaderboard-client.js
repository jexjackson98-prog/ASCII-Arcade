/* =========================================================================
   LeaderboardClient — Firebase Firestore backend
   Shared across every game in this ASCII-terminal family. Each game's HTML
   file just calls window.LeaderboardClient.submit(gameId, score, name) /
   .fetchTop(gameId, n) — this file is the only thing that knows Firebase
   exists.

   ONE-TIME SETUP YOU STILL NEED TO DO IN THE FIREBASE CONSOLE:

   1) Firestore security rules — paste this into
      Firebase console > Firestore Database > Rules, then Publish:

        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            match /scores/{scoreId} {
              allow read: if true;
              allow create: if request.resource.data.keys().hasOnly(['gameId','name','score','ts'])
                            && request.resource.data.gameId is string
                            && request.resource.data.gameId.size() < 40
                            && request.resource.data.name is string
                            && request.resource.data.name.size() <= 20
                            && request.resource.data.score is number
                            && request.resource.data.score >= 0
                            && request.resource.data.score <= 999999;
              allow update, delete: if false;
            }
          }
        }

      This lets anyone read the board and add a score, but blocks anyone
      from editing/deleting existing entries or writing junk-shaped data.
      It does NOT stop someone from calling submit() with an inflated
      score directly (no server-side gameplay verification exists) — fine
      for a casual free game's bragging-rights board, not tamper-proof.

   2) The first time fetchTop() actually runs (i.e. once someone opens the
      Leaderboard screen in a real deployment), Firestore will likely throw
      a "the query requires an index" error in the browser console with a
      link — click that link once, it auto-creates the composite index
      (gameId ==, score desc) and the query works from then on.
   ========================================================================= */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js';
import {
  getFirestore, collection, addDoc, getDocs, query, where, orderBy, limit, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyB9VJ3vEYFPTmmvhZDbEDaYuRGlKpqwAE0",
  authDomain: "ascii-arcade-b460f.firebaseapp.com",
  projectId: "ascii-arcade-b460f",
  storageBucket: "ascii-arcade-b460f.firebasestorage.app",
  messagingSenderId: "980128910785",
  appId: "1:980128910785:web:37a735e852ec21a1147340",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const SCORES_COLLECTION = 'scores';

function sanitizeName(name) {
  const trimmed = String(name || 'ANON').trim().slice(0, 20);
  return trimmed.length ? trimmed : 'ANON';
}

async function submit(gameId, score, name) {
  const safeScore = Math.max(0, Math.min(999999, Math.floor(Number(score) || 0)));
  const safeName = sanitizeName(name);
  try {
    await addDoc(collection(db, SCORES_COLLECTION), {
      gameId: String(gameId),
      name: safeName,
      score: safeScore,
      ts: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.error('[LeaderboardClient] submit failed:', err);
    return false;
  }
}

async function fetchTop(gameId, n = 10) {
  try {
    const q = query(
      collection(db, SCORES_COLLECTION),
      where('gameId', '==', String(gameId)),
      orderBy('score', 'desc'),
      limit(n)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (err) {
    console.error('[LeaderboardClient] fetchTop failed — if this mentions a missing index, open the link in the error and click "create index" once:', err);
    return [];
  }
}

async function fetchAllGames(gameIds) {
  const out = {};
  for (const id of gameIds) out[id] = await fetchTop(id, 10);
  return out;
}

window.LeaderboardClient = { submit, fetchTop, fetchAllGames };
