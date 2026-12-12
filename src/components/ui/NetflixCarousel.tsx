/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CatalogGame, RealGameProgress } from '../../firebase/gamesService';
import { NetflixGameCard } from './NetflixGameCard';

interface NetflixCarouselProps {
  title: string;
  subtitle?: string;
  games: CatalogGame[];
  onPlayGame: (game: CatalogGame) => void;
  onOpenDetails?: (game: CatalogGame) => void;
  onOpenCreatorProfile?: (creatorName: string, creatorVerified?: boolean) => void;
  onSeeMore?: () => void;
  isTop10?: boolean;
  isLarge?: boolean;
  showContinueIndicator?: boolean;
  getGameProgress?: (game: CatalogGame) => RealGameProgress | undefined;
}

export const NetflixCarousel: React.FC<NetflixCarouselProps> = ({
  title,
  subtitle,
  games,
  onPlayGame,
  onOpenDetails,
  onOpenCreatorProfile,
  onSeeMore,
  isTop10 = false,
  isLarge = false,
  showContinueIndicator = false,
  getGameProgress,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const scrollAmount = direction === 'left' ? -340 : 340;
    scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  if (!games || games.length === 0) return null;

  return (
    <section className="relative w-full flex flex-col gap-1.5 select-none group/carousel">
      {/* Section Header matching Reference Image: Glowing Vertical Cyan Accent + Title + "Ver mais >" */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="w-1.5 h-[18px] rounded-full bg-gradient-to-b from-[#7ef2ff] to-[#0ea5e9] shadow-[0_0_10px_rgba(56,189,248,0.85)] shrink-0"
          />
          <h2 className="text-[16px] sm:text-[19px] font-black text-white tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <span className="hidden lg:inline-block text-xs text-sky-200/80 font-medium truncate">
              · {subtitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onSeeMore && (
            <button
              type="button"
              onClick={onSeeMore}
              className="min-h-[32px] px-1 inline-flex items-center gap-0.5 text-xs sm:text-sm font-extrabold text-[#7ad7ff] hover:text-white cursor-pointer transition whitespace-nowrap"
            >
              <span>Ver mais</span>
              <ChevronRight className="w-4 h-4 stroke-[2.6]" />
            </button>
          )}

          {/* Desktop Quick Arrows */}
          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              className="w-7 h-7 rounded-full bg-[#09358c]/80 hover:bg-[#0d46b5] border border-sky-300/40 text-white flex items-center justify-center cursor-pointer transition active:scale-90"
              aria-label={`Anterior em ${title}`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              className="w-7 h-7 rounded-full bg-[#09358c]/80 hover:bg-[#0d46b5] border border-sky-300/40 text-white flex items-center justify-center cursor-pointer transition active:scale-90"
              aria-label={`Próximo em ${title}`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Carousel Track (independent horizontal scroll, peeking next card on edge) */}
      <div
        ref={scrollRef}
        className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto scrollbar-none py-0.5 pr-3 scroll-smooth"
      >
        {games.map((game, index) => (
          <NetflixGameCard
            key={game.id}
            game={game}
            onPlay={onPlayGame}
            onOpenDetails={onOpenDetails}
            onOpenCreatorProfile={onOpenCreatorProfile}
            isLarge={isLarge}
            rankNumber={isTop10 ? index + 1 : undefined}
            showContinueIndicator={showContinueIndicator}
            progress={getGameProgress ? getGameProgress(game) : undefined}
          />
        ))}
      </div>
    </section>
  );
};
