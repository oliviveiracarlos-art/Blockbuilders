/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, Play, Users, Star, Gamepad2 } from 'lucide-react';
import {
  CatalogGame,
  getGamesByCreator,
} from '../../firebase/gamesService';
import { GameModeAnimatedPreview } from './GameModeAnimatedPreview';
import {
  OfficialCreatorSeal,
  isVerifiedOfficialCreator,
} from './OfficialBrandAssets';
import { getOfficialCharacterForIdentifier } from '../../data/officialCharacters';

interface CreatorProfileModalProps {
  isOpen: boolean;
  creatorName: string | null;
  creatorVerified?: boolean;
  onClose: () => void;
  onPlayGame: (game: CatalogGame) => void;
  onOpenGameDetails?: (game: CatalogGame) => void;
}

export const CreatorProfileModal: React.FC<CreatorProfileModalProps> = ({
  isOpen,
  creatorName,
  creatorVerified,
  onClose,
  onPlayGame,
  onOpenGameDetails,
}) => {
  if (!isOpen || !creatorName) return null;

  const creatorGames = getGamesByCreator(creatorName);
  const isOfficial = isVerifiedOfficialCreator(
    creatorName,
    creatorVerified ?? creatorGames.some((g) => g.creatorVerified)
  );
  const totalPlays = creatorGames.reduce((acc, g) => acc + g.totalPlays, 0);
  const activeNow = creatorGames.reduce((acc, g) => acc + g.activePlayers, 0);
  const avgRating =
    creatorGames.length > 0
      ? creatorGames.reduce((acc, g) => acc + g.ratingAverage, 0) / creatorGames.length
      : 4.8;
  const avatarChar = getOfficialCharacterForIdentifier(creatorName);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-white"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={avatarChar.avatarImage}
              alt={creatorName}
              className="w-12 h-12 rounded-2xl object-cover border-2 shrink-0"
              style={{ borderColor: avatarChar.accentColor }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-white truncate">
                  {creatorName}
                </h2>
                {isOfficial && (
                  <OfficialCreatorSeal verified={true} size="md" />
                )}
              </div>
              <p className="text-xs text-slate-400">
                {isOfficial
                  ? 'Criador Oficial Verificado · BLOCKBUILDERS'
                  : 'Criador da Comunidade BLOCKBUILDERS'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Fechar perfil do criador"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Official Creator Seal Highlight Banner (ONLY for verified official creators) */}
          {isOfficial && (
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-amber-950/35 border border-amber-500/40">
              <OfficialCreatorSeal verified={true} size="lg" />
              <div className="min-w-0">
                <div className="text-sm font-black text-amber-300">
                  Criador Oficial BLOCKBUILDERS
                </div>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Perfil reconhecido oficialmente pela plataforma BLOCKBUILDERS por suas experiências publicadas e qualidade de construção.
                </p>
              </div>
            </div>
          )}

          {/* Metrics Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">Jogos publicados</div>
              <div className="text-xl font-black text-white tabular-nums mt-0.5 flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4 text-sky-400" />
                <span>{creatorGames.length}</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">Jogadores ativos</div>
              <div className="text-xl font-black text-cyan-300 tabular-nums mt-0.5 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>{activeNow.toLocaleString('pt-BR')}</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">Avaliação média</div>
              <div className="text-xl font-black text-amber-400 tabular-nums mt-0.5 flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-400" />
                <span>{avgRating.toFixed(1)}</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400">
            Total acumulado de partidas: <strong className="text-white tabular-nums">{totalPlays.toLocaleString('pt-BR')}</strong>
          </div>

          {/* Creator Published Games */}
          <div>
            <h3 className="text-sm font-bold text-slate-200 mb-3">
              Experiências de {creatorName}
            </h3>
            {creatorGames.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center bg-slate-950/50 rounded-2xl border border-slate-800">
                Nenhum jogo publicado encontrado para este criador.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {creatorGames.map((game) => (
                  <div
                    key={game.id}
                    onClick={() => {
                      if (onOpenGameDetails) {
                        onClose();
                        onOpenGameDetails(game);
                      }
                    }}
                    className="rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-sky-400/50 overflow-hidden flex flex-col cursor-pointer transition"
                  >
                    <div className="relative h-28 bg-slate-900">
                      {game.coverImage ? (
                        <img
                          src={game.coverImage}
                          alt={game.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <GameModeAnimatedPreview mode={game.mode} className="w-full h-full" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white truncate">
                          {game.title}
                        </span>
                        <span className="text-[11px] font-bold text-amber-300 flex items-center gap-0.5 shrink-0">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {game.ratingAverage.toFixed(1)}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400 truncate">
                        {game.genre} · {game.activePlayers.toLocaleString('pt-BR')} jogando
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onClose();
                          onPlayGame(game);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shrink-0 transition"
                      >
                        <Play className="w-3 h-3 fill-slate-950" />
                        <span>Jogar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
