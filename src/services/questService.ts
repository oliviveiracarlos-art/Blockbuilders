/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DailyQuest, DailyQuestState, DailyQuestType } from '../types/game';

const STORAGE_KEY = 'bloxiverse_daily_quests_v1';
const DAILY_BONUS_REWARD = 350;

type QuestListener = (state: DailyQuestState) => void;
const listeners = new Set<QuestListener>();

export function getTodayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateDailyQuests(dateKey: string): DailyQuest[] {
  return [
    {
      id: `quest_obby_${dateKey}`,
      type: 'obby_stages',
      title: 'Mestre do Obby',
      description: 'Conclua 3 fases desafiadoras no Mega Obby',
      icon: '🏃',
      target: 3,
      progress: 0,
      rewardCoins: 150,
      completed: false,
      claimed: false,
    },
    {
      id: `quest_arena_${dateKey}`,
      type: 'arena_kills',
      title: 'Guerreiro da Arena',
      description: 'Derrote 5 bots inimigos na Arena de Batalha',
      icon: '⚔️',
      target: 5,
      progress: 0,
      rewardCoins: 200,
      completed: false,
      claimed: false,
    },
    {
      id: `quest_tycoon_${dateKey}`,
      type: 'tycoon_cash',
      title: 'Magnata dos Negócios',
      description: 'Acumule $500 em dinheiro no Blox Tycoon',
      icon: '💰',
      target: 500,
      progress: 0,
      rewardCoins: 150,
      completed: false,
      claimed: false,
    },
    {
      id: `quest_sandbox_${dateKey}`,
      type: 'sandbox_blocks',
      title: 'Mestre Construtor',
      description: 'Construa 10 blocos no Studio Sandbox',
      icon: '🧱',
      target: 10,
      progress: 0,
      rewardCoins: 100,
      completed: false,
      claimed: false,
    },
    {
      id: `quest_zombie_${dateKey}`,
      type: 'zombie_survive',
      title: 'Sobrevivente da Floresta',
      description: 'Sobreviva até o amanhecer no Zombie Zone',
      icon: '🧟',
      target: 1,
      progress: 0,
      rewardCoins: 250,
      completed: false,
      claimed: false,
    },
  ];
}

export function loadDailyQuestState(): DailyQuestState {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: DailyQuestState = JSON.parse(raw);
      if (parsed.date === today && Array.isArray(parsed.quests) && parsed.quests.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to read daily quest state from storage:', err);
  }

  // Generate fresh state for today
  const freshState: DailyQuestState = {
    date: today,
    quests: generateDailyQuests(today),
    dailyBonusClaimed: false,
    dailyBonusReward: DAILY_BONUS_REWARD,
  };
  saveDailyQuestState(freshState);
  return freshState;
}

export function saveDailyQuestState(state: DailyQuestState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Failed to save daily quest state:', err);
  }
  listeners.forEach(fn => fn(state));
}

export function subscribeToDailyQuests(listener: QuestListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface ProgressResult {
  state: DailyQuestState;
  updated: boolean;
  newlyCompleted: DailyQuest[];
}

/**
 * Record progress for a quest type.
 * For `tycoon_cash`, amount can be cumulative or delta. If mode is absolute cumulative, pass true for isAbsolute.
 */
export function recordQuestProgress(
  type: DailyQuestType,
  amount: number = 1,
  isAbsolute: boolean = false
): ProgressResult {
  const state = loadDailyQuestState();
  let updated = false;
  const newlyCompleted: DailyQuest[] = [];

  const updatedQuests = state.quests.map(quest => {
    if (quest.type !== type || quest.claimed) {
      return quest;
    }

    const previousProgress = quest.progress;
    const wasCompleted = quest.completed;
    let nextProgress = isAbsolute ? Math.max(previousProgress, amount) : previousProgress + amount;

    if (nextProgress > quest.target) {
      nextProgress = quest.target;
    }

    if (nextProgress !== previousProgress) {
      updated = true;
      const isNowCompleted = nextProgress >= quest.target;
      if (isNowCompleted && !wasCompleted) {
        newlyCompleted.push({ ...quest, progress: nextProgress, completed: true });
      }
      return {
        ...quest,
        progress: nextProgress,
        completed: isNowCompleted,
      };
    }

    return quest;
  });

  if (updated) {
    const nextState: DailyQuestState = {
      ...state,
      quests: updatedQuests,
    };
    saveDailyQuestState(nextState);
    return { state: nextState, updated: true, newlyCompleted };
  }

  return { state, updated: false, newlyCompleted: [] };
}

export function claimQuestReward(questId: string): {
  success: boolean;
  rewardCoins: number;
  questTitle: string;
  allClaimed: boolean;
} {
  const state = loadDailyQuestState();
  const quest = state.quests.find(q => q.id === questId);

  if (!quest || !quest.completed || quest.claimed) {
    return { success: false, rewardCoins: 0, questTitle: '', allClaimed: false };
  }

  const updatedQuests = state.quests.map(q => {
    if (q.id === questId) {
      return { ...q, claimed: true };
    }
    return q;
  });

  const allClaimed = updatedQuests.every(q => q.claimed);

  const nextState: DailyQuestState = {
    ...state,
    quests: updatedQuests,
  };
  saveDailyQuestState(nextState);

  return {
    success: true,
    rewardCoins: quest.rewardCoins,
    questTitle: quest.title,
    allClaimed,
  };
}

export function claimDailyBonusChest(): { success: boolean; rewardCoins: number } {
  const state = loadDailyQuestState();
  const allQuestsClaimed = state.quests.length > 0 && state.quests.every(q => q.claimed);

  if (!allQuestsClaimed || state.dailyBonusClaimed) {
    return { success: false, rewardCoins: 0 };
  }

  const nextState: DailyQuestState = {
    ...state,
    dailyBonusClaimed: true,
  };
  saveDailyQuestState(nextState);

  return {
    success: true,
    rewardCoins: state.dailyBonusReward,
  };
}

export function getUnclaimedCount(state: DailyQuestState): number {
  let count = state.quests.filter(q => q.completed && !q.claimed).length;
  const allQuestsClaimed = state.quests.length > 0 && state.quests.every(q => q.claimed);
  if (allQuestsClaimed && !state.dailyBonusClaimed) {
    count += 1;
  }
  return count;
}

export function getRemainingTimeUntilMidnight(): { hours: number; minutes: number; seconds: number; formatted: string } {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return { hours, minutes, seconds, formatted };
}
