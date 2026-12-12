/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Heart,
  ThumbsUp,
  ThumbsDown,
  Info,
  Star,
  Maximize2,
  X,
} from 'lucide-react';
import {
  CatalogGame,
  RealGameProgress,
  isGameFavorite,
  toggleFavoriteGame,
  getGameRatingState,
  setGameRating,
  subscribeCatalogPreferences,
} from '../../firebase/gamesService';
import { GameModeAnimatedPreview } from './GameModeAnimatedPreview';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { isVerifiedOfficialCreator, OfficialCreatorSeal } from './OfficialBrandAssets';

interface NetflixGameCardProps {
  game: CatalogGame;
  onPlay: (game: CatalogGame) => void;
  onOpenDetails?: (game: CatalogGame) => void;
  onOpenCreatorProfile?: (creatorName: string, creatorVerified?: boolean) => void;
  isLarge?: boolean;
  rankNumber?: number;
  fillWidth?: boolean;
  progress?: RealGameProgress;
  showContinueIndicator?: boolean;
}

export const NetflixGameCard: React.FC<NetflixGameCardProps> = ({
  game,
  onPlay,
  onOpenDetails,
  onOpenCreatorProfile,
  isLarge = false,
  rankNumber,
  fillWidth = false,
  progress,
  showContinueIndicator = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTouchMode, setIsTouchMode] = useState(false);
  const [portalCoords, setPortalCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 300,
  });

  const [isFav, setIsFav] = useState(() => isGameFavorite(game.id));
  const [userRating, setUserRating] = useState<'like' | 'dislike' | null>(() =>
    getGameRatingState(game.id)
  );

  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const isOfficial = isVerifiedOfficialCreator(game.creatorName, game.creatorVerified);

  useEffect(() => {
    setIsFav(isGameFavorite(game.id));
    setUserRating(getGameRatingState(game.id));
    const unsub = subscribeCatalogPreferences(() => {
      setIsFav(isGameFavorite(game.id));
      setUserRating(getGameRatingState(game.id));
    });
    return unsub;
  }, [game.id]);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const computePortalPosition = useCallback(() => {
    if (!cardRef.current || typeof window === 'undefined') return;
    const rect = cardRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(316, vw - 24);
    const estimatedCardH = 310;

    let left = rect.left + rect.width / 2 - cardW / 2;
    left = Math.max(12, Math.min(left, vw - cardW - 12));

    let top = rect.top - 36;
    top = Math.max(12, Math.min(top, vh - estimatedCardH - 12));

    setPortalCoords({ top, left, width: cardW });
  }, []);

  // Close floating portal card on scroll or Escape to keep anchored geometry accurate
  useEffect(() => {
    if (!isExpanded) return;
    const handleDismiss = () => {
      setIsExpanded(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isExpanded]);

  const handleMouseEnter = () => {
    // Ignore synthetic hover on touch-primary devices
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    clearTimers();
    openTimerRef.current = setTimeout(() => {
      computePortalPosition();
      setIsTouchMode(false);
      setIsExpanded(true);
    }, 220);
  };

  const handleMouseLeave = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    clearTimers();
    closeTimerRef.current = setTimeout(() => {
      setIsExpanded(false);
    }, 150);
  };

  const handlePortalMouseEnter = () => {
    clearTimers();
  };

  const handlePortalMouseLeave = () => {
    clearTimers();
    closeTimerRef.current = setTimeout(() => {
      setIsExpanded(false);
    }, 120);
  };

  const handleOpenExpandedMobile = (e: React.MouseEvent) => {
    e.stopPropagation();
    computePortalPosition();
    setIsTouchMode(true);
    setIsExpanded(true);
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nowFav = toggleFavoriteGame(game.id);
    setIsFav(nowFav);
  };

  const handleRate = (rating: 'like' | 'dislike', e: React.MouseEvent) => {
    e.stopPropagation();
    setGameRating(game.id, rating);
    setUserRating(getGameRatingState(game.id));
  };

  const handleCardClick = () => {
    const isTouch =
      typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches;
    if (isTouch) {
      if (onOpenDetails) {
        onOpenDetails(game);
      } else {
        computePortalPosition();
        setIsTouchMode(true);
        setIsExpanded(true);
      }
    } else {
      onPlay(game);
    }
  };

  const expandedPortal =
    isExpanded && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[90] pointer-events-none"
          >
            {/* Mobile/touch dismiss backdrop */}
            {isTouchMode && (
              <div
                onClick={() => setIsExpanded(false)}
                className="fixed inset-0 bg-black/55 backdrop-blur-[2px] pointer-events-auto"
              />
            )}

            <div
              onMouseEnter={handlePortalMouseEnter}
              onMouseLeave={handlePortalMouseLeave}
              onClick={(e) => e.stopPropagation()}
              style={
                isTouchMode
                  ? {
                      position: 'fixed',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      width: Math.min(340, window.innerWidth - 28),
                    }
                  : {
                      position: 'fixed',
                      top: portalCoords.top,
                      left: portalCoords.left,
                      width: portalCoords.width,
                    }
              }
              className="pointer-events-auto rounded-2xl overflow-hidden bg-slate-900 border-2 border-sky-400/90 shadow-[0_24px_56px_rgba(0,0,0,0.85)] transition-all duration-150 select-none"
            >
              {/* Preview Header */}
              <div className="relative w-full h-40 bg-slate-950 overflow-hidden">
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
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <GameModeAnimatedPreview mode={game.mode} className="w-full h-full" />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-black/35 pointer-events-none" />

                {isTouchMode && (
                  <button
                    onClick={() => setIsExpanded(false)}
                    aria-label="Fechar prévia do jogo"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-950/80 text-white border border-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                <div className="absolute bottom-2.5 left-3 right-3">
                  <h4 className="text-base font-black text-white drop-shadow-md leading-tight truncate">
                    {game.title}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsExpanded(false);
                      onOpenCreatorProfile?.(game.creatorName, isOfficial);
                    }}
                    className="text-[11px] text-sky-200 font-medium flex items-center gap-1.5 mt-0.5 hover:text-amber-300 cursor-pointer transition"
                  >
                    <span>
                      por <strong className="text-white">{game.creatorName}</strong>
                    </span>
                    {isOfficial && (
                      <CommunityCreatorBadge
                        size="xs"
                        verified={true}
                        creatorName={game.creatorName}
                        interactive={false}
                      />
                    )}
                  </button>
                </div>
              </div>

              {/* Actions & Info */}
              <div className="p-3.5 flex flex-col gap-2.5 bg-slate-900 text-white">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setIsExpanded(false);
                        onPlay(game);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl cursor-pointer shadow-lg transition active:scale-95 text-xs uppercase tracking-wider"
                    >
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                      <span>Jogar</span>
                    </button>

                    <button
                      onClick={handleToggleFavorite}
                      title={isFav ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
                      aria-label="Favoritar"
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition active:scale-90 ${
                        isFav
                          ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                          : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                    </button>

                    <button
                      onClick={(e) => handleRate('like', e)}
                      title="Gostei"
                      aria-label="Gostei"
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition active:scale-90 ${
                        userRating === 'like'
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                          : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                    </button>

                    <button
                      onClick={(e) => handleRate('dislike', e)}
                      title="Não gostei"
                      aria-label="Não gostei"
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition active:scale-90 ${
                        userRating === 'dislike'
                          ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                          : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      }`}
                    >
                      <ThumbsDown className="w-4 h-4" />
                    </button>
                  </div>

                  {onOpenDetails && (
                    <button
                      onClick={() => {
                        setIsExpanded(false);
                        onOpenDetails(game);
                      }}
                      title="Mais Informações"
                      aria-label="Mais Informações"
                      className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer transition active:scale-90"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Unboxed clean metadata */}
                <div className="flex items-center gap-2 text-[11px] text-slate-300 tabular-nums">
                  <span className="font-bold text-amber-300 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {game.ratingAverage.toFixed(1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-white truncate">{game.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-300 font-bold shrink-0">
                    {game.activePlayers.toLocaleString('pt-BR')} ativos
                  </span>
                </div>

                <p className="text-xs text-slate-300 line-clamp-2 leading-snug">
                  {game.description}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleCardClick}
      className={`relative flex-shrink-0 cursor-pointer select-none transition-transform duration-200 group ${
        fillWidth
          ? 'w-full'
          : rankNumber
          ? 'w-[164px] sm:w-[214px] flex items-center gap-1'
          : isLarge
          ? 'w-[122px] sm:w-[168px] md:w-[188px]'
          : 'w-[106px] min-[390px]:w-[114px] sm:w-[152px] md:w-[172px]'
      }`}
    >
      {/* TOP 10 RANK NUMBER */}
      {rankNumber !== undefined && (
        <div className="relative flex items-center justify-center -mr-3 z-0 pointer-events-none select-none shrink-0">
          <span
            className="font-black text-5xl sm:text-7xl tracking-tighter leading-none text-slate-900/90 drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]"
            style={{
              WebkitTextStroke: '2px #7dd3fc',
              fontFamily: 'impact, sans-serif',
            }}
          >
            {rankNumber}
          </span>
        </div>
      )}

      {/* BASE CARD: Reference Proportions (~1.12:1) + Crisp White/Light-Blue Frame */}
      <div
        className={`relative z-10 w-full rounded-[15px] overflow-hidden bg-slate-900 border-[2px] border-white/95 shadow-[0_6px_16px_rgba(2,12,38,0.58),0_0_10px_rgba(125,211,252,0.22)] transition-all duration-200 group-hover:border-[#9be3ff] group-hover:shadow-[0_10px_22px_rgba(2,12,38,0.72),0_0_16px_rgba(125,211,252,0.42)] ${
          fillWidth ? 'aspect-[1.18/1]' : 'aspect-[1.12/1]'
        }`}
      >
        {game.coverImage ? (
          <img
            src={game.coverImage}
            alt={game.title}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-transform duration-300 ${
              game.coverImage.includes('/thumb_')
                ? 'scale-[1.08] group-hover:scale-[1.13]'
                : 'group-hover:scale-105'
            }`}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full relative">
            <GameModeAnimatedPreview mode={game.mode} className="w-full h-full" />
          </div>
        )}

        {/* Top-left Official Creator Seal (only if creatorVerified is true) */}
        {isOfficial && (
          <div
            className="absolute top-1.5 left-1.5 z-20 pointer-events-none"
            title={`Criador Oficial: ${game.creatorName}`}
          >
            <OfficialCreatorSeal verified={true} size="xs" />
          </div>
        )}

        {/* Mobile/Touch Quick Preview Trigger */}
        <button
          type="button"
          onClick={handleOpenExpandedMobile}
          aria-label={`Prévia rápida de ${game.title}`}
          className="sm:hidden absolute top-1.5 right-1.5 z-20 w-7 h-7 rounded-lg bg-slate-950/65 text-white border border-white/30 flex items-center justify-center cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" />
        </button>

        {/* Bottom Scrim + Game Name + Real Continue/Progress Indicator */}
        <div className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-transparent flex flex-col justify-end px-2 pb-1.5 sm:px-2.5 sm:pb-2 pointer-events-none gap-1">
          <h3 className="text-[11px] sm:text-xs font-extrabold text-white tracking-tight line-clamp-1 drop-shadow">
            {game.title}
          </h3>

          {showContinueIndicator ? (
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 border border-white/25 text-[10px] font-extrabold text-white tabular-nums shadow">
                <Play className="w-2.5 h-2.5 fill-white text-white shrink-0" />
                <span>
                  {progress?.progressPercent !== null && progress?.progressPercent !== undefined
                    ? `${progress.progressPercent}%`
                    : progress?.progressLabel || 'Continuar'}
                </span>
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-200 tabular-nums">
              <span className="truncate opacity-90">{game.genre}</span>
              <span className="text-amber-300 font-bold shrink-0 flex items-center gap-0.5">
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                {game.ratingAverage.toFixed(1)}
              </span>
            </div>
          )}
        </div>
      </div>

      {expandedPortal}
    </div>
  );
};
