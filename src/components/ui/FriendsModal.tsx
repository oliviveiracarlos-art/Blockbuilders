/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  UserCheck,
  Send,
  X,
  Search,
  Sparkles,
  Check,
  AlertCircle,
  LogIn,
  RotateCw,
  Eye,
} from 'lucide-react';
import {
  FriendItem,
  FriendRequest,
  PlayerProfile,
  respondToFriendRequest,
  cancelFriendRequest,
  searchPlayersByUsername,
  sendFriendRequest,
  sendGameSessionInvite,
} from '../../firebase/friendsService';
import { AvatarConfig, GameMode } from '../../types/game';
import { auth, googleProvider } from '../../firebase/config';
import { signInWithPopup } from 'firebase/auth';
import confetti from 'canvas-confetti';
import {
  OFFICIAL_CHARACTERS,
  OfficialCharacter,
  getOfficialCharacterById,
  getOfficialCharacterForIdentifier,
} from '../../data/officialCharacters';

interface FriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  friends: FriendItem[];
  pendingRequests: FriendRequest[];
  sentRequests?: FriendRequest[];
  initialTab?: 'friends' | 'add' | 'requests';
  currentMode: GameMode;
  myUsername: string;
  myAvatarConfig: AvatarConfig;
  onJoinSession: (mode: GameMode, friendName: string) => void;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  isOpen,
  onClose,
  friends,
  pendingRequests,
  sentRequests = [],
  initialTab = 'friends',
  currentMode,
  myUsername,
  myAvatarConfig,
  onJoinSession,
}) => {
  const [activeTab, setActiveTab] = useState<'friends' | 'add' | 'requests'>(initialTab);
  const [requestSubTab, setRequestSubTab] = useState<'received' | 'sent'>('received');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlayerProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [invitedFriendId, setInvitedFriendId] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [previewTarget, setPreviewTarget] = useState<{
    username: string;
    char: OfficialCharacter;
    statusText: string;
  } | null>(null);
  const [previewBack, setPreviewBack] = useState(false);

  if (!isOpen) return null;

  const myOfficialChar = getOfficialCharacterById(myAvatarConfig.officialCharacterId);

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMsg({ text, type });
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const results = await searchPlayersByUsername(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        showFeedback(`Nenhum jogador encontrado com "${searchQuery}".`, 'error');
      }
    } catch {
      showFeedback('Erro ao pesquisar jogadores.', 'error');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendFriendRequest = async (target: {
    userId: string;
    username: string;
    avatarColor?: string;
    avatarHat?: string;
  }) => {
    try {
      const res = await sendFriendRequest(target, {
        username: myUsername,
        avatarConfig: myAvatarConfig,
      });
      if (res.success) {
        confetti({ particleCount: 40, spread: 50, origin: { y: 0.6 } });
        showFeedback(res.message, 'success');
      } else {
        showFeedback(res.message, 'error');
      }
    } catch {
      showFeedback('Erro ao enviar solicitação.', 'error');
    }
  };

  const handleRespondRequest = async (requestId: string, accept: boolean) => {
    try {
      const res = await respondToFriendRequest(requestId, accept);
      if (accept) {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      }
      showFeedback(res.message, 'success');
    } catch {
      showFeedback('Erro ao processar solicitação.', 'error');
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    try {
      const res = await cancelFriendRequest(requestId);
      showFeedback(res?.message || 'Solicitação cancelada.', 'success');
    } catch {
      showFeedback('Erro ao cancelar solicitação.', 'error');
    }
  };

  const handleInviteToSession = async (friend: FriendItem) => {
    setInvitedFriendId(friend.userId);
    try {
      const res = await sendGameSessionInvite(friend, currentMode, myUsername);
      showFeedback(res.message, 'success');
    } catch {
      showFeedback('Falha ao enviar convite.', 'error');
    } finally {
      setTimeout(() => setInvitedFriendId(null), 2500);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showFeedback('Conectado ao Firebase com sucesso!', 'success');
    } catch {
      showFeedback('Não foi possível conectar com o Google.', 'error');
    }
  };

  const filteredFriends = friends.filter((f) =>
    f.username.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const modeLabels: Record<GameMode, { label: string; icon: string }> = {
    party: { label: 'RUSH RUN', icon: '🏃' },
    obby: { label: 'Mega Obby 2026', icon: '🧗' },
    arena: { label: 'Battle Arena PVP', icon: '⚔️' },
    sandbox: { label: 'Studio Sandbox', icon: '🛠️' },
    tycoon: { label: 'Blox Tycoon', icon: '🏭' },
    splash: { label: 'Splash Arena 4v4', icon: '🎨' },
    zombie: { label: 'Zombie Zone', icon: '🧟' },
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm select-none"
    >
      <div
        className="relative w-full max-w-2xl bg-slate-900 border-2 border-indigo-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-indigo-900/60 via-slate-800 to-sky-900/40 border-b border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-xl shadow-inner">
              👥
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-wide">Comunidade & Amigos</h2>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  FIRESTORE
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Veja os avatares oficiais Climbies dos seus amigos e convide para jogar!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!auth.currentUser && (
              <button
                onClick={handleGoogleLogin}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-xs font-bold text-slate-200 transition cursor-pointer"
                title="Entrar com Google para sincronizar amigos em qualquer dispositivo"
              >
                <LogIn className="w-3.5 h-3.5 text-sky-400" />
                <span>Entrar (Google)</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Feedback Alert Banner */}
        {feedbackMsg && (
          <div
            className={`px-4 py-2 text-xs font-bold flex items-center gap-2 ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-950/80 text-emerald-200 border-b border-emerald-700/50'
                : 'bg-rose-950/80 text-rose-200 border-b border-rose-700/50'
            }`}
          >
            {feedbackMsg.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* Full-Body Official Climbies Avatar Preview Banner (when user inspects a friend) */}
        {previewTarget && (
          <div className="p-3.5 bg-gradient-to-r from-indigo-950 via-slate-900 to-sky-950 border-b border-sky-500/40 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="relative w-16 h-24 rounded-xl bg-slate-950/80 border border-sky-400/40 flex items-center justify-center shrink-0 p-1">
                <img
                  src={previewBack ? previewTarget.char.backImage : previewTarget.char.frontImage}
                  alt={previewTarget.username}
                  className="h-22 w-auto object-contain drop-shadow"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-white truncate">
                    {previewTarget.username}
                  </span>
                  <span
                    className="text-[10px] font-black px-2 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: previewTarget.char.accentColor }}
                  >
                    {previewTarget.char.shortName}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-sky-300 mt-0.5">
                  {previewTarget.char.outfitSummary}
                </div>
                <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">
                  {previewTarget.char.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setPreviewBack((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-sky-400/40 text-xs font-bold text-sky-200 flex items-center gap-1 cursor-pointer"
                title="Alternar Frente / Costas"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{previewBack ? 'Frente' : 'Costas'}</span>
              </button>
              <button
                onClick={() => setPreviewTarget(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                title="Fechar pré-visualização"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Tabs Bar */}
        <div className="flex border-b border-slate-800 bg-slate-950/50 px-4 pt-2 gap-2 text-xs font-bold">
          <button
            onClick={() => setActiveTab('friends')}
            className={`flex items-center gap-2 px-3 py-2 border-b-2 transition cursor-pointer ${
              activeTab === 'friends'
                ? 'border-indigo-400 text-indigo-200 bg-indigo-950/20'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Amigos ({friends.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('add')}
            className={`flex items-center gap-2 px-3 py-2 border-b-2 transition cursor-pointer ${
              activeTab === 'add'
                ? 'border-indigo-400 text-indigo-200 bg-indigo-950/20'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Adicionar por Nome</span>
          </button>

          <button
            onClick={() => setActiveTab('requests')}
            className={`relative flex items-center gap-2 px-3 py-2 border-b-2 transition cursor-pointer ${
              activeTab === 'requests'
                ? 'border-indigo-400 text-indigo-200 bg-indigo-950/20'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Solicitações</span>
            {pendingRequests.length > 0 && (
              <span className="bg-amber-500 text-slate-950 text-[10px] font-black rounded-full px-1.5 py-0.2 animate-pulse">
                {pendingRequests.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: FRIENDS LIST */}
        {activeTab === 'friends' && (
          <div className="p-4 overflow-y-auto space-y-3 flex-1">
            {/* Search filter within friends */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filtrar por nome de amigo..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-400"
              />
            </div>

            {filteredFriends.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <div className="text-4xl">👥</div>
                <div className="font-bold text-slate-300 text-sm">Nenhum amigo encontrado</div>
                <p className="text-xs">
                  Vá até a aba "Adicionar por Nome" para fazer amizade com outros jogadores do BLOCKBUILDERS!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredFriends.map((friend) => {
                  const officialChar = getOfficialCharacterForIdentifier(
                    friend.userId || friend.username,
                    friend.avatarHat
                  );
                  return (
                    <div
                      key={friend.userId}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 transition ${
                        friend.isOnline
                          ? 'bg-slate-800/70 border-slate-700/80 hover:border-indigo-500/50'
                          : 'bg-slate-800/35 border-slate-800 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Deterministic Official Climbie Avatar Portrait (Click to inspect full body) */}
                        <button
                          onClick={() => {
                            setPreviewBack(false);
                            setPreviewTarget({
                              username: friend.username,
                              char: officialChar,
                              statusText: friend.isOnline
                                ? modeLabels[friend.currentMode]?.label || friend.currentMode
                                : 'Offline',
                            });
                          }}
                          title={`Ver avatar completo de ${friend.username} (${officialChar.shortName})`}
                          className="relative shrink-0 cursor-pointer group"
                        >
                          <div
                            className="w-11 h-11 rounded-xl border-2 overflow-hidden shadow transition-transform group-hover:scale-105"
                            style={{
                              borderColor: officialChar.accentColor,
                              backgroundColor: '#0f172a',
                            }}
                          >
                            <img
                              src={officialChar.avatarImage}
                              alt={friend.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          {/* Status badge */}
                          <div
                            className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-900 ${
                              friend.isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                            }`}
                            title={friend.isOnline ? 'Online agora' : 'Offline'}
                          />
                        </button>

                        {/* Info */}
                        <div className="min-w-0">
                          <div className="font-extrabold text-xs text-white truncate flex items-center gap-1.5">
                            <span className="truncate">{friend.username}</span>
                            <span
                              className="text-[9px] font-black px-1.5 py-0.2 rounded-full text-white shrink-0"
                              style={{ backgroundColor: officialChar.accentColor }}
                            >
                              {officialChar.shortName}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 truncate flex items-center gap-1 mt-0.5">
                            {friend.isOnline ? (
                              <>
                                <span>{modeLabels[friend.currentMode]?.icon || '🎮'}</span>
                                <span className="text-sky-300 font-semibold truncate">
                                  {modeLabels[friend.currentMode]?.label || friend.currentMode}
                                </span>
                                {friend.currentMode === 'obby' && friend.currentStage && (
                                  <span className="text-amber-300 text-[10px]">
                                    (Fase {friend.currentStage})
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-slate-400 text-[10px]">
                                Offline • {officialChar.outfitSummary}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Actions: Inspect Avatar & Invite / Join */}
                      <div className="shrink-0 flex items-center gap-1">
                        <button
                          onClick={() => {
                            setPreviewBack(false);
                            setPreviewTarget({
                              username: friend.username,
                              char: officialChar,
                              statusText: friend.isOnline
                                ? modeLabels[friend.currentMode]?.label || friend.currentMode
                                : 'Offline',
                            });
                          }}
                          className="p-1.5 bg-slate-700/70 hover:bg-slate-700 text-sky-200 rounded-lg transition cursor-pointer"
                          title="Inspecionar avatar oficial 3D/2D"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {friend.isOnline ? (
                          <button
                            onClick={() => handleInviteToSession(friend)}
                            disabled={invitedFriendId === friend.userId}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow transition cursor-pointer active:scale-95"
                            title="Convidar amigo para jogar no seu modo atual"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              {invitedFriendId === friend.userId ? 'Enviado!' : 'Convidar'}
                            </span>
                          </button>
                        ) : (
                          <div className="text-[10px] text-slate-500 px-2 py-1 bg-slate-900 rounded-lg">
                            Offline
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: ADD FRIEND BY USERNAME */}
        {activeTab === 'add' && (
          <div className="p-4 overflow-y-auto space-y-4 flex-1">
            {/* Search Input Bar */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Digite o nome de usuário exato ou parcial..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-400"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching || !searchQuery.trim()}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition flex items-center gap-1.5"
              >
                {isSearching ? <span>Buscando...</span> : <span>Buscar</span>}
              </button>
            </form>

            {/* Search Results with Official Climbies Avatars */}
            {searchResults.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  Resultados da Busca ({searchResults.length})
                </div>
                <div className="space-y-1.5">
                  {searchResults.map((user) => {
                    const char = getOfficialCharacterForIdentifier(
                      user.userId || user.username,
                      user.avatarHat
                    );
                    return (
                      <div
                        key={user.userId}
                        className="p-3 bg-slate-800/80 border border-slate-700 rounded-xl flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-xl overflow-hidden border-2 shadow shrink-0"
                            style={{ borderColor: char.accentColor, backgroundColor: '#0f172a' }}
                          >
                            <img
                              src={char.avatarImage}
                              alt={user.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="font-bold text-xs text-white flex items-center gap-1.5">
                              <span>{user.username}</span>
                              <span
                                className="text-[9px] font-black px-1.5 py-0.2 rounded-full text-white"
                                style={{ backgroundColor: char.accentColor }}
                              >
                                {char.shortName}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-300">
                              {user.isOnline ? '🟢 Online agora' : '⚪ Visto recentemente'} • {char.outfitSummary}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleSendFriendRequest(user)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow transition cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Community Suggestions */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Jogadores Ativos na Comunidade BLOCKBUILDERS</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { userId: 'bot_noob_lord', username: 'Kael_BuilderBR', char: OFFICIAL_CHARACTERS[0] },
                  { userId: 'bot_valkyrie_queen', username: 'Luna_NekoGamer', char: OFFICIAL_CHARACTERS[1] },
                  { userId: 'bot_builder_pro', username: 'Theo_SkyRunner', char: OFFICIAL_CHARACTERS[2] },
                  { userId: 'bot_maya_pink', username: 'Maya_PinkStar', char: OFFICIAL_CHARACTERS[3] },
                ].map((sug) => {
                  const alreadyFriend = friends.some(
                    (f) => f.username === sug.username || f.userId === sug.userId
                  );
                  return (
                    <div
                      key={sug.userId}
                      className="p-2.5 bg-slate-800/50 border border-slate-700/60 rounded-xl flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-10 h-10 rounded-lg overflow-hidden border-2 shrink-0"
                          style={{ borderColor: sug.char.accentColor, backgroundColor: '#0f172a' }}
                        >
                          <img
                            src={sug.char.avatarImage}
                            alt={sug.username}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-xs text-slate-200">{sug.username}</div>
                          <div className="text-[10px] text-slate-400">{sug.char.outfitSummary}</div>
                        </div>
                      </div>

                      {alreadyFriend ? (
                        <span className="text-[10px] font-semibold text-slate-400 px-2 py-1 bg-slate-900 rounded-md">
                          Já é amigo
                        </span>
                      ) : (
                        <button
                          onClick={() =>
                            handleSendFriendRequest({
                              userId: sug.userId,
                              username: sug.username,
                              avatarColor: sug.char.accentColor,
                            })
                          }
                          className="px-2.5 py-1 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                        >
                          Adicionar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: PENDING REQUESTS (Recebidos & Enviados) */}
        {activeTab === 'requests' && (
          <div className="p-4 overflow-y-auto space-y-3 flex-1">
            {/* Sub-tabs: Recebidos vs Enviados */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              <button
                onClick={() => setRequestSubTab('received')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  requestSubTab === 'received'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Pedidos Recebidos ({pendingRequests.length})
              </button>
              <button
                onClick={() => setRequestSubTab('sent')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  requestSubTab === 'sent'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Pedidos Enviados ({sentRequests.length})
              </button>
            </div>

            {/* Content: Recebidos */}
            {requestSubTab === 'received' && (
              <>
                {pendingRequests.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 space-y-2">
                    <div className="text-4xl">✉️</div>
                    <div className="font-bold text-slate-300 text-sm">
                      Nenhum pedido recebido pendente
                    </div>
                    <p className="text-xs">
                      Quando outros jogadores te adicionarem pelo seu nome ({myUsername}), você poderá aceitar aqui!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pendingRequests.map((req) => {
                      const char = getOfficialCharacterForIdentifier(
                        req.fromUserId || req.fromUsername,
                        req.fromAvatarHat
                      );
                      return (
                        <div
                          key={req.id}
                          className="p-3 bg-slate-800/90 border border-indigo-500/40 rounded-xl flex items-center justify-between gap-3 shadow-md"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-xl overflow-hidden border-2 shadow shrink-0"
                              style={{ borderColor: char.accentColor, backgroundColor: '#0f172a' }}
                            >
                              <img
                                src={char.avatarImage}
                                alt={req.fromUsername}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <div className="font-bold text-xs text-white flex items-center gap-1.5">
                                <span>{req.fromUsername}</span>
                                <span
                                  className="text-[9px] font-black px-1.5 py-0.2 rounded-full text-white"
                                  style={{ backgroundColor: char.accentColor }}
                                >
                                  {char.shortName}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-300">
                                Enviou um pedido de amizade
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleRespondRequest(req.id, true)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow transition cursor-pointer"
                            >
                              Aceitar
                            </button>
                            <button
                              onClick={() => handleRespondRequest(req.id, false)}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg border border-slate-700 transition cursor-pointer"
                            >
                              Recusar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* Content: Enviados */}
            {requestSubTab === 'sent' && (
              <>
                {sentRequests.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 space-y-2">
                    <div className="text-4xl">📤</div>
                    <div className="font-bold text-slate-300 text-sm">
                      Nenhum pedido enviado pendente
                    </div>
                    <p className="text-xs">
                      Você pode buscar e convidar outros jogadores na aba "Adicionar por Nome"!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sentRequests.map((req) => {
                      const char = getOfficialCharacterForIdentifier(
                        req.toUserId || req.toUsername
                      );
                      return (
                        <div
                          key={req.id}
                          className="p-3 bg-slate-800/90 border border-slate-700 rounded-xl flex items-center justify-between gap-3 shadow-md"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-xl overflow-hidden border-2 shadow shrink-0"
                              style={{ borderColor: char.accentColor, backgroundColor: '#0f172a' }}
                            >
                              <img
                                src={char.avatarImage}
                                alt={req.toUsername}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <div className="font-bold text-xs text-white flex items-center gap-1.5">
                                <span>{req.toUsername}</span>
                                <span
                                  className="text-[9px] font-black px-1.5 py-0.2 rounded-full text-white"
                                  style={{ backgroundColor: char.accentColor }}
                                >
                                  {char.shortName}
                                </span>
                              </div>
                              <div className="text-[10px] text-amber-400 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                Aguardando resposta...
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => handleCancelRequest(req.id)}
                            className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900 text-red-300 text-xs font-bold rounded-lg border border-red-700/50 shadow transition cursor-pointer"
                          >
                            Cancelar Pedido
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Footer with Player's Active Official Climbie Avatar */}
        <div className="p-3 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <img
              src={myOfficialChar.avatarImage}
              alt={myUsername}
              className="w-7 h-7 rounded-full object-cover border-2"
              style={{ borderColor: myOfficialChar.accentColor }}
            />
            <span>Seu avatar: </span>
            <span className="font-mono font-bold text-indigo-300">{myUsername}</span>
            <span
              className="text-[10px] font-black px-2 py-0.5 rounded-full text-white"
              style={{ backgroundColor: myOfficialChar.accentColor }}
            >
              {myOfficialChar.shortName}
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold transition cursor-pointer"
          >
            Fechar (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};
