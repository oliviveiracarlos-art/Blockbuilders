/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronRight, Info, Pencil, Play, Star } from 'lucide-react';
import { CatalogGame } from '../../firebase/gamesService';
import { DEFAULT_FEATURED_COPY, FeaturedPromotion } from '../../firebase/promotionsService';

interface MobileFeaturedWeeklyBannerProps {
  game: CatalogGame;
  promotion?: FeaturedPromotion | null;
  onPlay: (game: CatalogGame) => void;
  onOpenDetails: (game: CatalogGame) => void;
  onEditFeatured?: () => void;
  onNextFeatured?: () => void;
  hasMultiple?: boolean;
}

export const MobileFeaturedWeeklyBanner: React.FC<MobileFeaturedWeeklyBannerProps> = ({
  game,
  promotion = null,
  onPlay,
  onOpenDetails,
  onEditFeatured,
  onNextFeatured,
  hasMultiple = false,
}) => {
  const badgeText = promotion?.badgeLabel || DEFAULT_FEATURED_COPY.badgeLabel;
  const headlineTop = promotion?.headlineTop || DEFAULT_FEATURED_COPY.headlineTop;
  const headlineAccent =
    promotion !== null && promotion !== undefined
      ? promotion.headlineAccent
      : DEFAULT_FEATURED_COPY.headlineAccent;
  const subtitleText =
    promotion?.subtitle ||
    (game.id === 'obby_extremo'
      ? DEFAULT_FEATURED_COPY.subtitle
      : game.tagline || DEFAULT_FEATURED_COPY.subtitle);

  const bgArt =
    promotion?.coverImage ||
    (game.id === 'obby_extremo' || !game.coverImage
      ? '/assets/home/banner_featured_chars.png'
      : game.coverImage);

  return (
    <section
      aria-label="Destaque da Semana"
      onClick={() => onOpenDetails(game)}
      className="relative w-full h-[164px] min-[390px]:h-[176px] sm:h-[218px] md:h-[240px] rounded-[20px] overflow-hidden border-[2px] border-[#96e2ff] bg-[#0844a8] shadow-[0_10px_26px_rgba(3,18,62,0.55),0_0_16px_rgba(102,204,255,0.28)] flex flex-col justify-between cursor-pointer select-none group"
    >
      {/* Unified Blocky 3D Voxel Hero Scene */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <img
          src={bgArt}
          alt={game.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[78%_center] transition-transform duration-500 group-hover:scale-[1.02]"
        />

        {/* Soft left readability scrim preserving the sunny sky and right-side blocky hero */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,58,154,0.90) 0%, rgba(7,68,176,0.72) 38%, rgba(8,82,204,0.16) 60%, rgba(8,82,204,0) 80%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#042362]/50 via-[#042362]/10 to-transparent pointer-events-none" />
      </div>

      {/* Top Row: "Destaque da Semana" Badge + Quick Edit / Details / Next Controls */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3 pt-2.5 sm:px-4 sm:pt-3">
        <div className="inline-flex items-center gap-1.5 pl-0.5 pr-2.5 py-0.5 rounded-full bg-[#062d7a]/90 border border-[#6ccbff]/85 shadow-sm backdrop-blur-sm max-w-[70%]">
          <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#ffe259] to-[#f59e0b] flex items-center justify-center shrink-0 shadow-sm">
            <Star className="w-3 h-3 fill-white text-white" />
          </span>
          <span className="text-[10.5px] sm:text-xs font-extrabold text-white tracking-tight truncate">
            {badgeText}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onEditFeatured && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditFeatured();
              }}
              aria-label="Editar ou promover jogo no Destaque da Semana"
              title="Editar / Promover jogo no Destaque da Semana"
              className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-full bg-[#062d7a]/85 hover:bg-[#0a41a8] border border-[#8ce0ff]/75 text-white flex items-center justify-center gap-1 shadow cursor-pointer transition active:scale-95 text-[10px] font-bold"
            >
              <Pencil className="w-3 h-3" />
              <span className="hidden sm:inline">Editar</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetails(game);
            }}
            aria-label={`Detalhes de ${game.title}`}
            title="Mais informações do jogo em destaque"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#062d7a]/85 hover:bg-[#0a41a8] border border-[#8ce0ff]/75 text-white flex items-center justify-center shadow cursor-pointer transition active:scale-95"
          >
            <Info className="w-3.5 h-3.5" />
          </button>

          {hasMultiple && onNextFeatured && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNextFeatured();
              }}
              aria-label="Próximo destaque"
              title="Ver próximo destaque"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#062d7a]/85 hover:bg-[#0a41a8] border border-[#8ce0ff]/75 text-white flex items-center justify-center shadow cursor-pointer transition active:scale-95"
            >
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.6]" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom-Left Content matching Reference Chunky Display Typography & Exact Subtitle */}
      <div className="relative z-10 px-3 pb-2.5 sm:px-4 sm:pb-4 max-w-[66%] sm:max-w-[58%] flex flex-col items-start gap-1">
        <div className="leading-[0.86] select-none">
          <div
            className="text-[21px] min-[390px]:text-[24px] sm:text-[34px] md:text-[38px] font-bold text-white tracking-tight"
            style={{
              fontFamily: "'Fredoka', 'Lilita One', system-ui, sans-serif",
              WebkitTextStroke: '1px #06215c',
              textShadow: '0 2.5px 0 #06215c, 0 5px 10px rgba(0,0,0,0.65)',
            }}
          >
            {headlineTop}
          </div>
          {headlineAccent && (
            <div
              className="text-[35px] min-[390px]:text-[40px] sm:text-[52px] md:text-[58px] font-normal tracking-tight bg-gradient-to-b from-[#fff79a] via-[#ffd41f] to-[#f59e0b] bg-clip-text text-transparent -mt-1"
              style={{
                fontFamily: "'Lilita One', 'Fredoka', system-ui, sans-serif",
                WebkitTextStroke: '1.3px #6b3000',
                filter:
                  'drop-shadow(0 2.5px 0 #5b2800) drop-shadow(0 5px 10px rgba(0,0,0,0.58))',
              }}
            >
              {headlineAccent}
            </div>
          )}
        </div>

        <p className="text-[10.5px] min-[390px]:text-[11px] sm:text-[13px] font-bold text-white/95 leading-[1.18] line-clamp-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)] max-w-[215px] min-[390px]:max-w-[238px] sm:max-w-[330px]">
          {subtitleText}
        </p>

        {/* Warm Amber/Orange Play Pill CTA */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlay(game);
          }}
          className="mt-0.5 h-8 min-[390px]:h-9 sm:h-10 px-4 min-[390px]:px-5 sm:px-6 rounded-full bg-gradient-to-b from-[#ffd93d] via-[#f59e0b] to-[#ea580c] hover:from-[#ffe46b] hover:to-[#f97316] border-[1.5px] border-[#fff3b0] shadow-[0_4px_14px_rgba(234,88,12,0.55),inset_0_1.5px_1.5px_rgba(255,255,255,0.65)] text-white font-black text-xs sm:text-sm tracking-tight inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5 fill-white text-white" />
          <span>Jogar</span>
        </button>
      </div>
    </section>
  );
};

interface HomeShortcutCardsProps {
  onOpenShop: () => void;
  onOpenFriends: () => void;
  onOpenStudio?: () => void;
}

interface ShortcutCardConfig {
  id: string;
  label: string;
  image: string;
  onClick?: () => void;
}

export const HomeShortcutCards: React.FC<HomeShortcutCardsProps> = ({
  onOpenShop,
  onOpenFriends,
  onOpenStudio,
}) => {
  const shortcuts: ShortcutCardConfig[] = [
    {
      id: 'builderstore',
      label: 'BuilderStore',
      image: '/assets/home/shortcut_builderstore_pop.png',
      onClick: onOpenShop,
    },
    {
      id: 'comunidade',
      label: 'Comunidade',
      image: '/assets/home/shortcut_comunidade_chars.png',
      onClick: onOpenFriends,
    },
    {
      id: 'builderstudio',
      label: 'BuilderStudio',
      image: '/assets/home/shortcut_builderstudio_pop.png',
      onClick: onOpenStudio,
    },
  ];

  return (
    <section aria-label="Atalhos Principais" className="grid grid-cols-3 gap-2 sm:gap-3 pt-2 sm:pt-3">
      {shortcuts.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onClick}
          className="relative h-[68px] min-[390px]:h-[74px] sm:h-[96px] md:h-[108px] rounded-[16px] border-[2px] border-white/95 bg-gradient-to-b from-[#38bdf8] via-[#60a5fa] to-[#15803d] shadow-[0_6px_16px_rgba(3,20,70,0.5)] flex flex-col justify-end cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.97] group text-left overflow-visible"
        >
          {/* Inner rounded meadow/sky backdrop */}
          <div className="absolute inset-0 rounded-[14px] overflow-hidden pointer-events-none bg-gradient-to-b from-[#38bdf8] via-[#7dd3fc] to-[#16a34a]" />

          {/* Exact 3D Pop-Out Artwork from Approved Reference (handle/hair/clapper extend smoothly above top border) */}
          <div className="absolute inset-x-0 -top-[18px] min-[390px]:-top-[20px] sm:-top-[26px] bottom-[8px] pointer-events-none overflow-hidden rounded-b-[14px] flex items-end justify-center">
            <img
              src={item.image}
              alt={item.label}
              draggable={false}
              className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </div>

          {/* Bottom Dark-Blue Capsule Label matching Reference */}
          <div className="relative z-20 mx-1 mb-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-gradient-to-b from-[#1359c8]/95 to-[#062d7a]/98 border border-[#8ce0ff]/80 shadow-[0_2px_8px_rgba(2,12,38,0.55)] flex items-center justify-between gap-1">
            <span className="text-[9px] min-[390px]:text-[10px] sm:text-xs font-black text-white tracking-tight whitespace-nowrap">
              {item.label}
            </span>
            <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#22a7ff] border border-white/85 flex items-center justify-center shrink-0 shadow-sm">
              <ChevronRight className="w-2.5 h-2.5 text-white stroke-[3]" />
            </span>
          </div>
        </button>
      ))}
    </section>
  );
};
