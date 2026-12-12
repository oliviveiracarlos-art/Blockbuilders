/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Bell,
  Settings,
  Search,
  SlidersHorizontal,
  Crown,
  ChevronRight,
  X,
  CheckCircle2,
  UserPlus,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import { GameMode, AvatarConfig } from '../../types/game';
import { User } from 'firebase/auth';
import { PlayerProfileModal } from './PlayerProfileModal';
import { MobileFeaturedWeeklyBanner, HomeShortcutCards } from './HomeMobileShowcase';
import { NetflixCarousel } from './NetflixCarousel';
import { NetflixGameCard } from './NetflixGameCard';
import { GameDetailsModal } from './GameDetailsModal';
import { CreatorProfileModal } from './CreatorProfileModal';
import { HomeSettingsModal } from './HomeSettingsModal';
import { PromoteGameModal } from './PromoteGameModal';
import {
  OfficialBrandLogo,
  OfficialCreatorSeal,
  isVerifiedOfficialCreator,
} from './OfficialBrandAssets';
import {
  CatalogGame,
  getAllCatalogGames,
  getContinuePlayingGames,
  getPersonalizedRecommendations,
  getPopularGames,
  getRealGameProgress,
  getRecentlyPublishedGames,
  recordGameplaySession,
  subscribeCatalogPreferences,
} from '../../firebase/gamesService';
import {
  FeaturedPromotion,
  fetchActiveFeaturedPromotions,
  getCachedActivePromotions,
  subscribeFeaturedPromotions,
} from '../../firebase/promotionsService';
import {
  OFFICIAL_CHARACTERS,
  OfficialCharacter,
  getSavedOfficialCharacterId,
  saveOfficialCharacterId,
  applyOfficialCharacterToConfig,
} from '../../data/officialCharacters';

interface TvBoxHomeMenuProps {
  onSelectModeAndPlay: (mode: GameMode) => void;
  onOpenRankings: () => void;
  onOpenQuests: () => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
  coins: number;
  obbyStage?: number;
  tycoonBanked?: number;
  unclaimedQuestsCount?: number;
  onlineFriendsCount?: number;
  pendingFriendRequestsCount?: number;
  user?: User | null;
  playerName?: string;
  playerLevel?: number;
  avatarConfig?: AvatarConfig;
  onGoogleLogin?: () => void;
  onGoogleLogout?: () => void;
  onOpenStudio?: () => void;
  onUpdateAvatarConfig?: (config: AvatarConfig) => void;
}

const FILTER_GENRES = [
  { id: 'all', label: 'Todos' },
  { id: 'obby', label: 'Parkour e Obby' },
  { id: 'action', label: 'Ação e Batalha' },
  { id: 'survival', label: 'Sobrevivência' },
  { id: 'creative', label: 'Construção e Tycoon' },
  { id: 'racing', label: 'Corrida e Party' },
] as const;

type FilterGenreId = (typeof FILTER_GENRES)[number]['id'];
type FilterSortId = 'default' | 'popular' | 'rating' | 'recent';

export const TvBoxHomeMenu: React.FC<TvBoxHomeMenuProps> = ({
  onSelectModeAndPlay,
  onOpenRankings,
  onOpenQuests,
  onOpenShop,
  onOpenFriends,
  coins = 2850,
  obbyStage = 1,
  tycoonBanked = 0,
  unclaimedQuestsCount = 0,
  onlineFriendsCount = 12,
  pendingFriendRequestsCount = 0,
  user = null,
  playerName = 'PlayerBR',
  playerLevel = 35,
  avatarConfig = {
    name: 'PlayerBR',
    headColor: '#ffdbac',
    torsoColor: '#18181b',
    leftArmColor: '#18181b',
    rightArmColor: '#18181b',
    leftLegColor: '#111827',
    rightLegColor: '#111827',
    hat: 'fedora',
    face: 'smile',
    accessory: 'none',
    pet: 'doge',
  },
  onGoogleLogin,
  onGoogleLogout,
  onOpenStudio,
  onUpdateAvatarConfig,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const [selectedGameForDetails, setSelectedGameForDetails] = useState<CatalogGame | null>(null);
  const [creatorProfileState, setCreatorProfileState] = useState<{
    name: string;
    verified?: boolean;
  } | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPromoteModalOpen, setIsPromoteModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterGenre, setFilterGenre] = useState<FilterGenreId>('all');
  const [filterSort, setFilterSort] = useState<FilterSortId>('default');
  const [onlyOfficialCreators, setOnlyOfficialCreators] = useState(false);

  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [catalogGames, setCatalogGames] = useState<CatalogGame[]>(() => getAllCatalogGames());
  const [activePromotions, setActivePromotions] = useState<FeaturedPromotion[]>(() =>
    getCachedActivePromotions()
  );
  const [preferenceRevision, setPreferenceRevision] = useState(0);

  const [categoryModal, setCategoryModal] = useState<{
    title: string;
    games: CatalogGame[];
    showContinue?: boolean;
  } | null>(null);

  const [selectedCharId, setSelectedCharId] = useState<OfficialCharacter['id']>(
    () => avatarConfig.officialCharacterId || getSavedOfficialCharacterId()
  );
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [user?.photoURL, selectedCharId]);

  useEffect(() => {
    if (avatarConfig.officialCharacterId && avatarConfig.officialCharacterId !== selectedCharId) {
      setSelectedCharId(avatarConfig.officialCharacterId);
    }
  }, [avatarConfig.officialCharacterId, selectedCharId]);

  useEffect(() => {
    setCatalogGames(getAllCatalogGames());
    const unsub = subscribeCatalogPreferences(() => {
      setCatalogGames(getAllCatalogGames());
      setPreferenceRevision((r) => r + 1);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let mounted = true;
    setActivePromotions(getCachedActivePromotions());
    fetchActiveFeaturedPromotions()
      .then((list) => {
        if (mounted && list.length > 0) {
          setActivePromotions(list);
        }
      })
      .catch(() => {
        // Fallback already populated from local cache
      });

    const unsubPromos = subscribeFeaturedPromotions(() => {
      setActivePromotions(getCachedActivePromotions());
      setFeaturedIndex(0);
    });
    return () => {
      mounted = false;
      unsubPromos();
    };
  }, []);

  // Dismiss notifications popover on outside pointer interaction
  useEffect(() => {
    if (!isNotificationsOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [isNotificationsOpen]);

  const displayPlayerName = user?.displayName || (playerName === 'Jogador' ? 'PlayerBR' : playerName);
  const isPlayerOfficialCreator = isVerifiedOfficialCreator(displayPlayerName);
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  const displayOnlineFriends = onlineFriendsCount > 0 ? onlineFriendsCount : 12;
  const notificationCount = unclaimedQuestsCount + pendingFriendRequestsCount;

  const activeOfficialChar =
    OFFICIAL_CHARACTERS.find((c) => c.id === (avatarConfig.officialCharacterId || selectedCharId)) ||
    OFFICIAL_CHARACTERS[0];

  const profilePhotoSrc =
    user?.photoURL && !avatarImgFailed ? user.photoURL : activeOfficialChar.avatarImage;

  const handleSelectOfficialCharacter = (char: OfficialCharacter) => {
    setSelectedCharId(char.id);
    saveOfficialCharacterId(char.id);
    if (onUpdateAvatarConfig) {
      onUpdateAvatarConfig(applyOfficialCharacterToConfig(avatarConfig, char.id));
    }
  };

  const handlePlayGame = (game: CatalogGame) => {
    recordGameplaySession(game.id, 120);
    if (game.mode === 'sandbox' && game.id === 'sandbox' && onOpenStudio) {
      onOpenStudio();
    } else {
      onSelectModeAndPlay(game.mode);
    }
  };

  const handleOpenCreatorProfile = (creatorName: string, creatorVerified?: boolean) => {
    setCreatorProfileState({ name: creatorName, verified: creatorVerified });
  };

  // Featured banner slots: active paid creator promotions first, then platform defaults
  const featuredSlots = useMemo(() => {
    const slots: { game: CatalogGame; promotion: FeaturedPromotion | null }[] = [];
    const promoGameIds = new Set<string>();

    activePromotions.forEach((promo) => {
      const targetGame =
        catalogGames.find((g) => g.id === promo.gameId) ||
        catalogGames.find((g) => g.mode === promo.gameMode) ||
        catalogGames[0];
      if (targetGame) {
        promoGameIds.add(targetGame.id);
        slots.push({ game: targetGame, promotion: promo });
      }
    });

    const defaultIds = ['obby_extremo', 'splash', 'zombie_zone', 'arena', 'party'];
    defaultIds.forEach((id) => {
      if (!promoGameIds.has(id)) {
        const g = catalogGames.find((item) => item.id === id);
        if (g) slots.push({ game: g, promotion: null });
      }
    });

    if (slots.length === 0 && catalogGames[0]) {
      slots.push({ game: catalogGames[0], promotion: null });
    }
    return slots;
  }, [catalogGames, activePromotions]);

  const activeFeaturedSlot =
    featuredSlots[featuredIndex % Math.max(1, featuredSlots.length)] || {
      game: catalogGames[0],
      promotion: null,
    };
  const featuredGame = activeFeaturedSlot.game;

  // Real Continue Jogando list (ordered from player sessions & real stage progress)
  const continuePlayingGames = useMemo(
    () => getContinuePlayingGames(obbyStage),
    [catalogGames, obbyStage, preferenceRevision]
  );

  // Personalized Recommendations using platform session history & genre affinity
  const personalizedRec = useMemo(
    () => getPersonalizedRecommendations(),
    [catalogGames, preferenceRevision]
  );

  const recommendedGames = useMemo(() => {
    if (personalizedRec && personalizedRec.games.length > 0) {
      const rest = catalogGames.filter(
        (g) => !personalizedRec.games.some((r) => r.id === g.id)
      );
      return [...personalizedRec.games, ...rest].slice(0, 8);
    }
    const curatedIds = [
      'zombie_zone',
      'splash',
      'survival_craft',
      'build_city',
      'arena',
      'tycoon',
      'obby',
      'party',
    ];
    const found = curatedIds
      .map((id) => catalogGames.find((g) => g.id === id))
      .filter((g): g is CatalogGame => Boolean(g));
    return found.length > 0 ? found : catalogGames;
  }, [catalogGames, personalizedRec]);

  const popularGames = useMemo(() => getPopularGames(), [catalogGames]);
  const newestGames = useMemo(() => getRecentlyPublishedGames('recent'), [catalogGames]);

  const hasActiveSearchOrFilter =
    searchQuery.trim().length > 0 ||
    filterGenre !== 'all' ||
    filterSort !== 'default' ||
    onlyOfficialCreators;

  const filteredCatalogGames = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = catalogGames.filter((g) => {
      if (q) {
        const matchesQuery =
          g.title.toLowerCase().includes(q) ||
          g.genre.toLowerCase().includes(q) ||
          g.tagline.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.creatorName.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (onlyOfficialCreators && !isVerifiedOfficialCreator(g.creatorName, g.creatorVerified)) {
        return false;
      }

      if (filterGenre === 'obby') {
        return g.mode === 'obby' || g.genre.toLowerCase().includes('parkour');
      }
      if (filterGenre === 'action') {
        return (
          g.mode === 'arena' ||
          g.mode === 'splash' ||
          g.genre.toLowerCase().includes('batalha')
        );
      }
      if (filterGenre === 'survival') {
        return g.mode === 'zombie' || g.genre.toLowerCase().includes('sobrevivência');
      }
      if (filterGenre === 'creative') {
        return (
          g.mode === 'tycoon' ||
          g.mode === 'sandbox' ||
          g.genre.toLowerCase().includes('criatividade')
        );
      }
      if (filterGenre === 'racing') {
        return g.mode === 'party' || g.genre.toLowerCase().includes('corrida');
      }

      return true;
    });

    if (filterSort === 'popular') {
      return [...list].sort((a, b) => b.activePlayers - a.activePlayers);
    }
    if (filterSort === 'rating') {
      return [...list].sort((a, b) => b.ratingAverage - a.ratingAverage);
    }
    if (filterSort === 'recent') {
      return [...list].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    }

    return list;
  }, [catalogGames, searchQuery, filterGenre, filterSort, onlyOfficialCreators]);

  const resetSearchAndFilters = () => {
    setSearchQuery('');
    setFilterGenre('all');
    setFilterSort('default');
    setOnlyOfficialCreators(false);
  };

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 z-50 text-white flex flex-col overflow-y-auto overflow-x-hidden select-none pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+1.75rem)]"
      style={{
        background:
          'linear-gradient(180deg, #1b7ff5 0%, #0d57c8 26%, #073993 58%, #041d52 100%)',
      }}
    >
      {/* Subtle overhead radial illumination — keeps background clean so games stand out */}
      <div
        className="fixed inset-0 pointer-events-none -z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(125, 211, 252, 0.25) 0%, rgba(13, 87, 200, 0) 58%)',
        }}
      />

      {/* Responsive Container: Mobile-first ergonomics matching approved visual proportions */}
      <div className="w-full max-w-[1040px] mx-auto px-2.5 sm:px-5 pt-1.5 sm:pt-3 flex flex-col gap-2.5 sm:gap-3.5">
        {/* ================================================================= */}
        {/* 1. CABEÇALHO: Prominent Official Logo Left · Alerts · Settings · Profile */}
        {/* ================================================================= */}
        <header className="w-full flex items-center justify-between gap-1 min-[390px]:gap-1.5 sm:gap-3 pt-0.5">
          {/* Larger Fluid Cutout Official BLOCKBUILDERS Logo with Surrounding Voxel Trees */}
          <button
            type="button"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="BLOCKBUILDERS Início"
            className="shrink-0 cursor-pointer transition-transform active:scale-95 focus:outline-none -my-2.5 sm:-my-3 -ml-1.5 sm:-ml-2"
          >
            <OfficialBrandLogo className="h-[84px] min-[390px]:h-[92px] sm:h-[114px] md:h-[126px] max-w-[46vw] sm:max-w-none w-auto drop-shadow-[0_6px_14px_rgba(3,20,70,0.48)]" />
          </button>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1 min-[390px]:gap-1.5 sm:gap-2 shrink-0 min-w-0">
            {/* Notification Bell */}
            <div ref={notificationsRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsNotificationsOpen((v) => !v)}
                aria-label="Notificações"
                title="Notificações"
                className="relative w-8 h-8 min-[390px]:w-9 min-[390px]:h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#6ec8ff]/45 to-[#1768d9]/75 hover:from-[#82d2ff]/55 hover:to-[#2277ea]/85 border border-[#bae6fd]/75 shadow-[0_4px_12px_rgba(3,20,70,0.35),inset_0_1px_1px_rgba(255,255,255,0.55)] flex items-center justify-center text-white cursor-pointer transition active:scale-95"
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5 fill-white/90" />
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#ef2b2d] border-2 border-white text-white text-[9px] font-black flex items-center justify-center tabular-nums shadow">
                    {notificationCount}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-slate-900 border border-sky-300/45 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-black text-white uppercase tracking-wider">
                      Notificações
                    </span>
                    <button
                      onClick={() => setIsNotificationsOpen(false)}
                      aria-label="Fechar notificações"
                      className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-3 space-y-2 text-xs">
                    <button
                      onClick={() => {
                        setIsNotificationsOpen(false);
                        onOpenQuests();
                      }}
                      className="w-full p-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800 border border-slate-800 flex items-start gap-2.5 text-left cursor-pointer transition"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-white">Missões Diárias</div>
                        <div className="text-slate-400 text-[11px]">
                          {unclaimedQuestsCount > 0
                            ? `${unclaimedQuestsCount} recompensa(s) pronta(s) para resgatar.`
                            : 'Complete desafios diários para ganhar Builder Coins.'}
                        </div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        setIsNotificationsOpen(false);
                        onOpenFriends();
                      }}
                      className="w-full p-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800 border border-slate-800 flex items-start gap-2.5 text-left cursor-pointer transition"
                    >
                      <UserPlus className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-white">Comunidade & Amigos</div>
                        <div className="text-slate-400 text-[11px]">
                          {pendingFriendRequestsCount > 0
                            ? `${pendingFriendRequestsCount} solicitação(ões) pendente(s) · `
                            : ''}
                          {displayOnlineFriends} amigos online agora.
                        </div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        setIsNotificationsOpen(false);
                        onOpenRankings();
                      }}
                      className="w-full p-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800 border border-slate-800 flex items-start gap-2.5 text-left cursor-pointer transition"
                    >
                      <Trophy className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-white">Ranking Global</div>
                        <div className="text-slate-400 text-[11px]">
                          Veja os melhores jogadores do Brasil e do mundo.
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Settings Gear */}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Configurações"
              title="Configurações"
              className="w-8 h-8 min-[390px]:w-9 min-[390px]:h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#6ec8ff]/45 to-[#1768d9]/75 hover:from-[#82d2ff]/55 hover:to-[#2277ea]/85 border border-[#bae6fd]/75 shadow-[0_4px_12px_rgba(3,20,70,0.35),inset_0_1px_1px_rgba(255,255,255,0.55)] flex items-center justify-center text-white cursor-pointer transition active:scale-95 shrink-0"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Profile Card matching Reference Proportions (~2.1:1, taller than Bell/Settings) */}
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              aria-label={`Abrir perfil de ${displayPlayerName}`}
              title="Abrir Perfil Completo"
              className="h-[44px] min-[390px]:h-[48px] sm:h-[56px] pl-1.5 pr-2 sm:pr-3 rounded-[14px] sm:rounded-2xl bg-gradient-to-b from-[#ebf6ff] to-[#9ed4ff] hover:from-[#f5faff] hover:to-[#b4dfff] border-[1.5px] border-white shadow-[0_5px_14px_rgba(3,20,70,0.38)] flex items-center gap-1.5 sm:gap-2 cursor-pointer transition active:scale-[0.97] min-w-[106px] max-w-[116px] min-[390px]:min-w-[118px] min-[390px]:max-w-[134px] sm:min-w-[168px] sm:max-w-[215px]"
            >
              <div className="relative w-8 h-8 min-[390px]:w-9 min-[390px]:h-9 sm:w-11 sm:h-11 rounded-[10px] sm:rounded-xl overflow-visible shrink-0">
                <img
                  src={profilePhotoSrc}
                  alt={displayPlayerName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgFailed(true)}
                  className="w-full h-full rounded-[10px] sm:rounded-xl object-cover border border-[#1d6ae5]/45 bg-[#1246a3]"
                />
                {isOnline && (
                  <span
                    title="Online"
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#22c55e] border-[2px] border-white shadow-sm"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 text-left flex flex-col justify-center">
                <div className="flex items-center gap-0.5 sm:gap-1 leading-none">
                  <Crown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#d97706] fill-[#fbbf24] shrink-0" />
                  <span className="text-[10px] sm:text-[11px] font-extrabold text-[#1c4b91] tracking-tight">
                    Builder
                  </span>
                  {isPlayerOfficialCreator && (
                    <OfficialCreatorSeal verified={true} size="xs" />
                  )}
                </div>
                <span className="text-[11.5px] min-[390px]:text-[12.5px] sm:text-[14px] font-black text-[#06245c] leading-tight truncate mt-0.5">
                  {displayPlayerName}
                </span>
              </div>

              <ChevronRight className="w-3.5 h-3.5 text-[#1c4b91]/70 shrink-0 hidden sm:block" />
            </button>
          </div>
        </header>

        {/* ================================================================= */}
        {/* 2. CAMPO DE BUSCA ÚNICO + FILTROS REAIS (Mais fino e compacto)    */}
        {/* ================================================================= */}
        <section aria-label="Busca e filtros" className="flex flex-col gap-2">
          <div className="h-[34px] min-[390px]:h-[36px] sm:h-[40px] w-[95%] sm:w-[96%] mx-auto rounded-full bg-gradient-to-b from-[#ffffff] to-[#e6f3ff] border-[1.5px] border-[#a8dcff] shadow-[0_4px_12px_rgba(3,20,70,0.32)] flex items-center pl-3 pr-0.5 overflow-hidden">
            <Search className="w-4 h-4 text-[#16428c] shrink-0 mr-2 stroke-[2.3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar jogos, experiências e muito mais..."
              className="flex-1 min-w-0 h-full bg-transparent text-[11.5px] sm:text-sm font-semibold text-[#092a66] placeholder-[#2b569c] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="w-7 h-7 rounded-full hover:bg-[#cfe6ff] text-[#16428c] flex items-center justify-center cursor-pointer transition shrink-0 mr-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFilterPanelOpen((v) => !v)}
              aria-label="Abrir filtros de busca"
              aria-expanded={isFilterPanelOpen}
              title="Filtros"
              className={`min-w-[38px] sm:min-w-[42px] h-7 sm:h-8 rounded-full border-l border-[#a3cef7] flex items-center justify-center cursor-pointer transition shrink-0 ${
                isFilterPanelOpen || filterGenre !== 'all' || filterSort !== 'default' || onlyOfficialCreators
                  ? 'bg-[#0ea5e9] text-white border-transparent'
                  : 'text-[#16428c] hover:bg-[#dbeeff]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>

          {/* Expandable Real Filters Panel */}
          {isFilterPanelOpen && (
            <div className="rounded-2xl bg-[#072b73]/95 border border-[#7dd3fc]/45 p-3 sm:p-4 shadow-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-sky-200">
                  Filtrar por Categoria
                </span>
                {hasActiveSearchOrFilter && (
                  <button
                    type="button"
                    onClick={resetSearchAndFilters}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Limpar filtros</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {FILTER_GENRES.map((genre) => {
                  const active = filterGenre === genre.id;
                  return (
                    <button
                      key={genre.id}
                      type="button"
                      onClick={() => setFilterGenre(genre.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition border ${
                        active
                          ? 'bg-sky-400 border-white text-slate-950 font-black'
                          : 'bg-[#0a3c96] border-sky-300/35 text-sky-100 hover:bg-[#0d4cb8]'
                      }`}
                    >
                      {genre.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'default', label: 'Relevância' },
                      { id: 'popular', label: 'Mais Jogados' },
                      { id: 'rating', label: 'Melhor Avaliados' },
                      { id: 'recent', label: 'Recentes' },
                    ] as const
                  ).map((sortOpt) => (
                    <button
                      key={sortOpt.id}
                      type="button"
                      onClick={() => setFilterSort(sortOpt.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                        filterSort === sortOpt.id
                          ? 'bg-amber-400 text-slate-950 font-black'
                          : 'bg-[#0a3c96]/80 text-sky-100 hover:bg-[#0d4cb8]'
                      }`}
                    >
                      {sortOpt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyOfficialCreators((v) => !v)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition border ${
                    onlyOfficialCreators
                      ? 'bg-amber-400 border-amber-200 text-slate-950 font-black'
                      : 'bg-[#0a3c96]/80 border-sky-300/35 text-sky-100'
                  }`}
                >
                  Apenas Criadores Oficiais
                </button>
              </div>
            </div>
          )}

          {/* Live Search & Filter Results */}
          {hasActiveSearchOrFilter && (
            <div className="rounded-2xl bg-[#07296d]/95 border border-[#7dd3fc]/50 p-3.5 sm:p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-black text-white">
                  Resultados ({filteredCatalogGames.length})
                </h2>
                <button
                  type="button"
                  onClick={resetSearchAndFilters}
                  className="text-xs font-bold text-[#7ad7ff] hover:text-white cursor-pointer"
                >
                  Limpar
                </button>
              </div>

              {filteredCatalogGames.length === 0 ? (
                <p className="text-xs sm:text-sm text-sky-100/85 py-3">
                  Nenhuma experiência encontrada. Tente buscar por &quot;Obby&quot;, &quot;Splash&quot;, &quot;Zombie&quot; ou outro criador.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {filteredCatalogGames.map((game) => (
                    <NetflixGameCard
                      key={`search_${game.id}`}
                      game={game}
                      onPlay={handlePlayGame}
                      onOpenDetails={(g) => setSelectedGameForDetails(g)}
                      onOpenCreatorProfile={handleOpenCreatorProfile}
                      fillWidth
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* 3. BANNER DESTAQUE DA SEMANA (Editável para Promoções Pagas)     */}
        {/* ================================================================= */}
        <MobileFeaturedWeeklyBanner
          game={featuredGame}
          promotion={activeFeaturedSlot.promotion}
          onPlay={handlePlayGame}
          onOpenDetails={(g) => setSelectedGameForDetails(g)}
          onEditFeatured={() => setIsPromoteModalOpen(true)}
          onNextFeatured={() =>
            setFeaturedIndex((prev) => (prev + 1) % Math.max(1, featuredSlots.length))
          }
          hasMultiple={featuredSlots.length > 1}
        />

        {/* ================================================================= */}
        {/* 4. ATALHOS PRINCIPAIS: BuilderStore, Comunidade, BuilderStudio    */}
        {/* ================================================================= */}
        <HomeShortcutCards
          onOpenShop={onOpenShop}
          onOpenFriends={onOpenFriends}
          onOpenStudio={onOpenStudio}
        />

        {/* ================================================================= */}
        {/* 5. CONTINUE JOGANDO (Dados Reais do Jogador)                      */}
        {/* ================================================================= */}
        <NetflixCarousel
          title="Continue Jogando"
          games={continuePlayingGames}
          showContinueIndicator
          getGameProgress={(game) =>
            getRealGameProgress(game.id, obbyStage, tycoonBanked)
          }
          onPlayGame={handlePlayGame}
          onOpenDetails={(g) => setSelectedGameForDetails(g)}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onSeeMore={() =>
            setCategoryModal({
              title: 'Continue Jogando',
              games: continuePlayingGames,
              showContinue: true,
            })
          }
        />

        {/* ================================================================= */}
        {/* 6. RECOMENDADOS PARA VOCÊ                                         */}
        {/* ================================================================= */}
        <NetflixCarousel
          title="Recomendados para Você"
          subtitle={personalizedRec?.reason}
          games={recommendedGames}
          onPlayGame={handlePlayGame}
          onOpenDetails={(g) => setSelectedGameForDetails(g)}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onSeeMore={() =>
            setCategoryModal({
              title: personalizedRec ? personalizedRec.title : 'Recomendados para Você',
              games: recommendedGames,
            })
          }
        />

        {/* ================================================================= */}
        {/* 7. EXPLORAÇÃO ADICIONAL NA ROLAGEM NATURAL (Sem barra fixa)       */}
        {/* ================================================================= */}
        <NetflixCarousel
          title="Jogos Populares"
          games={popularGames}
          isTop10
          onPlayGame={handlePlayGame}
          onOpenDetails={(g) => setSelectedGameForDetails(g)}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onSeeMore={onOpenRankings}
        />

        <NetflixCarousel
          title="Novidades BLOCKBUILDERS"
          games={newestGames}
          onPlayGame={handlePlayGame}
          onOpenDetails={(g) => setSelectedGameForDetails(g)}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onSeeMore={() =>
            setCategoryModal({
              title: 'Todas as Experiências BLOCKBUILDERS',
              games: catalogGames,
            })
          }
        />
      </div>

      {/* ================================================================= */}
      {/* MODAL "VER MAIS" (Lista Completa da Seção Selecionada)            */}
      {/* ================================================================= */}
      {categoryModal && (
        <div
          onClick={() => setCategoryModal(null)}
          className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#0b4bb8] to-[#052360] border-t-2 sm:border-2 border-[#8ce0ff] shadow-2xl p-4 sm:p-6 max-h-[86vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/20">
              <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
                {categoryModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setCategoryModal(null)}
                aria-label="Fechar lista de jogos"
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 pt-4 pb-4 overflow-y-auto">
              {categoryModal.games.map((game) => (
                <NetflixGameCard
                  key={`see_more_${game.id}`}
                  game={game}
                  showContinueIndicator={categoryModal.showContinue}
                  progress={
                    categoryModal.showContinue
                      ? getRealGameProgress(game.id, obbyStage, tycoonBanked)
                      : undefined
                  }
                  onPlay={(g) => {
                    setCategoryModal(null);
                    handlePlayGame(g);
                  }}
                  onOpenDetails={(g) => {
                    setCategoryModal(null);
                    setSelectedGameForDetails(g);
                  }}
                  onOpenCreatorProfile={(name, verified) => {
                    setCategoryModal(null);
                    handleOpenCreatorProfile(name, verified);
                  }}
                  fillWidth
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAIS DE PERFIL, DETALHES, CRIADOR E CONFIGURAÇÕES               */}
      {/* ================================================================= */}
      <PlayerProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        user={user}
        playerName={displayPlayerName}
        playerLevel={playerLevel}
        coins={coins}
        avatarConfig={avatarConfig}
        isOfficialCreator={isPlayerOfficialCreator}
        onSelectOfficialCharacter={handleSelectOfficialCharacter}
        onPlayGame={handlePlayGame}
      />

      <GameDetailsModal
        isOpen={!!selectedGameForDetails}
        game={selectedGameForDetails}
        onClose={() => setSelectedGameForDetails(null)}
        onPlay={handlePlayGame}
        onOpenCreatorProfile={handleOpenCreatorProfile}
      />

      <CreatorProfileModal
        isOpen={!!creatorProfileState}
        creatorName={creatorProfileState?.name || null}
        creatorVerified={creatorProfileState?.verified}
        onClose={() => setCreatorProfileState(null)}
        onPlayGame={handlePlayGame}
        onOpenGameDetails={(g) => setSelectedGameForDetails(g)}
      />

      <HomeSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={user}
        playerName={displayPlayerName}
        onGoogleLogin={onGoogleLogin}
        onGoogleLogout={onGoogleLogout}
        onOpenShop={onOpenShop}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      />

      <PromoteGameModal
        isOpen={isPromoteModalOpen}
        onClose={() => setIsPromoteModalOpen(false)}
        creatorName={displayPlayerName}
        activePromotion={activeFeaturedSlot.promotion}
        onPublished={() => {
          setActivePromotions(getCachedActivePromotions());
          setFeaturedIndex(0);
        }}
      />
    </div>
  );
};
