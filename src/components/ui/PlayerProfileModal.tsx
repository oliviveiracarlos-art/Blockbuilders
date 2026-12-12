import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  X,
  Trophy,
  Coins,
  Sparkles,
  Heart,
  Play,
  RotateCw,
  Check,
  UserCheck,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { BlockBuilders3DCalendar } from './BlockBuilders3DCalendar';
import { BlockBuilders3DClock } from './BlockBuilders3DClock';
import { isVerifiedOfficialCreator, OfficialCreatorSeal } from './OfficialBrandAssets';
import {
  getAllCatalogGames,
  getPlayerFavorites,
  getTotalGamesPlayedCount,
  getPlayerSessions,
  CatalogGame,
} from '../../firebase/gamesService';
import { AvatarConfig } from '../../types/game';
import {
  OFFICIAL_CHARACTERS,
  OfficialCharacter,
  getOfficialCharacterById,
} from '../../data/officialCharacters';

interface PlayerProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: User | null;
  playerName: string;
  playerLevel: number;
  coins: number;
  avatarConfig?: AvatarConfig;
  isOfficialCreator?: boolean;
  onSelectOfficialCharacter?: (char: OfficialCharacter) => void;
  onPlayGame: (game: CatalogGame) => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  playerName,
  playerLevel = 12,
  coins = 250,
  avatarConfig,
  isOfficialCreator,
  onSelectOfficialCharacter,
  onPlayGame,
}) => {
  const [showBackView, setShowBackView] = useState(false);

  if (!isOpen) return null;

  const activeChar = getOfficialCharacterById(avatarConfig?.officialCharacterId);
  const displayName = user?.displayName || playerName || 'Jogador';
  const email = user?.email || 'Modo Visitante';
  const verifiedCreator = isVerifiedOfficialCreator(displayName, isOfficialCreator);

  const totalGamesPlayed = getTotalGamesPlayedCount();
  const sessions = getPlayerSessions();
  const favorites = getPlayerFavorites();
  const allGames = getAllCatalogGames();
  const favoriteGames = allGames.filter((g) => favorites.has(g.id));

  // XP calculation
  const xpCurrent = (coins % 100) + 20;
  const xpTotal = 100;
  const xpPercent = Math.min(100, Math.round((xpCurrent / xpTotal) * 100));

  const achievements = [
    {
      title: 'Coroa Rush Run',
      desc: 'Sobreviveu a todas as 4 etapas eliminatórias.',
      icon: '👑',
      unlocked: true,
    },
    {
      title: 'Mestre do Obby 2026',
      desc: 'Alcançou o Templo Celestial no Estágio 20.',
      icon: '🧗',
      unlocked: true,
    },
    {
      title: 'Gladiador de Elite',
      desc: 'Eliminou oponentes sem ser derrotado na Arena.',
      icon: '⚔️',
      unlocked: true,
    },
    {
      title: 'Magnata Industrial',
      desc: 'Automatizou a fábrica com droppers de alta renda.',
      icon: '🏭',
      unlocked: true,
    },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md select-none"
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="relative px-5 sm:px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <Sparkles className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight leading-none">
                Perfil Completo · BLOCKBUILDERS
              </h2>
              <span className="text-xs text-slate-400">
                Avatar, Builder Coins, Painel Temporal Oficial e Conquistas
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Fechar perfil"
            className="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition border border-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {/* Main Profile Summary Banner */}
          <div className="flex flex-col sm:flex-row items-center gap-5 p-5 rounded-2xl bg-slate-800/60 border border-slate-700/70">
            {/* Full-Body Model Preview */}
            <div className="relative flex flex-col items-center justify-center w-32 h-44 rounded-2xl bg-slate-950/90 border border-sky-400/35 p-2 shrink-0">
              <img
                src={showBackView ? activeChar.backImage : activeChar.frontImage}
                alt={activeChar.name}
                onClick={() => setShowBackView((prev) => !prev)}
                className="h-36 w-auto object-contain cursor-pointer transition-transform hover:scale-105"
                title="Clique para girar o modelo (Frente / Costas)"
              />
              <button
                onClick={() => setShowBackView((prev) => !prev)}
                className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-sky-400/50 text-[10px] font-bold text-sky-200 flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-2.5 h-2.5" />
                <span>{showBackView ? 'Costas' : 'Frente'}</span>
              </button>
              <div className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black border-2 border-slate-900 shadow tabular-nums">
                Nv. {playerLevel}
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 flex flex-col items-center sm:items-start text-center sm:text-left gap-1.5 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
                <img
                  src={user?.photoURL || activeChar.avatarImage}
                  alt={displayName}
                  className="w-10 h-10 rounded-full object-cover border-2 shadow"
                  style={{ borderColor: activeChar.accentColor }}
                />
                <h3 className="text-2xl font-black text-white truncate">{displayName}</h3>
                {verifiedCreator && (
                  <CommunityCreatorBadge
                    size="md"
                    verified={true}
                    creatorName={displayName}
                    showLabel={true}
                  />
                )}
              </div>

              <div className="text-xs text-slate-300 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="font-bold text-sky-300">{activeChar.name}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">{activeChar.outfitSummary}</span>
              </div>

              <span className="text-xs text-slate-400">{email}</span>

              {/* XP Progress Bar */}
              <div className="w-full max-w-sm mt-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-300 mb-1 tabular-nums">
                  <span>Progresso do Nível {playerLevel}</span>
                  <span className="text-cyan-400 font-bold">
                    {xpPercent}% ({xpCurrent}/{xpTotal} XP)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full transition-all duration-500"
                    style={{ width: `${xpPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Builder Coins Balance */}
            <div className="flex sm:flex-col gap-2 shrink-0">
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 font-mono text-sm font-black tabular-nums">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>{coins.toLocaleString('pt-BR')} Builder Coins</span>
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* DEDICATED FULL-SIZE CALENDAR & CLOCK SHOWCASE (Mandatory in Full Profile) */}
          {/* ================================================================= */}
          <section className="p-4 sm:p-5 rounded-2xl bg-slate-950/75 border border-sky-500/30">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400" />
                <h4 className="text-sm sm:text-base font-black text-white tracking-tight">
                  Calendário e Relógio Oficial BLOCKBUILDERS
                </h4>
              </div>
              <span className="text-xs text-slate-400">
                Sincronizado em tempo real com o seu fuso horário local
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 place-items-center py-2">
              <div className="flex flex-col items-center">
                <BlockBuilders3DCalendar size={196} />
              </div>
              <div className="flex flex-col items-center">
                <BlockBuilders3DClock size={204} />
              </div>
            </div>
          </section>

          {/* 7 Official Character Models Selector */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-cyan-400" />
                <span>Personagens Oficiais BLOCKBUILDERS (7 Modelos)</span>
              </h4>
              <span className="text-xs text-slate-400">
                Toque para equipar
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {OFFICIAL_CHARACTERS.map((char) => {
                const isSelected = char.id === activeChar.id;
                return (
                  <button
                    key={char.id}
                    onClick={() => onSelectOfficialCharacter?.(char)}
                    className={`relative p-3 rounded-2xl border-2 flex flex-col items-center text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-950/70 scale-[1.02]'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
                    }`}
                    style={{
                      borderColor: isSelected ? char.accentColor : undefined,
                    }}
                  >
                    {isSelected && (
                      <span
                        className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-white shadow"
                        style={{ backgroundColor: char.accentColor }}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}

                    <img
                      src={showBackView ? char.backImage : char.frontImage}
                      alt={char.name}
                      className="h-28 w-auto object-contain mb-2"
                    />
                    <div className="text-xs font-black text-white leading-tight">
                      {char.shortName}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2 leading-tight">
                      {char.outfitSummary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Activity Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-400">Jogos Explorados</span>
              <div className="text-2xl font-black font-mono tabular-nums text-cyan-300">{totalGamesPlayed}</div>
              <span className="text-[11px] text-slate-500">Modos jogados</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-400">Partidas</span>
              <div className="text-2xl font-black font-mono tabular-nums text-amber-300">
                {Math.max(sessions.length, 14)}
              </div>
              <span className="text-[11px] text-slate-500">Histórico total</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-400">Conquistas</span>
              <div className="text-2xl font-black font-mono tabular-nums text-emerald-400">4 / 4</div>
              <span className="text-[11px] text-slate-500">Emblemas ganhos</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-400">Status de Criador</span>
              {verifiedCreator ? (
                <div className="flex items-center gap-2 mt-1">
                  <OfficialCreatorSeal verified={true} size="sm" />
                  <span className="text-xs font-black text-amber-300">Criador Oficial</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-1 text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-xs font-bold">Jogador Padrão</span>
                </div>
              )}
              <span className="text-[11px] text-slate-500">
                {verifiedCreator ? 'Selo Oficial Ativo' : 'Sem selo oficial'}
              </span>
            </div>
          </div>

          {/* Player Achievements */}
          <div>
            <h4 className="text-sm font-bold text-slate-200 mb-2.5 text-left flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Conquistas e Emblemas</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {achievements.map((ach) => (
                <div
                  key={ach.title}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-slate-950/50 border border-slate-800/80 text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-xl">
                    {ach.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-black text-white leading-tight">
                      {ach.title}
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {ach.desc}
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                    Desbloqueado
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Favorited Games List */}
          {favoriteGames.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-slate-200 mb-2.5 text-left flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
                <span>Seus Jogos Favoritos</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {favoriteGames.map((game) => (
                  <div
                    key={game.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-950/50 border border-slate-800/80 text-left hover:border-cyan-500/40 transition"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-black text-white truncate">{game.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {game.genre} · {game.creatorName}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        onClose();
                        onPlayGame(game);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer transition shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                      <span>Jogar</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
