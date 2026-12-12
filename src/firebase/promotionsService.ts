import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './config';
import { GameMode } from '../types/game';

export type PromotionPlan = '1week' | '2weeks' | '1month';

export interface FeaturedPromotion {
  id: string;
  gameId: string;
  gameTitle: string;
  gameMode: GameMode;
  badgeLabel: string;
  headlineTop: string;
  headlineAccent: string;
  subtitle: string;
  coverImage?: string;
  plan: PromotionPlan;
  priceCoins: number;
  creatorUserId: string;
  creatorName: string;
  isPaidPromotion: boolean;
  startsAt: string;
  expiresAt: string;
  updatedAt: string;
}

export const PROMOTION_PLANS: {
  id: PromotionPlan;
  label: string;
  days: number;
  durationHint: string;
  priceCoins: number;
}[] = [
  { id: '1week', label: '1 Semana', days: 7, durationHint: '7 dias no banner', priceCoins: 500 },
  { id: '2weeks', label: '2 Semanas', days: 14, durationHint: '14 dias em destaque', priceCoins: 900 },
  { id: '1month', label: '1 Mês', days: 30, durationHint: '30 dias de alcance máximo', priceCoins: 1600 },
];

export const DEFAULT_FEATURED_COPY = {
  badgeLabel: 'Destaque da Semana',
  headlineTop: 'Explore novos',
  headlineAccent: 'mundos!',
  subtitle: 'Aventura, construção e diversão em um só lugar.',
} as const;

const LOCAL_PROMOTIONS_KEY = 'blockbuilders_featured_promotions_v1';
const COLLECTION_NAME = 'featured_promotions';

const promotionListeners = new Set<() => void>();

export function subscribeFeaturedPromotions(cb: () => void): () => void {
  promotionListeners.add(cb);
  return () => {
    promotionListeners.delete(cb);
  };
}

function notifyPromotionListeners(): void {
  promotionListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber errors
    }
  });
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function readLocalPromotions(): FeaturedPromotion[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROMOTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (item): item is FeaturedPromotion =>
        Boolean(item && typeof item.id === 'string' && item.isPaidPromotion && new Date(item.expiresAt).getTime() > now)
    );
  } catch {
    return [];
  }
}

function writeLocalPromotions(list: FeaturedPromotion[]): void {
  try {
    localStorage.setItem(LOCAL_PROMOTIONS_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
  notifyPromotionListeners();
}

export function getCachedActivePromotions(): FeaturedPromotion[] {
  return readLocalPromotions().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function fetchActiveFeaturedPromotions(): Promise<FeaturedPromotion[]> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('isPaidPromotion', '==', true),
      limit(10)
    );
    const snap = await getDocs(q);
    const now = Date.now();
    const remoteList: FeaturedPromotion[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as FeaturedPromotion;
      if (data && data.expiresAt && new Date(data.expiresAt).getTime() > now) {
        remoteList.push(data);
      }
    });

    const localList = readLocalPromotions();
    const mergedMap = new Map<string, FeaturedPromotion>();
    localList.forEach((p) => mergedMap.set(p.id, p));
    remoteList.forEach((p) => mergedMap.set(p.id, p));

    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    if (remoteList.length > 0) {
      writeLocalPromotions(merged);
    }
    return merged;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    }
    return getCachedActivePromotions();
  }
}

export interface PublishPromotionInput {
  id?: string;
  startsAt?: string;
  gameId: string;
  gameTitle: string;
  gameMode: GameMode;
  badgeLabel: string;
  headlineTop: string;
  headlineAccent: string;
  subtitle: string;
  coverImage?: string;
  plan: PromotionPlan;
  creatorName: string;
}

export async function publishFeaturedPromotion(
  input: PublishPromotionInput
): Promise<{ promotion: FeaturedPromotion; syncedToCloud: boolean }> {
  const now = new Date();
  const planMeta = PROMOTION_PLANS.find((p) => p.id === input.plan) || PROMOTION_PLANS[0];
  const expiresAt = new Date(now.getTime() + planMeta.days * 24 * 60 * 60 * 1000).toISOString();
  const currentUid = auth.currentUser?.uid || 'local_creator';
  const cleanId =
    input.id && /^[a-zA-Z0-9_-]{4,120}$/.test(input.id)
      ? input.id
      : `promo_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const promotion: FeaturedPromotion = {
    id: cleanId,
    gameId: input.gameId.trim().slice(0, 64) || 'obby_extremo',
    gameTitle: input.gameTitle.trim().slice(0, 60) || 'BLOCKBUILDERS',
    gameMode: input.gameMode,
    badgeLabel: input.badgeLabel.trim().slice(0, 40) || DEFAULT_FEATURED_COPY.badgeLabel,
    headlineTop: input.headlineTop.trim().slice(0, 40) || DEFAULT_FEATURED_COPY.headlineTop,
    headlineAccent: input.headlineAccent.trim().slice(0, 32),
    subtitle: input.subtitle.trim().slice(0, 160) || DEFAULT_FEATURED_COPY.subtitle,
    ...(input.coverImage ? { coverImage: input.coverImage.slice(0, 200000) } : {}),
    plan: input.plan,
    priceCoins: planMeta.priceCoins,
    creatorUserId: currentUid,
    creatorName: input.creatorName.trim().slice(0, 40) || 'Criador',
    isPaidPromotion: true,
    startsAt: input.startsAt || now.toISOString(),
    expiresAt,
    updatedAt: now.toISOString(),
  };

  // Always update local cache immediately so the Home banner reflects changes right away
  const existing = readLocalPromotions().filter((p) => p.id !== promotion.id);
  writeLocalPromotions([promotion, ...existing]);

  // Persist to Firestore when creator is authenticated
  if (auth.currentUser) {
    const docPath = `${COLLECTION_NAME}/${promotion.id}`;
    try {
      await setDoc(doc(db, COLLECTION_NAME, promotion.id), promotion);
      return { promotion, syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  return { promotion, syncedToCloud: false };
}

export function clearLocalFeaturedPromotions(): void {
  try {
    localStorage.removeItem(LOCAL_PROMOTIONS_KEY);
  } catch {
    // ignore
  }
  notifyPromotionListeners();
}
