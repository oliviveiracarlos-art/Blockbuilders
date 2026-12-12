/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from './config';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import { InventoryItemDefinition, PlayerInventoryData } from '../types/inventory';
import { getCurrentUserId } from './friendsService';

const COLLECTION_NAME = 'player_inventories';
const LOCAL_INVENTORY_KEY = 'bloxiverse_player_inventory_v1';

/**
 * Full Catalog of BloxiVerse items, tools, coils, weapons, and special collectibles
 */
export const CATALOG_ITEMS: Record<string, InventoryItemDefinition> = {
  sword: {
    id: 'sword',
    name: 'Espada Blox',
    description: 'Lâmina afiada clássica para batalhas e duelo PVP com corte luminoso.',
    category: 'weapons',
    rarity: 'uncommon',
    icon: '⚔️',
    color: '#ef4444',
    stats: 'Dano: 25 | Golpe Rápido',
    source: 'Mochila Inicial Climbies',
    isEquippable: true,
  },
  speed_coil: {
    id: 'speed_coil',
    name: 'Speed Coil',
    description: 'Bobina de pulso ciano que turbina a velocidade de corrida em 2.5x.',
    category: 'coils',
    rarity: 'rare',
    icon: '⚡',
    color: '#06b6d4',
    stats: 'Velocidade: +150% | Rastro Neon',
    source: 'Pedestal Speed Coil no Tycoon / Obby',
    isEquippable: true,
  },
  gravity_coil: {
    id: 'gravity_coil',
    name: 'Gravity Coil',
    description: 'Reduz a gravidade do corpo gerando super saltos lunares flutuantes.',
    category: 'coils',
    rarity: 'epic',
    icon: '🌌',
    color: '#d946ef',
    stats: 'Pulo: +65% | Gravidade Baixa',
    source: 'Pedestal Gravity Coil no Tycoon / Estágio 5 Obby',
    isEquippable: true,
  },
  paintball: {
    id: 'paintball',
    name: 'Paint Blaster',
    description: 'Lançador de projéteis de tinta colorida com impacto de repulsão física.',
    category: 'weapons',
    rarity: 'rare',
    icon: '🔫',
    color: '#3b82f6',
    stats: 'Disparo: Rápido | Efeito Knockback',
    source: 'Recompensa de Eliminações na Battle Arena',
    isEquippable: true,
  },
  cola: {
    id: 'cola',
    name: 'Bloxi-Cola',
    description: 'Refrigerante clássico e refrescante que regenera +50 pontos de Vida.',
    category: 'consumables',
    rarity: 'common',
    icon: '🥤',
    color: '#f97316',
    stats: 'Cura: +50 HP | Recarga: 1.5s',
    source: 'Mochila Inicial ou Vending Machines',
    isEquippable: true,
  },
  build_tool: {
    id: 'build_tool',
    name: 'Ferramenta Build',
    description: 'Martelo modular de construção para criar, clonar e modificar blocos.',
    category: 'tools',
    rarity: 'uncommon',
    icon: '🔨',
    color: '#10b981',
    stats: 'Modo: Construtor Sandbox Studio',
    source: 'Mochila Inicial / Studio Sandbox',
    isEquippable: true,
  },
  grappling_hook: {
    id: 'grappling_hook',
    name: 'Gancho Grapple',
    description: 'Gancho de alta tração para escalar plataformas elevadas e vãos.',
    category: 'tools',
    rarity: 'epic',
    icon: '🪝',
    color: '#8b5cf6',
    stats: 'Alcance: 25m | Impulso Aéreo',
    source: 'Desafio Obby / Missões Especiais',
    isEquippable: true,
  },
  golden_trophy: {
    id: 'golden_trophy',
    name: 'Troféu Dourado',
    description: 'Relíquia dourada reluzente que premia a conclusão de grandes circuitos.',
    category: 'collectibles',
    rarity: 'legendary',
    icon: '🏆',
    color: '#eab308',
    stats: 'Prestígio: Conquistador de Pistas',
    source: 'Completar o Mega Obby Arcade',
    isEquippable: false,
  },
  party_crown: {
    id: 'party_crown',
    name: 'Coroa Party Royale',
    description: 'Coroa de campeão concedida aos vencedores da corrida RUSH RUN.',
    category: 'collectibles',
    rarity: 'legendary',
    icon: '👑',
    color: '#f59e0b',
    stats: 'Prestígio: Vencedor Sobrevivente',
    source: '1º Lugar ou Classificação em RUSH RUN',
    isEquippable: false,
  },
  tycoon_wrench: {
    id: 'tycoon_wrench',
    name: 'Chave Mestra Tycoon',
    description: 'Chave mecânica industrial que duplica a taxa de produção de minérios.',
    category: 'tools',
    rarity: 'rare',
    icon: '🔧',
    color: '#64748b',
    stats: 'Produção: Multiplicador 2x',
    source: 'Expansão de Fábrica no Blox Tycoon',
    isEquippable: true,
  },
  magic_carpet: {
    id: 'magic_carpet',
    name: 'Tapete Flutuante',
    description: 'Artefato místico que permite planar suavemente sobre vãos e poços de lava.',
    category: 'tools',
    rarity: 'epic',
    icon: '🪄',
    color: '#ec4899',
    stats: 'Planeio Suave | Queda Lenta',
    source: 'Recompensa Secreta de Exploração',
    isEquippable: true,
  },
};

export const DEFAULT_STARTER_ITEMS = ['sword', 'build_tool', 'cola'];

/**
 * Reads local cached inventory from localStorage
 */
export function getLocalInventory(userId?: string): PlayerInventoryData {
  const currentUid = userId || getCurrentUserId();
  const safeUserId = currentUid.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const nowIso = new Date().toISOString();

  if (typeof window === 'undefined') {
    return {
      userId: safeUserId,
      playerName: 'Player',
      items: [...DEFAULT_STARTER_ITEMS],
      equippedToolId: '',
      totalCollected: DEFAULT_STARTER_ITEMS.length,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  try {
    const raw = localStorage.getItem(`${LOCAL_INVENTORY_KEY}_${safeUserId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerInventoryData;
      if (Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed reading local inventory cache:', err);
  }

  const initial: PlayerInventoryData = {
    userId: safeUserId,
    playerName: auth.currentUser?.displayName || 'Player',
    items: [...DEFAULT_STARTER_ITEMS],
    equippedToolId: '',
    totalCollected: DEFAULT_STARTER_ITEMS.length,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  saveLocalInventory(initial);
  return initial;
}

/**
 * Saves local inventory cache to localStorage
 */
export function saveLocalInventory(inv: PlayerInventoryData): void {
  if (typeof window === 'undefined') return;
  try {
    const safeUserId = inv.userId.replace(/[^a-zA-Z0-9_\-]/g, '_');
    localStorage.setItem(`${LOCAL_INVENTORY_KEY}_${safeUserId}`, JSON.stringify(inv));
  } catch (err) {
    console.warn('Failed writing local inventory cache:', err);
  }
}

/**
 * Fetches player inventory from Firebase Firestore, falling back to local storage
 */
export async function fetchPlayerInventory(userId: string): Promise<PlayerInventoryData> {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const currentAuth = auth.currentUser;
  if (!currentAuth || currentAuth.uid !== safeUserId) {
    return getLocalInventory(safeUserId);
  }

  const docRef = doc(db, COLLECTION_NAME, safeUserId);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as PlayerInventoryData;
      // Ensure starter items are preserved
      const mergedSet = new Set([...DEFAULT_STARTER_ITEMS, ...(data.items || [])]);
      const mergedItems = Array.from(mergedSet);
      const updated: PlayerInventoryData = {
        ...data,
        items: mergedItems,
        totalCollected: mergedItems.length,
      };
      saveLocalInventory(updated);
      return updated;
    }
  } catch (error) {
    console.warn('Firestore fetch inventory note (using local cache):', error);
  }

  // Not found in Firestore or offline; return local inventory and attempt initialization
  const local = getLocalInventory(safeUserId);
  savePlayerInventoryToFirebase(local).catch((e) => console.warn('Background sync note:', e));
  return local;
}

/**
 * Saves or updates player inventory to Firebase Firestore and local storage
 */
export async function savePlayerInventoryToFirebase(
  inventory: PlayerInventoryData
): Promise<boolean> {
  const safeUserId = inventory.userId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const nowIso = new Date().toISOString();

  // Deduplicate and bound items array
  const uniqueItems = Array.from(new Set(inventory.items)).slice(0, 100);

  const payload: PlayerInventoryData = {
    userId: safeUserId,
    playerName: (inventory.playerName || auth.currentUser?.displayName || 'Player').trim().slice(0, 40) || 'Player',
    items: uniqueItems,
    equippedToolId: (inventory.equippedToolId || '').slice(0, 64),
    totalCollected: uniqueItems.length,
    createdAt: inventory.createdAt || nowIso,
    updatedAt: nowIso,
  };

  saveLocalInventory(payload);

  const currentAuth = auth.currentUser;
  if (!currentAuth || currentAuth.uid !== safeUserId) {
    return true;
  }

  const docRef = doc(db, COLLECTION_NAME, safeUserId);
  const path = `${COLLECTION_NAME}/${safeUserId}`;

  try {
    await setDoc(docRef, payload, { merge: true });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

/**
 * Subscribes to real-time updates for a player's inventory
 */
export function subscribePlayerInventory(
  userId: string,
  onUpdate: (data: PlayerInventoryData) => void
): () => void {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_\-]/g, '_');

  // Emit current local immediately
  onUpdate(getLocalInventory(safeUserId));

  if (!auth.currentUser || auth.currentUser.uid !== safeUserId) {
    return () => {};
  }

  const docRef = doc(db, COLLECTION_NAME, safeUserId);
  const path = `${COLLECTION_NAME}/${safeUserId}`;

  const unsubscribe = onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const remote = snap.data() as PlayerInventoryData;
        const mergedSet = new Set([...DEFAULT_STARTER_ITEMS, ...(remote.items || [])]);
        const mergedItems = Array.from(mergedSet);
        const resolved: PlayerInventoryData = {
          ...remote,
          items: mergedItems,
          totalCollected: mergedItems.length,
        };
        saveLocalInventory(resolved);
        onUpdate(resolved);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );

  return unsubscribe;
}

/**
 * Adds an item to the current player's inventory if not already present
 */
export async function recordItemCollected(
  itemId: string,
  playerName?: string
): Promise<{ added: boolean; item?: InventoryItemDefinition; inventory: PlayerInventoryData }> {
  const currentUid = getCurrentUserId();
  const safeUserId = currentUid.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const currentInv = getLocalInventory(safeUserId);

  const itemDef = CATALOG_ITEMS[itemId];
  if (!itemDef) {
    return { added: false, inventory: currentInv };
  }

  if (currentInv.items.includes(itemId)) {
    return { added: false, item: itemDef, inventory: currentInv };
  }

  const updatedItems = [...currentInv.items, itemId];
  const nowIso = new Date().toISOString();

  const updatedInv: PlayerInventoryData = {
    ...currentInv,
    playerName: playerName || currentInv.playerName,
    items: updatedItems,
    totalCollected: updatedItems.length,
    updatedAt: nowIso,
  };

  saveLocalInventory(updatedInv);
  await savePlayerInventoryToFirebase(updatedInv);

  return { added: true, item: itemDef, inventory: updatedInv };
}
