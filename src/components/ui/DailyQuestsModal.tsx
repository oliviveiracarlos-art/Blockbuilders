/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, Gift, Sparkles, Clock, Target, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { DailyQuest, DailyQuestState } from '../../types/game';
import {
  claimDailyBonusChest,
  claimQuestReward,
  getRemainingTimeUntilMidnight,
  loadDailyQuestState,
  subscribeToDailyQuests,
} from '../../services/questService';

interface DailyQuestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimReward: (coins: number, title: string) => void;
}

export const DailyQuestsModal: React.FC<DailyQuestsModalProps> = ({
  isOpen,
  onClose,
  onClaimReward,
}) => {
  const [questState, setQuestState] = useState<DailyQuestState>(loadDailyQuestState());
  const [countdown, setCountdown] = useState<string>('');

  // Subscribe to real-time quest updates and timer
  useEffect(() => {
    setQuestState(loadDailyQuestState());

    const unsubscribe = subscribeToDailyQuests(state => {
      setQuestState({ ...state });
    });

    const updateTimer = () => {
      const { formatted } = getRemainingTimeUntilMidnight();
      setCountdown(formatted);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const totalQuests = questState.quests.length;
  const completedCount = questState.quests.filter(q => q.completed).length;
  const claimedCount = questState.quests.filter(q => q.claimed).length;
  const allQuestsClaimed = totalQuests > 0 && claimedCount === totalQuests;

  const handleClaimQuest = (quest: DailyQuest) => {
    const result = claimQuestReward(quest.id);
    if (result.success) {
      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.6 },
      });
      onClaimReward(result.rewardCoins, result.questTitle);
    }
  };

  const handleClaimChest = () => {
    const result = claimDailyBonusChest();
    if (result.success) {
      confetti({
        particleCount: 120,
        spread: 100,
        origin: { y: 0.5 },
      });
      onClaimReward(result.rewardCoins, 'Baú Mestre Diário');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl bg-slate-900 border-2 border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative p-5 bg-gradient-to-r from-amber-600/30 via-slate-800 to-indigo-900/40 border-b border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl shadow-inner">
              🎯
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-white tracking-wide">
                  Missões Diárias
                </h2>
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  RESET DIÁRIO
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Complete os objetivos de hoje para ganhar BloxCoins bônus e desbloquear o Baú Mestre!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Countdown Badge */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/90 border border-slate-700 rounded-lg text-xs font-mono text-slate-300">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>{countdown || '--:--:--'}</span>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              title="Fechar (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Daily Progress summary */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Target className="w-5 h-5 text-sky-400" />
              <div>
                <span className="text-xs font-bold text-slate-200">
                  Progresso Diário: {claimedCount} de {totalQuests} Missões Concluídas
                </span>
                <div className="w-48 sm:w-64 h-2 bg-slate-900 rounded-full mt-1 overflow-hidden border border-slate-700/60">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${totalQuests > 0 ? (claimedCount / totalQuests) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-400 sm:text-right">
              <span>Novas missões às 00:00</span>
            </div>
          </div>

          {/* Quests List */}
          <div className="space-y-3">
            {questState.quests.map(quest => {
              const progressPct = Math.min(100, Math.round((quest.progress / quest.target) * 100));

              return (
                <div
                  key={quest.id}
                  className={`relative p-4 rounded-xl border transition-all ${
                    quest.claimed
                      ? 'bg-slate-800/30 border-slate-700/40 opacity-75'
                      : quest.completed
                      ? 'bg-gradient-to-r from-emerald-950/40 via-slate-800/90 to-amber-950/30 border-emerald-500/50 shadow-lg shadow-emerald-900/10'
                      : 'bg-slate-800/70 border-slate-700/80 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="text-2xl p-2 rounded-lg bg-slate-900/80 border border-slate-700/80 flex items-center justify-center shrink-0">
                        {quest.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-white">{quest.title}</h3>
                          {quest.claimed ? (
                            <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" /> Resgatado
                            </span>
                          ) : quest.completed ? (
                            <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-400/40 animate-pulse">
                              <Sparkles className="w-3 h-3" /> Concluído!
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5">{quest.description}</p>
                      </div>
                    </div>

                    {/* Reward Badge / Claim Button */}
                    <div className="shrink-0 flex items-center">
                      {quest.claimed ? (
                        <div className="px-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-lg text-xs font-semibold text-slate-400">
                          +{quest.rewardCoins} 🪙
                        </div>
                      ) : quest.completed ? (
                        <button
                          onClick={() => handleClaimQuest(quest)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white font-bold text-xs rounded-lg shadow-lg shadow-emerald-600/30 active:scale-95 transition cursor-pointer"
                        >
                          <Gift className="w-4 h-4" />
                          <span>Resgatar +{quest.rewardCoins} 🪙</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 px-3 py-1.5 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-300 text-xs font-bold">
                          +{quest.rewardCoins} 🪙
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                      <span>Progresso:</span>
                      <span className="font-mono text-slate-200">
                        {quest.progress} / {quest.target} ({progressPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/60">
                      <div
                        className={`h-full transition-all duration-300 ${
                          quest.claimed
                            ? 'bg-slate-600'
                            : quest.completed
                            ? 'bg-gradient-to-r from-emerald-400 to-green-500'
                            : 'bg-gradient-to-r from-sky-500 to-indigo-500'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Master Chest Reward Box */}
          <div
            className={`p-4 rounded-xl border transition-all ${
              questState.dailyBonusClaimed
                ? 'bg-slate-800/40 border-slate-700/40 text-slate-400'
                : allQuestsClaimed
                ? 'bg-gradient-to-r from-amber-900/40 via-yellow-950/50 to-amber-900/40 border-amber-500/60 shadow-xl shadow-amber-900/20'
                : 'bg-slate-800/40 border-slate-700/60'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-3xl">
                  🎁
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-white">
                      Baú Mestre Diário
                    </h3>
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-400/30">
                      +{questState.dailyBonusReward} BloxCoins
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Resgate todas as 4 missões diárias para abrir este baú dourado supremo!
                  </p>
                </div>
              </div>

              {questState.dailyBonusClaimed ? (
                <div className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Baú Coletado Hoje!
                </div>
              ) : allQuestsClaimed ? (
                <button
                  onClick={handleClaimChest}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/30 hover:brightness-110 active:scale-95 transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>ABRIR BAÚ MESTRE (+{questState.dailyBonusReward})</span>
                </button>
              ) : (
                <div className="text-xs font-semibold text-slate-400 px-3 py-1.5 bg-slate-900/80 rounded-lg border border-slate-800">
                  Bloqueado ({claimedCount}/{totalQuests})
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-300">Dica:</span>
            <span>Pressione <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-slate-200 font-mono">Q</kbd> para abrir as missões rapidamente</span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
