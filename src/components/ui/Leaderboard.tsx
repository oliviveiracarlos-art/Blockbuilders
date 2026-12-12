/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Users, ChevronRight, Award, Globe, Flag, Sparkles } from 'lucide-react';
import { GameMode, LeaderboardPlayer } from '../../types/game';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';

interface LeaderboardProps {
  currentMode: GameMode;
  playerCoins: number;
  playerScore: number;
  playerName: string;
  onOpenGlobalLeaderboard?: () => void;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  currentMode,
  playerCoins,
  playerScore,
  playerName,
  onOpenGlobalLeaderboard,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const getScoreHeader = () => {
    switch (currentMode) {
      case 'obby':
        return 'Fase';
      case 'arena':
        return 'Kills';
      case 'tycoon':
        return 'Valor';
      case 'sandbox':
        return 'Blocos';
      case 'party':
        return 'Tempo';
      case 'splash':
        return 'Tinta %';
      case 'zombie':
        return 'Tempo';
      default:
        return 'Pontos';
    }
  };

  // 1. Top Global Players (Ranking Global na parte superior)
  const globalChampions = [
    {
      id: 'g1',
      name: 'ValkyrieQueen_BR',
      score: currentMode === 'obby' ? 10 : currentMode === 'arena' ? 42 : 12400,
      coins: 4500,
      country: '🇧🇷',
      rank: 1,
      isCreator: true,
    },
    {
      id: 'g2',
      name: 'DominusShadow99',
      score: currentMode === 'obby' ? 9 : currentMode === 'arena' ? 38 : 9800,
      coins: 3820,
      country: '🇺🇸',
      rank: 2,
      isCreator: false,
    },
    {
      id: 'g3',
      name: 'MasterBuilder_3D',
      score: currentMode === 'obby' ? 8 : currentMode === 'arena' ? 26 : 7400,
      coins: 2950,
      country: '🇩🇪',
      rank: 3,
      isCreator: true,
    },
  ];

  // 2. Regional Players (Ranking Regional logo abaixo)
  const regionalPlayers: (LeaderboardPlayer & { country: string; isCreator?: boolean })[] = [
    {
      id: 'self',
      name: playerName || 'Você (Jogador)',
      role: 'VIP',
      coins: playerCoins,
      score: playerScore,
      ping: 18,
      country: '🇧🇷',
      isSelf: true,
      isCreator: true,
    },
    {
      id: 'bot1',
      name: 'ValkyrieQueen',
      role: 'PRO',
      coins: 840,
      score: currentMode === 'obby' ? 7 : currentMode === 'arena' ? 12 : 650,
      ping: 24,
      country: '🇧🇷',
      isCreator: true,
    },
    {
      id: 'bot3',
      name: 'BaconWarrior_SP',
      role: 'MEMBER',
      coins: 430,
      score: currentMode === 'obby' ? 5 : currentMode === 'arena' ? 9 : 340,
      ping: 28,
      country: '🇧🇷',
    },
    {
      id: 'bot2',
      name: 'NoobLord2026',
      role: 'GUEST',
      coins: 190,
      score: currentMode === 'obby' ? 3 : currentMode === 'arena' ? 4 : 120,
      ping: 32,
      country: '🇧🇷',
    },
    {
      id: 'bot4',
      name: 'GauchoBuilder',
      role: 'GUEST',
      coins: 110,
      score: currentMode === 'obby' ? 2 : currentMode === 'arena' ? 2 : 75,
      ping: 36,
      country: '🇧🇷',
    },
  ];

  regionalPlayers.sort((a, b) => b.score - a.score);

  return (
    <div className="hidden md:block absolute top-14 right-2 z-30 select-none">
      <div className="flex items-start">
        {/* Toggle tab button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/70 rounded-xl shadow-lg cursor-pointer transition"
          title="Placar de Líderes (Global & Regional)"
        >
          {isOpen ? <ChevronRight className="w-4 h-4" /> : <Users className="w-4 h-4 text-amber-400" />}
        </button>

        {isOpen && (
          <div className="ml-1 w-72 sm:w-80 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-3 text-xs text-white max-h-[80vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80">
              <div className="flex items-center gap-1.5 font-black text-slate-200">
                <Award className="w-4 h-4 text-amber-400" />
                <span className="tracking-wide">Classificação Block Builder</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Servidor #BR-01</span>
            </div>

            {/* =================================================================
                SEÇÃO 1: RANKING GLOBAL (NA PARTE SUPERIOR)
               ================================================================= */}
            <div className="mb-3 p-2 bg-gradient-to-br from-amber-950/30 to-slate-800/60 border border-amber-500/30 rounded-xl">
              <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-amber-500/20">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-300 uppercase tracking-wider">
                  <Globe className="w-3.5 h-3.5 text-amber-400" />
                  <span>Ranking Global</span>
                </div>
                <span className="text-[9px] font-mono text-amber-400/80 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-400/20">
                  TOP 3 MUNDIAL
                </span>
              </div>

              <div className="space-y-1">
                {globalChampions.map((champ) => (
                  <div
                    key={champ.id}
                    className="grid grid-cols-12 items-center px-1.5 py-1 rounded-lg text-[10px] font-semibold bg-slate-800/60 border border-slate-700/50"
                  >
                    <div className="col-span-7 flex items-center gap-1.5 truncate">
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center font-black text-[9px] ${
                        champ.rank === 1 ? 'bg-amber-400 text-slate-950' : champ.rank === 2 ? 'bg-slate-300 text-slate-950' : 'bg-amber-700 text-white'
                      }`}>
                        {champ.rank}
                      </span>
                      <span>{champ.country}</span>
                      <span className="truncate text-slate-200">{champ.name}</span>
                      {champ.isCreator && (
                        <CommunityCreatorBadge size="sm" interactive={false} />
                      )}
                    </div>
                    <div className="col-span-3 text-right font-mono font-bold text-amber-300">
                      {champ.score} {getScoreHeader().toLowerCase()}
                    </div>
                    <div className="col-span-2 text-right font-mono text-emerald-400">
                      ${champ.coins}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* =================================================================
                SEÇÃO 2: RANKING REGIONAL (LOGO ABAIXO)
               ================================================================= */}
            <div className="p-2 bg-slate-850/70 border border-sky-500/30 rounded-xl">
              <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-700/60">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-sky-300 uppercase tracking-wider">
                  <span>🇧🇷</span>
                  <span>Ranking Regional (Brasil)</span>
                </div>
                <span className="text-[9px] font-mono text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  18ms
                </span>
              </div>

              {/* Table Column Labels */}
              <div className="grid grid-cols-12 text-[9px] uppercase font-bold text-slate-400 pb-1 px-1">
                <div className="col-span-6">Jogador</div>
                <div className="col-span-3 text-right">{getScoreHeader()}</div>
                <div className="col-span-3 text-right">Moedas</div>
              </div>

              {/* Regional Players List */}
              <div className="space-y-1">
                {regionalPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`grid grid-cols-12 items-center px-1.5 py-1 rounded-md text-[10px] font-semibold transition ${
                      p.isSelf
                        ? 'bg-red-600/20 border border-red-500/60 text-white shadow-sm'
                        : 'hover:bg-slate-800/80 text-slate-300'
                    }`}
                  >
                    <div className="col-span-6 flex items-center gap-1 truncate">
                      <span className="text-[9px] text-slate-400 font-mono w-3.5">
                        {idx + 1}.
                      </span>
                      <span>{p.country}</span>
                      <span className="truncate">{p.name}</span>
                      {p.isCreator && (
                        <CommunityCreatorBadge size="sm" interactive={false} />
                      )}
                    </div>
                    <div className="col-span-3 text-right font-mono font-bold text-amber-300">
                      {p.score}
                    </div>
                    <div className="col-span-3 text-right font-mono text-emerald-400">
                      ${p.coins}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Global & Regional Leaderboard Full Modal Trigger */}
            {onOpenGlobalLeaderboard && (
              <button
                onClick={onOpenGlobalLeaderboard}
                className="w-full mt-2.5 py-2 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 rounded-xl text-[11px] font-black text-white flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer active:scale-95 border border-white/20"
              >
                <span>🏆 Ver Rankings Detalhados (Global & Regional)</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
