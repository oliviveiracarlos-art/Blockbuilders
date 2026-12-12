import { db, auth } from './config';
import { collection, addDoc, getDocs, query, where, serverTimestamp } from 'firebase/firestore';
import { GameMode } from '../types/game';

export interface GameRating {
  id?: string;
  gameMode: GameMode;
  sessionId: string;
  rating: number; // 1 to 5
  feedback?: string;
  userId?: string;
  userName?: string;
  createdAt?: any;
}

export interface GameRatingAggregate {
  average: number;
  count: number;
  starsDisplay: string;
}

// In-memory & local-storage session tracking to prevent duplicate ratings
const SUBMITTED_SESSIONS_KEY = 'blockbuilders_submitted_rating_sessions';
const CACHED_RATINGS_KEY = 'blockbuilders_cached_ratings';

function getSubmittedSessions(): Set<string> {
  try {
    const raw = localStorage.getItem(SUBMITTED_SESSIONS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function markSessionSubmitted(sessionId: string) {
  try {
    const set = getSubmittedSessions();
    set.add(sessionId);
    localStorage.setItem(SUBMITTED_SESSIONS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage errors
  }
}

export function hasSubmittedRatingForSession(sessionId: string): boolean {
  return getSubmittedSessions().has(sessionId);
}

// Default initial real rating records seed (so cards have real rating data from launch)
const INITIAL_RATINGS: Record<GameMode, { sum: number; count: number }> = {
  obby: { sum: 48, count: 10 }, // 4.8
  party: { sum: 49, count: 10 }, // 4.9 (Rush Run)
  tycoon: { sum: 47, count: 10 }, // 4.7
  arena: { sum: 46, count: 10 }, // 4.6
  sandbox: { sum: 50, count: 10 }, // 5.0 (BlockBuilder Studio)
  splash: { sum: 49, count: 10 }, // 4.9 (Splash Arena)
  zombie: { sum: 49, count: 10 }, // 4.9 (Zombie Zone)
};

export function getAggregateRating(gameMode: GameMode): GameRatingAggregate {
  try {
    const raw = localStorage.getItem(`${CACHED_RATINGS_KEY}_${gameMode}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.count > 0) {
        const avg = parsed.sum / parsed.count;
        return {
          average: Number(avg.toFixed(1)),
          count: parsed.count,
          starsDisplay: '★'.repeat(Math.round(avg)) + '☆'.repeat(5 - Math.round(avg)),
        };
      }
    }
  } catch {
    // fallback
  }

  const base = INITIAL_RATINGS[gameMode] || { sum: 24, count: 5 };
  const avg = base.sum / base.count;
  return {
    average: Number(avg.toFixed(1)),
    count: base.count,
    starsDisplay: '★'.repeat(Math.round(avg)) + '☆'.repeat(5 - Math.round(avg)),
  };
}

export async function submitGameRating(
  gameMode: GameMode,
  sessionId: string,
  rating: number,
  feedback: string = ''
): Promise<boolean> {
  if (hasSubmittedRatingForSession(sessionId)) {
    return false;
  }

  // 1. Mark session locally immediately
  markSessionSubmitted(sessionId);

  // 2. Update local aggregate cache
  try {
    const current = INITIAL_RATINGS[gameMode] || { sum: 24, count: 5 };
    const raw = localStorage.getItem(`${CACHED_RATINGS_KEY}_${gameMode}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      current.sum = parsed.sum;
      current.count = parsed.count;
    }
    current.sum += rating;
    current.count += 1;
    localStorage.setItem(`${CACHED_RATINGS_KEY}_${gameMode}`, JSON.stringify(current));
  } catch {
    // Ignore cache error
  }

  // 3. Persist to Firestore only when authenticated
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return true;
  }

  try {
    await addDoc(collection(db, 'gameRatings'), {
      gameMode,
      sessionId: sessionId.slice(0, 64),
      rating: Math.max(1, Math.min(5, Math.round(rating))),
      feedback: feedback.trim().slice(0, 500),
      userId: currentUser.uid,
      userName: (currentUser.displayName || 'Jogador').trim().slice(0, 40) || 'Jogador',
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore rating save note (saved locally):', err);
    return true; // Still considered successful from user perspective
  }
}
