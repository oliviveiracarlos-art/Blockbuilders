export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type ItemCategory = 'all' | 'tools' | 'weapons' | 'coils' | 'consumables' | 'collectibles';

export interface InventoryItemDefinition {
  id: string;
  name: string;
  description: string;
  category: 'tools' | 'weapons' | 'coils' | 'consumables' | 'collectibles';
  rarity: ItemRarity;
  icon: string;
  color: string;
  stats: string;
  source: string;
  isEquippable: boolean;
}

export interface PlayerInventoryData {
  userId: string;
  playerName: string;
  items: string[];
  equippedToolId: string;
  totalCollected: number;
  createdAt: string;
  updatedAt: string;
}
