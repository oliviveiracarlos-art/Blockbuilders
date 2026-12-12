/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  limit,
} from 'firebase/firestore';
import { auth, db } from './config';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import { AvatarConfig, GameMode } from '../types/game';

export interface PlayerProfile {
  userId: string;
  username: string;
  usernameLower: string;
  avatarColor: string;
  avatarHat: string;
  currentMode: GameMode;
  currentStage?: number;
  isOnline: boolean;
  lastSeen: string;
  sessionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromAvatarColor: string;
  fromAvatarHat: string;
  toUserId: string;
  toUsername: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface GameInvite {
  id: string;
  fromUserId: string;
  fromUsername: string;
  toUserId: string;
  gameMode: GameMode;
  sessionId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface FriendItem {
  userId: string;
  username: string;
  avatarColor: string;
  avatarHat: string;
  isOnline: boolean;
  currentMode: GameMode;
  currentStage?: number;
  lastSeen: string;
  sessionId: string;
  isSimulated?: boolean;
}

const LOCAL_UID_KEY = 'bloxiverse_local_uid_v1';
const SESSION_ID_KEY = 'bloxiverse_session_id_v1';

export function getLocalUserId(): string {
  if (typeof window === 'undefined') return 'guest_default';
  let uid = localStorage.getItem(LOCAL_UID_KEY);
  if (!uid) {
    uid = 'player_' + Math.random().toString(36).substring(2, 10);
    localStorage.setItem(LOCAL_UID_KEY, uid);
  }
  return uid;
}

export function getCurrentUserId(): string {
  const authUid = auth.currentUser?.uid;
  if (authUid) {
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(LOCAL_UID_KEY, authUid); } catch {}
    }
    return authUid;
  }
  return getLocalUserId();
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return 'session_default';
  let sid = sessionStorage.getItem(SESSION_ID_KEY);
  if (!sid) {
    sid = 'sess_' + Math.random().toString(36).substring(2, 9);
    sessionStorage.setItem(SESSION_ID_KEY, sid);
  }
  return sid;
}

// Built-in starter BLOCKBUILDERS community friends featuring all 7 official character models
const DEFAULT_COMMUNITY_FRIENDS: FriendItem[] = [
  {
    userId: 'bot_zoe_tech',
    username: 'Zoe_TechBuilder',
    avatarColor: '#f59e0b',
    avatarHat: 'none',
    isOnline: true,
    currentMode: 'sandbox',
    currentStage: 1,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_zoe_tech',
    isSimulated: true,
  },
  {
    userId: 'bot_beto_obras',
    username: 'Beto_MestreObras',
    avatarColor: '#f97316',
    avatarHat: 'tophat',
    isOnline: true,
    currentMode: 'tycoon',
    currentStage: 1,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_beto_obras',
    isSimulated: true,
  },
  {
    userId: 'bot_lara_arquiteta',
    username: 'Lara_Arquiteta',
    avatarColor: '#ec4899',
    avatarHat: 'none',
    isOnline: true,
    currentMode: 'obby',
    currentStage: 6,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_lara_arquiteta',
    isSimulated: true,
  },
  {
    userId: 'bot_mia_exploradora',
    username: 'Mia_Exploradora',
    avatarColor: '#22c55e',
    avatarHat: 'antlers',
    isOnline: true,
    currentMode: 'zombie',
    currentStage: 1,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_mia_exploradora',
    isSimulated: true,
  },
  {
    userId: 'bot_theo_construtor',
    username: 'Theo_Construtor',
    avatarColor: '#4ade80',
    avatarHat: 'none',
    isOnline: true,
    currentMode: 'obby',
    currentStage: 8,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_theo_construtor',
    isSimulated: true,
  },
  {
    userId: 'bot_lucas_cubo',
    username: 'Lucas_CuboSolar',
    avatarColor: '#fb923c',
    avatarHat: 'cap',
    isOnline: true,
    currentMode: 'arena',
    currentStage: 1,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_lucas_cubo',
    isSimulated: true,
  },
  {
    userId: 'bot_kael_logistica',
    username: 'Kael_Logistica',
    avatarColor: '#9333ea',
    avatarHat: 'valkyrie',
    isOnline: false,
    currentMode: 'splash',
    currentStage: 1,
    lastSeen: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    sessionId: 'session_kael_logistica',
    isSimulated: true,
  },
];

export function getCommunityFriendsList(): FriendItem[] {
  const friendMap = new Map<string, FriendItem>();
  const localSaved = getLocalSimulatedFriends();
  [...DEFAULT_COMMUNITY_FRIENDS, ...localSaved].forEach((f) => friendMap.set(f.userId, f));
  const list = Array.from(friendMap.values());
  list.sort((a, b) => {
    if (a.isOnline === b.isOnline) {
      return a.username.localeCompare(b.username);
    }
    return a.isOnline ? -1 : 1;
  });
  return list;
}

// -----------------------------------------------------------------------------
// PRESENCE & PROFILE
// -----------------------------------------------------------------------------
export async function updateMyPresence(params: {
  username: string;
  avatarConfig: AvatarConfig;
  currentMode: GameMode;
  currentStage?: number;
  isOnline?: boolean;
}): Promise<void> {
  const currentAuth = auth.currentUser;
  if (!currentAuth) {
    // Guest sessions stay local until the player signs in with Google
    return;
  }

  const userId = currentAuth.uid;
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(LOCAL_UID_KEY, userId); } catch {}
  }
  const safeUserId = userId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const path = `player_profiles/${safeUserId}`;
  const nowIso = new Date().toISOString();
  const cleanUsername = (params.username || currentAuth.displayName || 'PlayerBR').trim().slice(0, 40) || 'PlayerBR';

  try {
    const docRef = doc(db, 'player_profiles', safeUserId);
    const snap = await getDoc(docRef);
    const profileData: PlayerProfile = {
      userId,
      username: cleanUsername,
      usernameLower: cleanUsername.toLowerCase(),
      avatarColor: (params.avatarConfig.torsoColor || '#0284c7').slice(0, 16),
      avatarHat: (params.avatarConfig.hat || 'none').slice(0, 32),
      currentMode: params.currentMode,
      currentStage: params.currentStage || 1,
      isOnline: params.isOnline !== undefined ? params.isOnline : true,
      lastSeen: nowIso,
      sessionId: getSessionId(),
      createdAt: snap.exists() ? (snap.data() as PlayerProfile).createdAt : nowIso,
      updatedAt: nowIso,
    };

    await setDoc(docRef, profileData);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function startPresenceHeartbeat(
  getUsername: () => string,
  getAvatarConfig: () => AvatarConfig,
  getCurrentMode: () => GameMode,
  getCurrentStage: () => number
): () => void {
  // Initial presence announcement
  updateMyPresence({
    username: getUsername(),
    avatarConfig: getAvatarConfig(),
    currentMode: getCurrentMode(),
    currentStage: getCurrentStage(),
    isOnline: true,
  }).catch(() => {});

  // Periodic heartbeat every 30 seconds
  const interval = setInterval(() => {
    updateMyPresence({
      username: getUsername(),
      avatarConfig: getAvatarConfig(),
      currentMode: getCurrentMode(),
      currentStage: getCurrentStage(),
      isOnline: true,
    }).catch(() => {});
  }, 30000);

  // Set offline on tab close / reload
  const handleUnload = () => {
    updateMyPresence({
      username: getUsername(),
      avatarConfig: getAvatarConfig(),
      currentMode: getCurrentMode(),
      currentStage: getCurrentStage(),
      isOnline: false,
    }).catch(() => {});
  };

  window.addEventListener('beforeunload', handleUnload);

  return () => {
    clearInterval(interval);
    window.removeEventListener('beforeunload', handleUnload);
    updateMyPresence({
      username: getUsername(),
      avatarConfig: getAvatarConfig(),
      currentMode: getCurrentMode(),
      currentStage: getCurrentStage(),
      isOnline: false,
    }).catch(() => {});
  };
}

// -----------------------------------------------------------------------------
// SEARCH PLAYERS
// -----------------------------------------------------------------------------
export async function searchPlayersByUsername(searchQuery: string): Promise<PlayerProfile[]> {
  const queryStr = searchQuery.trim().toLowerCase();
  if (!queryStr) return [];

  if (!auth.currentUser) {
    // Allow searching built-in community players locally for guests without querying Firestore
    const nowIso = new Date().toISOString();
    return DEFAULT_COMMUNITY_FRIENDS
      .filter((f) => f.username.toLowerCase().includes(queryStr))
      .map((f) => ({
        userId: f.userId,
        username: f.username,
        usernameLower: f.username.toLowerCase(),
        avatarColor: f.avatarColor,
        avatarHat: f.avatarHat,
        currentMode: f.currentMode,
        currentStage: f.currentStage,
        isOnline: f.isOnline,
        lastSeen: f.lastSeen,
        sessionId: f.sessionId,
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
  }

  const currentUid = auth.currentUser.uid;
  const colRef = collection(db, 'player_profiles');

  try {
    const q = query(
      colRef,
      where('usernameLower', '>=', queryStr),
      where('usernameLower', '<=', queryStr + '\uf8ff'),
      limit(10)
    );
    const snap = await getDocs(q);
    const results: PlayerProfile[] = [];

    snap.forEach((d) => {
      const data = d.data() as PlayerProfile;
      if (data.userId !== currentUid) {
        results.push(data);
      }
    });

    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'player_profiles');
  }
}

// -----------------------------------------------------------------------------
// FRIEND REQUESTS
// -----------------------------------------------------------------------------
export async function sendFriendRequest(targetPlayer: {
  userId: string;
  username: string;
  avatarColor?: string;
  avatarHat?: string;
}, myProfile: {
  username: string;
  avatarConfig: AvatarConfig;
}): Promise<{ success: boolean; message: string }> {
  // Handle simulated community friends immediately even in guest mode
  if (targetPlayer.userId.startsWith('bot_')) {
    saveLocalSimulatedFriend(targetPlayer);
    return { success: true, message: `Você e ${targetPlayer.username} agora são amigos!` };
  }

  if (!auth.currentUser) {
    return { success: false, message: 'Entre com sua conta Google para adicionar jogadores reais.' };
  }

  const fromUid = auth.currentUser.uid;
  if (fromUid === targetPlayer.userId) {
    return { success: false, message: 'Você não pode adicionar a si mesmo.' };
  }

  const safeFrom = fromUid.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const safeTo = targetPlayer.userId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const requestId = `req_${safeFrom}_${safeTo}`;
  const nowIso = new Date().toISOString();
  const cleanMyName = (myProfile.username || auth.currentUser.displayName || 'PlayerBR').trim().slice(0, 40) || 'PlayerBR';
  const cleanTargetName = (targetPlayer.username || 'Jogador').trim().slice(0, 40) || 'Jogador';

  const requestData: FriendRequest = {
    id: requestId,
    fromUserId: fromUid,
    fromUsername: cleanMyName,
    fromAvatarColor: (myProfile.avatarConfig.torsoColor || '#0284c7').slice(0, 16),
    fromAvatarHat: (myProfile.avatarConfig.hat || 'none').slice(0, 32),
    toUserId: targetPlayer.userId,
    toUsername: cleanTargetName,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'friend_requests', requestId), requestData);
    return { success: true, message: `Solicitação de amizade enviada para ${targetPlayer.username}!` };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `friend_requests/${requestId}`);
  }
}

export async function respondToFriendRequest(
  requestId: string,
  accept: boolean
): Promise<{ success: boolean; message: string }> {
  if (!auth.currentUser) {
    return { success: false, message: 'Entre com sua conta Google para responder solicitações.' };
  }
  const docRef = doc(db, 'friend_requests', requestId);
  const nowIso = new Date().toISOString();

  try {
    await updateDoc(docRef, {
      status: accept ? 'accepted' : 'rejected',
      updatedAt: nowIso,
    });
    return {
      success: true,
      message: accept ? 'Solicitação aceita! Vocês agora são amigos.' : 'Solicitação recusada.',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friend_requests/${requestId}`);
  }
}

// -----------------------------------------------------------------------------
// GAME SESSION INVITES
// -----------------------------------------------------------------------------
export async function sendGameSessionInvite(
  toFriend: FriendItem,
  currentMode: GameMode,
  myUsername: string
): Promise<{ success: boolean; message: string }> {
  // If friend is simulated bot, simulate auto-accept response in chat!
  if (toFriend.isSimulated || toFriend.userId.startsWith('bot_')) {
    return {
      success: true,
      message: `Convite enviado para ${toFriend.username}!`,
    };
  }

  if (!auth.currentUser) {
    return {
      success: false,
      message: 'Entre com sua conta Google para enviar convites online.',
    };
  }

  const fromUid = auth.currentUser.uid;
  const safeFrom = fromUid.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const safeTo = toFriend.userId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const inviteId = `inv_${safeFrom}_${safeTo}_${Date.now()}`;
  const nowIso = new Date().toISOString();
  const cleanMyName = (myUsername || auth.currentUser.displayName || 'PlayerBR').trim().slice(0, 40) || 'PlayerBR';

  const inviteData: GameInvite = {
    id: inviteId,
    fromUserId: fromUid,
    fromUsername: cleanMyName,
    toUserId: toFriend.userId,
    gameMode: currentMode,
    sessionId: getSessionId(),
    status: 'pending',
    createdAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'game_invites', inviteId), inviteData);
    return {
      success: true,
      message: `Convite para jogar enviado para ${toFriend.username}!`,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `game_invites/${inviteId}`);
  }
}

export async function respondToGameInvite(
  inviteId: string,
  accept: boolean
): Promise<void> {
  if (!auth.currentUser) return;
  const docRef = doc(db, 'game_invites', inviteId);
  try {
    await updateDoc(docRef, {
      status: accept ? 'accepted' : 'declined',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `game_invites/${inviteId}`);
  }
}

// -----------------------------------------------------------------------------
// REAL-TIME SUBSCRIBERS
// -----------------------------------------------------------------------------
export function subscribeIncomingGameInvites(
  userId: string,
  onInvite: (invite: GameInvite) => void
): () => void {
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    return () => {};
  }

  const colRef = collection(db, 'game_invites');
  const q = query(
    colRef,
    where('toUserId', '==', userId),
    where('status', '==', 'pending'),
    limit(5)
  );

  const seenIds = new Set<string>();

  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const inv = change.doc.data() as GameInvite;
          if (!seenIds.has(inv.id)) {
            seenIds.add(inv.id);
            onInvite(inv);
          }
        }
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'game_invites');
    }
  );
}

export async function cancelFriendRequest(
  requestId: string
): Promise<{ success: boolean; message: string }> {
  if (!auth.currentUser) {
    return { success: false, message: 'Entre com sua conta Google para cancelar solicitações.' };
  }
  const docRef = doc(db, 'friend_requests', requestId);
  try {
    await updateDoc(docRef, {
      status: 'rejected',
      updatedAt: new Date().toISOString(),
    });
    return { success: true, message: 'Solicitação cancelada com sucesso.' };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friend_requests/${requestId}`);
  }
}

export function subscribeSentFriendRequests(
  userId: string,
  onRequestsUpdate: (requests: FriendRequest[]) => void
): () => void {
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    onRequestsUpdate([]);
    return () => {};
  }

  const colRef = collection(db, 'friend_requests');
  const q = query(
    colRef,
    where('fromUserId', '==', userId),
    where('status', '==', 'pending'),
    limit(20)
  );

  return onSnapshot(
    q,
    (snap) => {
      const results: FriendRequest[] = [];
      snap.forEach((d) => {
        results.push(d.data() as FriendRequest);
      });
      onRequestsUpdate(results);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friend_requests');
    }
  );
}

export function subscribeIncomingFriendRequests(
  userId: string,
  onRequestsUpdate: (requests: FriendRequest[]) => void
): () => void {
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    onRequestsUpdate([]);
    return () => {};
  }

  const colRef = collection(db, 'friend_requests');
  const q = query(
    colRef,
    where('toUserId', '==', userId),
    where('status', '==', 'pending'),
    limit(20)
  );

  return onSnapshot(
    q,
    (snap) => {
      const results: FriendRequest[] = [];
      snap.forEach((d) => {
        results.push(d.data() as FriendRequest);
      });
      onRequestsUpdate(results);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friend_requests');
    }
  );
}

export function subscribeFriendsList(
  userId: string,
  onFriendsUpdate: (friends: FriendItem[]) => void
): () => void {
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    onFriendsUpdate(getCommunityFriendsList());
    return () => {};
  }
  const colRef = collection(db, 'friend_requests');

  // Query requests where user is sender or recipient and status is 'accepted'
  const qFrom = query(
    colRef,
    where('fromUserId', '==', userId),
    where('status', '==', 'accepted'),
    limit(50)
  );
  const qTo = query(
    colRef,
    where('toUserId', '==', userId),
    where('status', '==', 'accepted'),
    limit(50)
  );

  let fromFriends: FriendRequest[] = [];
  let toFriends: FriendRequest[] = [];

  const updateMergedFriends = async () => {
    const friendMap = new Map<string, FriendItem>();

    // 1. Add community starter friends
    const localSaved = getLocalSimulatedFriends();
    const combinedSimulated = [...DEFAULT_COMMUNITY_FRIENDS, ...localSaved];
    combinedSimulated.forEach((f) => friendMap.set(f.userId, f));

    // 2. Collect user IDs of all accepted real friends
    const realFriendIds: string[] = [];
    fromFriends.forEach((req) => {
      realFriendIds.push(req.toUserId);
    });
    toFriends.forEach((req) => {
      realFriendIds.push(req.fromUserId);
    });

    // 3. Fetch real-time profiles from Firestore for real friends
    for (const friendUid of realFriendIds) {
      try {
        const safeUid = friendUid.replace(/[^a-zA-Z0-9_\-]/g, '_');
        const profSnap = await getDoc(doc(db, 'player_profiles', safeUid));
        if (profSnap.exists()) {
          const prof = profSnap.data() as PlayerProfile;
          // Player is online if isOnline is true and lastSeen within last 60 seconds
          const lastSeenTime = new Date(prof.lastSeen).getTime();
          const isFresh = Date.now() - lastSeenTime < 60000;
          friendMap.set(friendUid, {
            userId: prof.userId,
            username: prof.username,
            avatarColor: prof.avatarColor,
            avatarHat: prof.avatarHat,
            isOnline: prof.isOnline && isFresh,
            currentMode: prof.currentMode,
            currentStage: prof.currentStage,
            lastSeen: prof.lastSeen,
            sessionId: prof.sessionId,
            isSimulated: false,
          });
        }
      } catch {
        // Fallback to basic info if profile lookup fails
      }
    }

    const list = Array.from(friendMap.values());
    // Sort online friends first, then alphabetically
    list.sort((a, b) => {
      if (a.isOnline === b.isOnline) {
        return a.username.localeCompare(b.username);
      }
      return a.isOnline ? -1 : 1;
    });

    onFriendsUpdate(list);
  };

  const unsubFrom = onSnapshot(
    qFrom,
    (snap) => {
      fromFriends = snap.docs.map((d) => d.data() as FriendRequest);
      updateMergedFriends();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friend_requests');
    }
  );

  const unsubTo = onSnapshot(
    qTo,
    (snap) => {
      toFriends = snap.docs.map((d) => d.data() as FriendRequest);
      updateMergedFriends();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friend_requests');
    }
  );

  // Initial trigger with default friends
  updateMergedFriends();

  return () => {
    unsubFrom();
    unsubTo();
  };
}

// Local simulated friends storage for seamless offline/guest demo
const LOCAL_SIMULATED_KEY = 'bloxiverse_simulated_friends_v1';
function getLocalSimulatedFriends(): FriendItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_SIMULATED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalSimulatedFriend(friend: {
  userId: string;
  username: string;
  avatarColor?: string;
  avatarHat?: string;
}) {
  const existing = getLocalSimulatedFriends();
  if (existing.some((f) => f.userId === friend.userId)) return;
  const newItem: FriendItem = {
    userId: friend.userId,
    username: friend.username,
    avatarColor: friend.avatarColor || '#38bdf8',
    avatarHat: (friend.avatarHat as any) || 'cap',
    isOnline: true,
    currentMode: 'obby',
    currentStage: 2,
    lastSeen: new Date().toISOString(),
    sessionId: 'session_' + Math.random().toString(36).substring(2, 8),
    isSimulated: true,
  };
  localStorage.setItem(LOCAL_SIMULATED_KEY, JSON.stringify([...existing, newItem]));
}
