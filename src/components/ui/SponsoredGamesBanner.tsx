/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Megaphone,
  Play,
  Star,
  Users,
} from 'lucide-react';
import { CatalogGame } from '../../firebase/gamesService';
import { GameModeAnimatedPreview } from './GameModeAnimatedPreview';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { isVerifiedOfficialCreator } from './OfficialBrandAssets';

interface SponsoredGamesBannerProps {
  games: CatalogGame[];
  onPlay: (game: CatalogGame) => void;
  onOpenDetails: (game: CatalogGame) => void;
  onOpenCreatorProfile?: (creatorName: string, creatorVerified?: boolean) => void;
  onOpenPromoteModal?: () => void;
}

function formatCompactCount(value: number): string {
  if (!value || value <= 0) return '0';
  if (value >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(value);
}

export const SponsoredGamesBanner: React.FC<SponsoredGamesBannerProps> = ({
  games,
  onPlay,
  onOpenDetails,
  onOpenCreatorProfile,
  onOpenPromoteModal,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const safeGames = games.length > 0 ? games : [];

  useEffect(() => {
    if (safeGames.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeGames.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [safeGames.length, isPaused]);

  if (safeGames.length === 0) return null;

  const game = safeGames[activeIndex % safeGames.length];
  const isOfficial = isVerifiedOfficialCreator(game.creatorName, game.creatorVerified);

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev - 1 + safeGames.length) % safeGames.length);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % safeGames.length);
  };

  return (
    <section
      aria-label="Jogos Patrocinados"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full rounded-3xl overflow-hidden border border-sky-300/40 bg-slate-950 shadow-2xl min-h-[250px] sm:min-h-[300px] lg:min-h-[320px] flex flex-col justify-between group select-none"
    >
      {/* Background Promotional Art / Preview */}
      <div className="absolute inset-0 z-0">
        {game.videoPreview && game.videoPreview.startsWith('data:video') ? (
          <video
            src={game.videoPreview}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
          />
        ) : game.coverImage ? (
          <img
            src={game.coverImage}
            alt={game.title}
            className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
          />
        ) : (
          <GameModeAnimatedPreview mode={game.mode} className="w-full h-full" />
        )}

        {/* Measured Contrast Scrim for 4.5:1+ legibility */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(4,16,46,0.94) 0%, rgba(4,16,46,0.8) 42%, rgba(4,16,46,0.32) 72%, rgba(4,16,46,0.12) 100%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent pointer-events-none" />
      </div>

      {/* Top Row: Clear Patrocinado Label + Promote Shortcut & Rotation Controls */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3.5 sm:pt-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black uppercase tracking-wider shadow">
            Patrocinado
          </span>
          <span className="hidden sm:inline text-xs font-semibold text-sky-100/90 drop-shadow">
            Campanha em Destaque
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onOpenPromoteModal && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenPromoteModal();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-white/20 text-xs font-bold text-slate-100 cursor-pointer transition whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5 text-amber-300" />
              <span>Divulgar Jogo</span>
            </button>
          )}

          {safeGames.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={goPrev}
                aria-label="Jogo patrocinado anterior"
                className="w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-white/25 text-white flex items-center justify-center cursor-pointer transition active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={goNext}
                aria-label="Próximo jogo patrocinado"
                className="w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-white/25 text-white flex items-center justify-center cursor-pointer transition active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Content & CTA */}
      <div className="relative z-10 px-4 sm:px-6 pb-4 sm:pb-5 pt-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-xl space-y-2">
          <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight drop-shadow-md">
            {game.title}
          </h2>

          {/* Creator Attribution + Official Seal if verified */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
            <span>Criado por</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCreatorProfile?.(game.creatorName, isOfficial);
              }}
              className="inline-flex items-center gap-1.5 font-extrabold text-white hover:text-amber-300 cursor-pointer transition"
            >
              <span>{game.creatorName}</span>
              {isOfficial && (
                <CommunityCreatorBadge
                  size="sm"
                  verified={true}
                  creatorName={game.creatorName}
                  interactive={false}
                />
              )}
            </button>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-sky-200 font-semibold">{game.genre}</span>
          </div>

          <p className="text-xs sm:text-sm text-slate-100/95 line-clamp-2 leading-relaxed max-w-lg drop-shadow">
            {game.sponsorTagline || game.description}
          </p>

          {/* Metrics inline */}
          <div className="flex items-center gap-4 text-xs font-bold text-slate-100 tabular-nums pt-0.5">
            <span className="inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{game.ratingAverage.toFixed(1)}</span>
              <span className="text-slate-300 font-normal">({formatCompactCount(game.ratingCount)})</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-cyan-300" />
              <span>{formatCompactCount(game.activePlayers)} jogando agora</span>
            </span>
          </div>
        </div>

        {/* Actions + Slide Dots */}
        <div className="flex flex-col items-start md:items-end gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onPlay(game)}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Jogar</span>
            </button>

            <button
              onClick={() => onOpenDetails(game)}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Info className="w-4 h-4" />
              <span>Informações</span>
            </button>
          </div>

          {safeGames.length > 1 && (
            <div className="flex items-center gap-1.5">
              {safeGames.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex(idx);
                  }}
                  aria-label={`Ir para patrocinado ${idx + 1}: ${item.title}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex % safeGames.length
                      ? 'w-6 bg-amber-400'
                      : 'w-2 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
