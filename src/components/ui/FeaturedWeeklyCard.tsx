/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Play,
  Info,
  Crown,
  Star,
  Users,
  ChevronRight,
} from 'lucide-react';
import { CatalogGame } from '../../firebase/gamesService';

interface FeaturedWeeklyCardProps {
  game: CatalogGame;
  onPlay: (game: CatalogGame) => void;
  onOpenDetails: (game: CatalogGame) => void;
  onOpenPromoteModal?: () => void;
  onNextFeatured?: () => void;
}

function formatCompactCount(value: number, fallback: string): string {
  if (!value || value <= 0) return fallback;
  if (value >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(value);
}

export const FeaturedWeeklyCard: React.FC<FeaturedWeeklyCardProps> = ({
  game,
  onPlay,
  onOpenDetails,
  onNextFeatured,
}) => {
  const isObbyExtremo = game.id === 'obby_extremo' || game.title.toUpperCase().includes('OBBY EXTREMO');
  const titleWords = game.title.trim().split(' ');
  const firstLine = titleWords.length > 1 ? titleWords[0].toUpperCase() : game.title.toUpperCase();
  const secondLine = titleWords.length > 1 ? titleWords.slice(1).join(' ').toUpperCase() : '';

  return (
    <div
      className="relative w-full h-full rounded-[22px] overflow-hidden border-[2.5px] border-[#92e0ff] bg-[#06388f] shadow-[0_12px_34px_rgba(3,20,70,0.6),0_0_24px_rgba(56,189,248,0.35)] min-h-[250px] sm:min-h-[330px] flex flex-col justify-between group select-none"
    >
      {/* Background Visual: Full-bleed Obby scene with royal blue scrim */}
      <div className="absolute inset-0 z-0">
        <img
          src={game.coverImage || '/assets/climbies/featured_obby_bg.png'}
          alt={game.title}
          className="w-full h-full object-cover object-right opacity-65 sm:opacity-100 transition-transform duration-700 group-hover:scale-[1.02]"
        />
        {/* Left side readable royal blue atmospheric veil without covering center character art */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isObbyExtremo
              ? 'linear-gradient(90deg, rgba(6,62,158,0.94) 0%, rgba(6,62,158,0.78) 34%, rgba(6,62,158,0.18) 60%, rgba(6,62,158,0) 78%)'
              : 'linear-gradient(90deg, rgba(5,48,132,0.96) 0%, rgba(5,48,132,0.82) 44%, rgba(5,48,132,0.25) 75%, rgba(5,48,132,0) 100%)',
          }}
        />
        {/* Extra mobile bottom-up scrim so text/buttons never clash with background art */}
        <div className="absolute inset-x-0 bottom-0 h-32 sm:h-20 bg-gradient-to-t from-[#042362]/90 via-[#042362]/55 to-transparent pointer-events-none" />
      </div>

      {/* Top Ribbon: DESTAQUE DA SEMANA */}
      <div className="relative z-10 pt-3 pl-3 sm:pt-3.5 sm:pl-4 flex items-center justify-between pr-3">
        <div className="relative flex items-center">
          {/* Circular Crown Emblem Overlapping Ribbon Left */}
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-b from-[#ffe259] via-[#fbbf24] to-[#d97706] border-[2.5px] border-[#fff4b8] shadow-[0_3px_12px_rgba(245,158,11,0.7)] flex items-center justify-center z-20 -mr-3">
            <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-[#853f00] fill-[#853f00]" />
          </div>
          {/* Golden Ribbon Banner */}
          <div
            className="pl-5 pr-5 py-1.5 bg-gradient-to-r from-[#fbbf24] via-[#f59e0b] to-[#ea9709] border-y border-r border-[#ffe799] shadow-[0_4px_12px_rgba(0,0,0,0.4)] rounded-r-full"
            style={{
              clipPath: 'polygon(0 0, 100% 0, 95% 50%, 100% 100%, 0 100%)',
            }}
          >
            <span className="text-[11px] sm:text-xs font-black text-white tracking-wider uppercase drop-shadow-[0_1px_2px_rgba(120,53,15,0.95)]">
              DESTAQUE DA SEMANA
            </span>
          </div>
        </div>
      </div>

      {/* Right Edge Carousel Next Arrow Button matching Reference Image 1 */}
      {onNextFeatured && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onNextFeatured();
          }}
          title="Ver próximo destaque"
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-gradient-to-b from-[#258df8] to-[#0846a8] hover:from-[#40a3ff] hover:to-[#0f58c9] border-2 border-[#94e1ff] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.5)] cursor-pointer transition-transform hover:scale-105 active:scale-95"
        >
          <ChevronRight className="w-5 h-5 stroke-[3]" />
        </button>
      )}

      {/* Left Foreground Typography & CTA Stack */}
      <div className="relative z-10 px-3.5 sm:px-6 pb-3.5 sm:pb-5 pt-1 flex flex-col justify-end max-w-[430px] gap-1.5">
        {/* Big 3D Extruded Stacked Title */}
        <div className="flex flex-col leading-[0.88] select-none my-0.5">
          <span
            className="text-[32px] sm:text-[54px] font-black tracking-tight text-white uppercase break-words"
            style={{
              fontFamily: '"Arial Black", "Montserrat", system-ui, sans-serif',
              WebkitTextStroke: '1.5px #072f75',
              textShadow:
                '0 3px 0 #0a3c94, 0 6px 0 #052259, 0 10px 20px rgba(0,0,0,0.65)',
            }}
          >
            {firstLine}
          </span>
          {secondLine && (
            <span
              className="text-[28px] sm:text-[50px] font-black tracking-tight uppercase -mt-0.5 bg-gradient-to-b from-[#fff59d] via-[#ffd000] to-[#f59e0b] bg-clip-text text-transparent break-words"
              style={{
                fontFamily: '"Arial Black", "Montserrat", system-ui, sans-serif',
                WebkitTextStroke: '1.5px #7a3b00',
                filter: 'drop-shadow(0 4px 0 #572600) drop-shadow(0 8px 14px rgba(0,0,0,0.6))',
              }}
            >
              {secondLine}
            </span>
          )}
        </div>

        {/* Game Description */}
        <p className="text-[11px] sm:text-[13px] font-bold text-white/95 leading-snug line-clamp-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] max-w-[360px]">
          {game.description}
        </p>

        {/* Rating & Active Players Row */}
        <div className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-[13px] font-extrabold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] pt-0.5">
          <span className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#ffd426] text-[#ffd426]" />
            <span>
              {game.ratingAverage.toFixed(1)} ({formatCompactCount(game.ratingCount, '24K')})
            </span>
          </span>

          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#b3e5ff] fill-[#b3e5ff]" />
            <span>{formatCompactCount(game.activePlayers, '32.7K')} jogando</span>
          </span>
        </div>

        {/* CTA Buttons Row */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1">
          {/* Green Glossy JOGAR Button */}
          <button
            onClick={() => onPlay(game)}
            className="flex items-center justify-center gap-1.5 px-4 sm:px-6 py-2 sm:py-2.5 bg-gradient-to-b from-[#3ee552] via-[#1dc732] to-[#0d9420] hover:from-[#57f069] hover:to-[#13b029] text-white font-black rounded-full border-2 border-[#a8ffb4] shadow-[0_6px_18px_rgba(22,163,74,0.65),inset_0_2px_2px_rgba(255,255,255,0.6)] cursor-pointer transition-all hover:scale-[1.03] active:scale-95 text-xs sm:text-sm uppercase tracking-wide whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>JOGAR</span>
          </button>

          {/* Frosted Dark Blue MAIS INFORMAÇÕES Button */}
          <button
            onClick={() => onOpenDetails(game)}
            className="flex items-center justify-center gap-1.5 px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#083078]/85 hover:bg-[#0d42a1] text-white font-extrabold rounded-full border-[2px] border-[#78cfff]/85 backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.45)] cursor-pointer transition-all hover:scale-[1.02] active:scale-95 text-[10px] sm:text-xs uppercase tracking-wide whitespace-nowrap"
          >
            <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            <span>MAIS INFORMAÇÕES</span>
          </button>
        </div>
      </div>
    </div>
  );
};
