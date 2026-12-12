/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SkinRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type SkinCategory =
  | 'animals'
  | 'fantasy'
  | 'scifi'
  | 'royal'
  | 'elemental'
  | 'seasonal'
  | 'creator';

export interface SkinDefinition {
  id: string;
  name: string;
  tagline: string;
  description: string;
  rarity: SkinRarity;
  price: number;
  category: SkinCategory;
  costumeType: string;
  previewColors: {
    torso: string;
    head: string;
    limbs: string;
    accent: string;
  };
  isNew?: boolean;
  isPopular?: boolean;
  isFeatured?: boolean;
  isSeasonal?: boolean;
  seasonId?: 'halloween' | 'christmas' | 'summer' | 'winter';
  isCreator?: boolean;
  creatorName?: string;
  creatorVerified?: boolean;
  creatorId?: string;
  specialEffects?: string[];
}

export type SurpriseBoxType = 'basic' | 'premium' | 'legendary';

export interface SurpriseBoxDefinition {
  id: SurpriseBoxType;
  name: string;
  tagline: string;
  description: string;
  price: number;
  accentColor: string;
  glowColor: string;
  icon: string;
  probabilities: Record<SkinRarity, number>; // in percentage (0-100)
  duplicateCompensation: number; // Coins returned if duplicate is rolled
}

export interface SeasonalCollectionDefinition {
  id: 'halloween' | 'christmas' | 'summer' | 'winter';
  title: string;
  theme: string;
  description: string;
  bannerGradient: string;
  accentColor: string;
  icon: string;
  startDate?: string;
  endDate?: string;
  skins: SkinDefinition[];
}

export interface CreatorSubmission {
  id: string;
  skinName: string;
  creatorName: string;
  creatorUid: string;
  rarity: SkinRarity;
  suggestedPrice: number;
  description: string;
  colorTheme: string;
  category: SkinCategory;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  reviewedAt?: number;
  rejectionReason?: string;
}

export interface StoreTransactionRecord {
  id: string;
  userId: string;
  type: 'purchase_skin' | 'surprise_box' | 'duplicate_refund';
  itemId: string;
  itemName: string;
  coinsSpent: number;
  coinsRefunded?: number;
  timestamp: number;
}
