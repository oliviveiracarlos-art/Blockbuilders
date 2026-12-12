import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  limit,
} from 'firebase/firestore';
import { auth, db } from './config';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import { GameMode } from '../types/game';

export interface FirebaseLeaderboardEntry {
  userId: string;
  playerName: string;
  gameMode: GameMode;
  score: number;
  coins: number;
  avatarHat: string;
  avatarColor: string;
  createdAt: string;
  updatedAt: string;
}

const COLLECTION_NAME = 'leaderboard_entries';

export async function fetchGlobalLeaderboard(gameMode?: GameMode): Promise<FirebaseLeaderboardEntry[]> {
  try {
    const colRef = collection(db, COLLECTION_NAME);
    let q = query(colRef, limit(50));

    if (gameMode) {
      q = query(colRef, where('gameMode', '==', gameMode), limit(50));
    }

    const snap = await getDocs(q);
    const results: FirebaseLeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      results.push(docSnap.data() as FirebaseLeaderboardEntry);
    });

    // Sort by score descending
    results.sort((a, b) => b.score - a.score || b.coins - a.coins);
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export function subscribeGlobalLeaderboard(
  gameMode: GameMode,
  onUpdate: (entries: FirebaseLeaderboardEntry[]) => void
): () => void {
  const colRef = collection(db, COLLECTION_NAME);
  const q = query(colRef, where('gameMode', '==', gameMode), limit(50));

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const results: FirebaseLeaderboardEntry[] = [];
      snapshot.forEach((docSnap) => {
        results.push(docSnap.data() as FirebaseLeaderboardEntry);
      });
      results.sort((a, b) => b.score - a.score || b.coins - a.coins);
      onUpdate(results);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    }
  );

  return unsubscribe;
}

export async function savePlayerScoreToFirebase(params: {
  playerName: string;
  gameMode: GameMode;
  score: number;
  coins: number;
  avatarHat: string;
  avatarColor: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) {
    return false;
  }

  const safeUserId = user.uid.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const entryId = `${safeUserId}_${params.gameMode}`;
  const docRef = doc(db, COLLECTION_NAME, entryId);
  const path = `${COLLECTION_NAME}/${entryId}`;

  try {
    const existingDoc = await getDoc(docRef);
    const nowIso = new Date().toISOString();

    const cleanName = (params.playerName || user.displayName || 'Jogador').trim().slice(0, 40) || 'Jogador';
    const cleanScore = Math.max(0, Number(params.score) || 0);
    const cleanCoins = Math.max(0, Number(params.coins) || 0);
    const cleanHat = (params.avatarHat || 'none').slice(0, 32);
    const cleanColor = (params.avatarColor || '#0284c7').slice(0, 16);

    if (existingDoc.exists()) {
      const existingData = existingDoc.data() as FirebaseLeaderboardEntry;
      // Only update if score is higher or coins increased
      const highestScore = Math.max(existingData.score || 0, cleanScore);
      const latestCoins = Math.max(existingData.coins || 0, cleanCoins);

      await setDoc(docRef, {
        userId: user.uid,
        playerName: cleanName,
        gameMode: params.gameMode,
        score: highestScore,
        coins: latestCoins,
        avatarHat: cleanHat,
        avatarColor: cleanColor,
        createdAt: existingData.createdAt || nowIso,
        updatedAt: nowIso,
      });
    } else {
      await setDoc(docRef, {
        userId: user.uid,
        playerName: cleanName,
        gameMode: params.gameMode,
        score: cleanScore,
        coins: cleanCoins,
        avatarHat: cleanHat,
        avatarColor: cleanColor,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
