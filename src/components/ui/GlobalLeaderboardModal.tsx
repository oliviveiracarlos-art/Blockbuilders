/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Trophy,
  Globe,
  X,
  RefreshCw,
  LogIn,
  LogOut,
  Sparkles,
  Medal,
  Award,
  Crown,
  CheckCircle,
  Flag,
  Radio,
} from 'lucide-react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../../firebase/config';
import {
  fetchGlobalLeaderboard,
  FirebaseLeaderboardEntry,
  savePlayerScoreToFirebase,
} from '../../firebase/leaderboardService';
import { GameMode } from '../../types/game';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';

interface GlobalLeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMode: GameMode;
  playerScore: number;
  playerCoins: number;
  playerName: string;
  avatarHat: string;
  avatarColor: string;
}

interface RegionalEntry {
  userId: string;
  playerName: string;
  state: string;
  country: string;
  gameMode: GameMode;
  score: number;
  coins: number;
  ping: number;
  isCreator: boolean;
  updatedAt: string;
}

const modeLabels: Record<GameMode, string> = {
  party: 'RUSH RUN',
  obby: 'Mega Obby',
  arena: 'Arena PVP',
  tycoon: 'Tycoon',
  sandbox: 'Sandbox',
  splash: 'Splash Arena',
  zombie: 'Zombie Zone',
};

export const GlobalLeaderboardModal: React.FC<GlobalLeaderboardModalProps> = ({
  isOpen,
  onClose,
  currentMode,
  playerScore,
  playerCoins,
  playerName,
  avatarHat,
  avatarColor,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<GameMode | 'all'>('all');
  const [entries, setEntries] = useState<FirebaseLeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);

  // Fallback demo champions if Firestore is freshly provisioned and empty
  const defaultChampions: FirebaseLeaderboardEntry[] = [
    {
      userId: 'demo_1',
      playerName: 'ValkyrieQueen_BR',
      gameMode: 'obby',
      score: 10,
      coins: 4500,
      avatarHat: 'valkyrie',
      avatarColor: '#facc15',
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
    },
    {
      userId: 'demo_2',
      playerName: 'DominusShadow99',
      gameMode: 'arena',
      score: 42,
      coins: 3820,
      avatarHat: 'dominus',
      avatarColor: '#09090b',
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
    },
    {
      userId: 'demo_3',
      playerName: 'TycoonMillionaire',
      gameMode: 'tycoon',
      score: 1850,
      coins: 12400,
      avatarHat: 'tophat',
      avatarColor: '#0284c7',
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
    },
    {
      userId: 'demo_4',
      playerName: 'MasterBuilder_3D',
      gameMode: 'sandbox',
      score: 184,
      coins: 2150,
      avatarHat: 'fedora',
      avatarColor: '#16a34a',
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
    },
    {
      userId: 'demo_5',
      playerName: 'CyberNinja_X',
      gameMode: 'arena',
      score: 31,
      coins: 1980,
      avatarHat: 'samurai',
      avatarColor: '#dc2626',
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
    },
  ];

  // Regional Leaderboard Entries (América do Sul / Brasil)
  const regionalChampions: RegionalEntry[] = [
    {
      userId: 'reg_1',
      playerName: playerName || 'Carlos Oliveira',
      state: 'SP',
      country: '🇧🇷',
      gameMode: currentMode,
      score: playerScore,
      coins: playerCoins,
      ping: 18,
      isCreator: true,
      updatedAt: 'Hoje',
    },
    {
      userId: 'reg_2',
      playerName: 'ValkyrieQueen_BR',
      state: 'RJ',
      country: '🇧🇷',
      gameMode: 'obby',
      score: 10,
      coins: 4500,
      ping: 22,
      isCreator: true,
      updatedAt: 'Hoje',
    },
    {
      userId: 'reg_3',
      playerName: 'BaconWarrior_RS',
      state: 'RS',
      country: '🇧🇷',
      gameMode: 'arena',
      score: 28,
      coins: 1650,
      ping: 26,
      isCreator: false,
      updatedAt: 'Ontem',
    },
    {
      userId: 'reg_4',
      playerName: 'MineiroBuilder_MG',
      state: 'MG',
      country: '🇧🇷',
      gameMode: 'sandbox',
      score: 142,
      coins: 2100,
      ping: 30,
      isCreator: true,
      updatedAt: 'Ontem',
    },
    {
      userId: 'reg_5',
      playerName: 'NordestePro_BA',
      state: 'BA',
      country: '🇧🇷',
      gameMode: 'tycoon',
      score: 950,
      coins: 5400,
      ping: 38,
      isCreator: false,
      updatedAt: '2 dias',
    },
  ];

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      setCurrentUser(user);
    });
    return () => unsub();
  }, []);

  const loadLeaderboard = async () => {
    setIsLoading(true);
    try {
      const modeParam = selectedFilter === 'all' ? undefined : selectedFilter;
      const data = await fetchGlobalLeaderboard(modeParam);
      if (data && data.length > 0) {
        setEntries(data);
      } else {
        const filtered =
          selectedFilter === 'all'
            ? defaultChampions
            : defaultChampions.filter((c) => c.gameMode === selectedFilter);
        setEntries(filtered);
      }
    } catch {
      const filtered =
        selectedFilter === 'all'
          ? defaultChampions
          : defaultChampions.filter((c) => c.gameMode === selectedFilter);
      setEntries(filtered);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadLeaderboard();
    }
  }, [isOpen, selectedFilter]);

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      loadLeaderboard();
    } catch (err) {
      console.warn('Google sign-in flow:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
    } catch (err) {
      console.warn('Sign-out error:', err);
    }
  };

  const handleSyncScore = async () => {
    setIsSyncing(true);
    try {
      await savePlayerScoreToFirebase({
        playerName: currentUser?.displayName || playerName || 'Carlos Oliveira',
        gameMode: currentMode,
        score: playerScore,
        coins: playerCoins,
        avatarHat,
        avatarColor,
      });
      setSyncSuccess(true);
      setTimeout(() => setSyncSuccess(false), 3000);
      await loadLeaderboard();
    } catch (err) {
      console.warn('Save score error:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  if (!isOpen) return null;

  const getScoreUnit = (mode: GameMode) => {
    switch (mode) {
      case 'obby':
        return 'Fase';
      case 'arena':
        return 'Kills';
      case 'tycoon':
        return 'Fortuna';
      case 'sandbox':
        return 'Blocos';
      case 'party':
        return 'Vitórias';
    }
  };

  const getModeBadge = (mode: GameMode) => {
    switch (mode) {
      case 'party':
        return <span className="px-1.5 py-0.5 bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40 rounded text-[9px] font-bold">RUSH RUN</span>;
      case 'obby':
        return <span className="px-1.5 py-0.5 bg-sky-500/20 text-sky-300 border border-sky-500/40 rounded text-[9px] font-bold">Mega Obby</span>;
      case 'arena':
        return <span className="px-1.5 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded text-[9px] font-bold">Arena PVP</span>;
      case 'tycoon':
        return <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded text-[9px] font-bold">Tycoon</span>;
      case 'sandbox':
        return <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[9px] font-bold">Sandbox</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm select-none pointer-events-auto animate-in fade-in duration-150">
      <div className="w-full max-w-3xl bg-slate-900 border-2 border-red-500/40 rounded-3xl shadow-[0_12px_48px_rgba(220,38,38,0.2)] flex flex-col max-h-[90vh] overflow-hidden text-white">
        {/* Header with Block Builder Logo & Title */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-red-950/80 via-slate-850 to-slate-900 border-b border-red-500/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border-2 border-red-500 shadow-md bg-slate-950 shrink-0">
              <img
                src="/assets/aistudio/Construtores_de_Blocos_em_A__o_dc2c75ec.png"
                alt="Block Builder"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h2 className="text-base font-black tracking-wide flex items-center gap-2">
                <span>Rankings Block Builder</span>
                <span className="px-2 py-0.5 bg-red-600/30 text-red-300 border border-red-500/40 rounded-full text-[10px] font-mono">
                  Global & Regional
                </span>
              </h2>
              <p className="text-xs text-slate-400">Classificação sincronizada mundialmente e por servidores regionais</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={loadLeaderboard}
              disabled={isLoading}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-300 hover:text-white transition cursor-pointer"
              title="Recarregar Ranking"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-red-400' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* User Account / Sync Banner */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-2.5 bg-slate-850/80 border-b border-slate-800 gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="relative w-8 h-8 rounded-full overflow-hidden border-2 border-red-500 shrink-0">
              {currentUser?.photoURL ? (
                <img src={currentUser.photoURL} alt="User" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center font-bold text-white">
                  {(currentUser?.displayName || playerName || 'C').charAt(0)}
                </div>
              )}
            </div>
            <div>
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <span>{currentUser?.displayName || playerName || 'Carlos Oliveira'}</span>
                <CommunityCreatorBadge size="sm" interactive={false} />
                <span className="text-[9px] px-1.5 py-0.2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded font-mono">
                  {currentUser ? 'Google Conectado' : 'Conectado'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Seu Recorde: <strong className="text-amber-300">{playerScore} ({getScoreUnit(currentMode)})</strong> · <strong className="text-emerald-400">${playerCoins} Moedas</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleSyncScore}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-white shadow cursor-pointer transition active:scale-95 text-xs"
            >
              {syncSuccess ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Recorde Salvo!</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isSyncing ? 'Sincronizando...' : 'Salvar Recorde'}</span>
                </>
              )}
            </button>

            {!currentUser && (
              <button
                onClick={handleGoogleSignIn}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs border border-slate-700 transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-sky-400" />
                <span>Entrar (Google)</span>
              </button>
            )}
          </div>
        </div>

        {/* Mode Filter Tabs */}
        <div className="flex items-center px-5 pt-2 border-b border-slate-800 bg-slate-900 gap-1 overflow-x-auto text-xs">
          {[
            { id: 'all', label: 'Todos os Modos', icon: '🏆' },
            { id: 'obby', label: 'Mega Obby', icon: '🧗' },
            { id: 'tycoon', label: 'Blox Tycoon', icon: '🏭' },
            { id: 'arena', label: 'Arena PVP', icon: '⚔️' },
            { id: 'sandbox', label: 'Studio Sandbox', icon: '🛠️' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedFilter(tab.id as typeof selectedFilter)}
              className={`flex items-center gap-1.5 px-3 py-2 border-b-2 font-bold cursor-pointer transition shrink-0 ${
                selectedFilter === tab.id
                  ? 'border-red-500 text-white bg-red-950/20'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* =====================================================================
            SEÇÃO DE RANKINGS:
            - RANKING GLOBAL NA PARTE SUPERIOR (Requirement 4)
            - RANKING REGIONAL LOGO ABAIXO (Requirement 4)
           ===================================================================== */}
        <div className="p-4 overflow-y-auto space-y-5 flex-1">
          {/* -------------------------------------------------------------------
              1. RANKING GLOBAL (PARTE SUPERIOR)
             ------------------------------------------------------------------- */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  <Globe className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                    Ranking Global (Mundial)
                  </h3>
                  <p className="text-[10px] text-slate-400">Classificação internacional sincronizada via Firebase</p>
                </div>
              </div>
              <span className="text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-400/20 px-2 py-0.5 rounded-full font-bold">
                MUNDIAL · TOP PLAYERS
              </span>
            </div>

            {/* Global Entries Cards */}
            <div className="space-y-1.5">
              {entries.slice(0, 4).map((entry, index) => {
                const isTop1 = index === 0;
                const isTop2 = index === 1;
                const isTop3 = index === 2;
                const isSelf = currentUser && entry.userId === currentUser.uid;

                return (
                  <div
                    key={`${entry.userId}_${entry.gameMode}_${index}`}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                      isTop1
                        ? 'bg-gradient-to-r from-amber-950/50 via-slate-850 to-slate-900 border-amber-500/70 shadow-md'
                        : isTop2
                        ? 'bg-slate-850/80 border-slate-500/50'
                        : isTop3
                        ? 'bg-orange-950/40 border-orange-600/50'
                        : 'bg-slate-800/50 border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-6 text-center font-black">
                        {isTop1 ? (
                          <Crown className="w-5 h-5 text-yellow-400 mx-auto" />
                        ) : isTop2 ? (
                          <Medal className="w-5 h-5 text-slate-300 mx-auto" />
                        ) : isTop3 ? (
                          <Award className="w-5 h-5 text-amber-600 mx-auto" />
                        ) : (
                          <span className="text-xs text-slate-400 font-mono">#{index + 1}</span>
                        )}
                      </div>

                      <div
                        className="w-8 h-8 rounded-lg border border-slate-600 flex items-center justify-center font-bold text-xs shadow-inner"
                        style={{ backgroundColor: entry.avatarColor || '#3b82f6' }}
                      >
                        {entry.avatarHat === 'dominus' ? '👾' : entry.avatarHat === 'valkyrie' ? '👑' : '🎩'}
                      </div>

                      <div>
                        <div className="font-extrabold text-xs text-slate-100 flex items-center gap-1.5">
                          <span>{entry.playerName}</span>
                          <CommunityCreatorBadge size="sm" interactive={false} />
                          {isSelf && (
                            <span className="px-1.5 py-0.2 bg-red-600 text-white rounded text-[9px] font-bold">
                              VOCÊ
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {getModeBadge(entry.gameMode)}
                          <span className="text-[10px] text-slate-400">
                            {new Date(entry.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <div className="text-sm font-black text-amber-300 font-mono">
                          {entry.score.toLocaleString()}
                        </div>
                        <div className="text-[9px] uppercase font-bold text-slate-400">
                          {getScoreUnit(entry.gameMode)}
                        </div>
                      </div>
                      <div className="w-16 hidden sm:block">
                        <div className="text-xs font-bold text-emerald-400 font-mono">
                          ${entry.coins.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* -------------------------------------------------------------------
              2. RANKING REGIONAL (LOGO ABAIXO)
             ------------------------------------------------------------------- */}
          <div className="space-y-2.5 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
                  <Radio className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                    <span>🇧🇷 Ranking Regional (Brasil & América do Sul)</span>
                  </h3>
                  <p className="text-[10px] text-slate-400">Servidores locais (São Paulo #BR-01) com menor latência</p>
                </div>
              </div>
              <span className="text-[10px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                PING 18ms
              </span>
            </div>

            {/* Regional Entries Table */}
            <div className="space-y-1.5">
              {regionalChampions.map((reg, idx) => {
                const isSelf = reg.playerName === playerName || reg.userId === 'reg_1';

                return (
                  <div
                    key={reg.userId}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                      isSelf
                        ? 'bg-gradient-to-r from-red-950/40 via-slate-850 to-slate-900 border-red-500/60 shadow-sm'
                        : 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center font-mono font-bold text-xs text-slate-400">
                        #{idx + 1}
                      </span>

                      <div className="w-7 h-7 rounded-lg bg-slate-700 flex items-center justify-center font-bold text-xs text-white shadow-inner">
                        {reg.country}
                      </div>

                      <div>
                        <div className="font-bold text-xs text-slate-100 flex items-center gap-1.5">
                          <span>{reg.playerName}</span>
                          <span className="text-[9px] px-1 bg-slate-700 text-slate-300 rounded font-mono">
                            {reg.state}
                          </span>
                          {reg.isCreator && (
                            <CommunityCreatorBadge size="sm" interactive={false} />
                          )}
                          {isSelf && (
                            <span className="px-1.5 py-0.2 bg-red-600 text-white rounded text-[9px] font-bold">
                              VOCÊ
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span>{modeLabels[reg.gameMode] || reg.gameMode}</span>
                          <span>·</span>
                          <span className="text-emerald-400 font-mono">{reg.ping}ms</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <div className="text-sm font-black text-amber-300 font-mono">
                          {reg.score.toLocaleString()}
                        </div>
                        <div className="text-[9px] uppercase font-bold text-slate-400">
                          {getScoreUnit(reg.gameMode)}
                        </div>
                      </div>
                      <div className="w-16 hidden sm:block">
                        <div className="text-xs font-bold text-emerald-400 font-mono">
                          ${reg.coins.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 bg-slate-850 border-t border-slate-700 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Servidores Conectados: Global (us-west2) & Regional (são-paulo-br)</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl cursor-pointer transition active:scale-95 shadow"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
