import { GameMode } from '../types/game';

export interface CatalogGame {
  id: string;
  mode: GameMode;
  title: string;
  tagline: string;
  description: string;
  genre: string;
  secondaryGenres: string[];
  creatorName: string;
  creatorVerified: boolean;
  coverImage?: string; // custom cover dataURL or image path
  videoPreview?: string; // custom video dataURL or clip identifier
  ratingAverage: number;
  ratingCount: number;
  likesCount: number;
  dislikesCount: number;
  activePlayers: number;
  totalPlays: number;
  publishedAt: string; // ISO date
  isSponsored?: boolean;
  sponsorTagline?: string;
  sponsorExpiry?: string;
}

export interface PlayerHistorySession {
  gameId: string;
  playedAt: string;
  durationSeconds: number;
}

export interface RecommendationSection {
  title: string;
  reason: string;
  games: CatalogGame[];
}

const FAVORITES_KEY = 'blockbuilders_user_favorites';
const RATINGS_KEY = 'blockbuilders_user_ratings';
const SESSIONS_KEY = 'blockbuilders_game_sessions';
const CUSTOM_MEDIA_KEY = 'blockbuilders_custom_game_media';

const preferenceListeners = new Set<() => void>();

export function subscribeCatalogPreferences(cb: () => void): () => void {
  preferenceListeners.add(cb);
  return () => {
    preferenceListeners.delete(cb);
  };
}

function notifyCatalogPreferences(): void {
  preferenceListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber error
    }
  });
}

// Initial Official Platform Catalog (preserving all modes & user experiences)
const DEFAULT_CATALOG: CatalogGame[] = [
  {
    id: 'obby_extremo',
    mode: 'obby',
    title: 'OBBY EXTREMO',
    tagline: 'Supere os desafios, suba até o topo e mostre sua habilidade neste obby incrível!',
    description:
      'Supere os desafios, suba até o topo e mostre sua habilidade neste obby incrível!',
    genre: 'Parkour e Obby',
    secondaryGenres: ['Aventura e Exploração', 'Desafio Extremo'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_obby_extremo_v2.png',
    ratingAverage: 4.8,
    ratingCount: 24000,
    likesCount: 23500,
    dislikesCount: 500,
    activePlayers: 32700,
    totalPlays: 185400,
    publishedAt: '2026-11-12T10:00:00Z',
    isSponsored: true,
    sponsorTagline: 'Temporada Nova · Circuito Celestial desbloqueado para todos os jogadores',
    sponsorExpiry: '2026-12-31T23:59:59Z',
  },
  {
    id: 'splash',
    mode: 'splash',
    title: 'Splash Arena',
    tagline: 'Pinte a arena com sua mangueira e mochila de tinta!',
    description:
      'Arena compacta de 3 minutos em equipe! Use sua mochila de tinta (~10s de carga), pinte com a mangueira e recarregue andando sobre a tinta da sua cor.',
    genre: 'Batalha e Combate',
    secondaryGenres: ['Competitivo', 'Jogos para Jogar com Amigos'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_splash_arena_v2.png',
    ratingAverage: 4.9,
    ratingCount: 4280,
    likesCount: 4200,
    dislikesCount: 80,
    activePlayers: 2980,
    totalPlays: 21100,
    publishedAt: '2026-12-02T10:00:00Z',
    isSponsored: true,
    sponsorTagline: 'Torneio de Tinta 3v3 · Recarregue sua mochila na sua cor e domine a arena',
    sponsorExpiry: '2026-12-31T23:59:59Z',
  },
  {
    id: 'zombie_zone',
    mode: 'zombie',
    title: 'Zombie Zone',
    tagline: 'Sobreviva na floresta sombria até o amanhecer!',
    description:
      'Explore uma floresta escura infestada por zumbis à noite. Use sua lanterna e esconda-se dentro das cabanas fechando as portas até o sol nascer!',
    genre: 'Sobrevivência',
    secondaryGenres: ['Terror e Ação', 'Desafio Extremo'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_zombie_zone_v2.png',
    ratingAverage: 4.9,
    ratingCount: 3840,
    likesCount: 3720,
    dislikesCount: 120,
    activePlayers: 3150,
    totalPlays: 22400,
    publishedAt: '2026-12-05T08:00:00Z',
    isSponsored: true,
    sponsorTagline: 'Especial Noturno · Sobreviva à horda na floresta e proteja as cabanas',
    sponsorExpiry: '2026-12-31T23:59:59Z',
  },
  {
    id: 'parkour_rush',
    mode: 'obby',
    title: 'Parkour Rush',
    tagline: 'Corrida vertical de saltos precisos e velocidade máxima',
    description:
      'Supere pistas desafiadoras com molas de impulsão, esteiras de aceleração e saltos precisos no ar para bater os recordes da semana.',
    genre: 'Parkour e Obby',
    secondaryGenres: ['Corrida e Velocidade', 'Competitivo'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_parkour_rush_v2.png',
    ratingAverage: 4.8,
    ratingCount: 3100,
    likesCount: 2980,
    dislikesCount: 120,
    activePlayers: 1950,
    totalPlays: 14200,
    publishedAt: '2026-11-11T12:00:00Z',
  },
  {
    id: 'arena',
    mode: 'arena',
    title: 'Battle Arena',
    tagline: 'Combate PVP/PVE com espadas e pistolas paintball',
    description:
      'Entre no coliseu contra gladiadores e bots equipados com inteligência artificial. Trave duelos táticos e vença partidas eletrizantes!',
    genre: 'Batalha e Combate',
    secondaryGenres: ['Jogos de Esportes', 'Competitivo'],
    creatorName: 'Gladiator_Dev',
    creatorVerified: true,
    coverImage: '/assets/home/cover_battle_arena_v2.png',
    ratingAverage: 4.7,
    ratingCount: 3100,
    likesCount: 2920,
    dislikesCount: 180,
    activePlayers: 2120,
    totalPlays: 18340,
    publishedAt: '2026-10-28T16:00:00Z',
  },
  {
    id: 'obby',
    mode: 'obby',
    title: 'Mega Obby',
    tagline: 'O desafio definitivo de parkour 3D',
    description:
      'Supere 20 etapas progressivas divididas em 4 níveis de dificuldade. Desvie de raios laser, salte em plataformas flutuantes e alcance o Castelo Celestial.',
    genre: 'Parkour e Obby',
    secondaryGenres: ['Aventura e Exploração', 'Desafio Extremo'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_mega_obby_v2.png',
    ratingAverage: 4.9,
    ratingCount: 12400,
    likesCount: 12100,
    dislikesCount: 300,
    activePlayers: 4840,
    totalPlays: 42450,
    publishedAt: '2026-10-15T10:00:00Z',
  },
  {
    id: 'tycoon',
    mode: 'tycoon',
    title: 'Blox Tycoon',
    tagline: 'Construa e automatize seu império de mineração',
    description:
      'Construa sua fábrica e castelo automatizado com droppers de minérios raros, esteiras rápidas e coletores de moedas. Expanda e maximize o lucro!',
    genre: 'Simulação e Tycoon',
    secondaryGenres: ['Criatividade e Construção', 'Estratégia'],
    creatorName: 'TycoonMaster BR',
    creatorVerified: true,
    coverImage: '/assets/home/cover_blox_tycoon_v2.png',
    ratingAverage: 4.7,
    ratingCount: 2900,
    likesCount: 2750,
    dislikesCount: 150,
    activePlayers: 1430,
    totalPlays: 19780,
    publishedAt: '2026-10-20T08:00:00Z',
  },
  {
    id: 'survival_craft',
    mode: 'sandbox',
    title: 'Survival Craft',
    tagline: 'Sobrevivência em ilha de blocos com coleta e ferramentas',
    description:
      'Colete recursos, construa abrigos de proteção ao redor da fogueira contra a noite e explore florestas e cavernas secretas!',
    genre: 'Sobrevivência',
    secondaryGenres: ['Criatividade e Construção', 'Aventura e Exploração'],
    creatorName: 'PixelBuilderBR',
    creatorVerified: false,
    coverImage: '/assets/home/cover_survival_craft_v2.png',
    ratingAverage: 4.6,
    ratingCount: 1480,
    likesCount: 1360,
    dislikesCount: 120,
    activePlayers: 2620,
    totalPlays: 21800,
    publishedAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'corrida_maluca',
    mode: 'party',
    title: 'Corrida Maluca',
    tagline: 'Disputa automobilística insana com nitros e rampas',
    description:
      'Pilote carros esportivos ultra-rápidos em pistas suspensas cheias de curvas, turbos e ultrapassagens com seus amigos!',
    genre: 'Corrida e Velocidade',
    secondaryGenres: ['Competitivo', 'Jogos de Esportes'],
    creatorName: 'TurboVortex_SP',
    creatorVerified: false,
    coverImage: '/assets/home/cover_corrida_maluca_v2.png',
    ratingAverage: 4.8,
    ratingCount: 2600,
    likesCount: 2450,
    dislikesCount: 150,
    activePlayers: 3100,
    totalPlays: 23400,
    publishedAt: '2026-12-03T15:00:00Z',
  },
  {
    id: 'build_city',
    mode: 'tycoon',
    title: 'Build City',
    tagline: 'Construa sua metrópole futurista com arranha-céus',
    description:
      'Planeje avenidas, erga prédios luminosos de neon, gerencie a economia da cidade e torne-se o maior prefeito de BLOCKBUILDERS!',
    genre: 'Criatividade e Construção',
    secondaryGenres: ['Simulação e Tycoon', 'Mundo Aberto'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_build_city_v2.png',
    ratingAverage: 4.8,
    ratingCount: 3950,
    likesCount: 3820,
    dislikesCount: 130,
    activePlayers: 2450,
    totalPlays: 17900,
    publishedAt: '2026-11-29T11:00:00Z',
  },
  {
    id: 'party',
    mode: 'party',
    title: 'RUSH RUN',
    tagline: 'Party Royale eliminatório',
    description:
      'Corrida caótica de obstáculos em 4 fases eliminatórias. Use mergulho com Shift e agarre a Coroa de Ouro!',
    genre: 'Corrida e Velocidade',
    secondaryGenres: ['Jogos para Jogar com Amigos', 'Party Royale'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_rush_run_v2.png',
    ratingAverage: 4.8,
    ratingCount: 4200,
    likesCount: 4050,
    dislikesCount: 150,
    activePlayers: 2210,
    totalPlays: 15890,
    publishedAt: '2026-11-24T14:30:00Z',
  },
  {
    id: 'sandbox',
    mode: 'sandbox',
    title: 'Studio Sandbox',
    tagline: 'Construção física livre e veículos',
    description:
      'Ambiente aberto com física ativa: posicione blocos, crie molas e dirija veículos customizados!',
    genre: 'Criatividade e Construção',
    secondaryGenres: ['Simulação e Tycoon', 'Mundo Aberto'],
    creatorName: 'BLOCKBUILDERS Studios',
    creatorVerified: true,
    coverImage: '/assets/home/cover_sandbox_v2.png',
    ratingAverage: 5.0,
    ratingCount: 5120,
    likesCount: 5080,
    dislikesCount: 40,
    activePlayers: 2950,
    totalPlays: 21300,
    publishedAt: '2026-11-20T12:00:00Z',
  },
];

// Helper to retrieve custom media stored by creators in BLOCKBUILDERS Studio
function getCustomMediaMap(): Record<string, { coverImage?: string; videoPreview?: string }> {
  try {
    const raw = localStorage.getItem(CUSTOM_MEDIA_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Get all games in platform catalog with any creator-applied media
export function getAllCatalogGames(): CatalogGame[] {
  const customMedia = getCustomMediaMap();
  return DEFAULT_CATALOG.map((game) => {
    const media = customMedia[game.id];
    if (media) {
      return {
        ...game,
        coverImage: media.coverImage || game.coverImage,
        videoPreview: media.videoPreview || game.videoPreview,
      };
    }
    return game;
  });
}

export function getGameById(gameId: string): CatalogGame | undefined {
  return getAllCatalogGames().find((g) => g.id === gameId);
}

// Curated Sponsored Campaigns (distinct from Popular Games)
export function getSponsoredGames(): CatalogGame[] {
  return getAllCatalogGames().filter((g) => g.isSponsored === true);
}

// Organic Popular Games (sorted purely by active players & total plays)
export function getPopularGames(): CatalogGame[] {
  return [...getAllCatalogGames()].sort(
    (a, b) => b.activePlayers * 2 + b.totalPlays * 0.1 - (a.activePlayers * 2 + a.totalPlays * 0.1)
  );
}

// Games by specific creator name
export function getGamesByCreator(creatorName: string): CatalogGame[] {
  const lower = creatorName.trim().toLowerCase();
  return getAllCatalogGames().filter((g) => g.creatorName.trim().toLowerCase() === lower);
}

// -----------------------------------------------------------------------------
// FAVORITES SYSTEM
// -----------------------------------------------------------------------------
export function getPlayerFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set(['obby', 'party']);
  } catch {
    return new Set(['obby', 'party']);
  }
}

export function isGameFavorite(gameId: string): boolean {
  return getPlayerFavorites().has(gameId);
}

export function toggleFavoriteGame(gameId: string): boolean {
  const favs = getPlayerFavorites();
  let nowFavorite = false;
  if (favs.has(gameId)) {
    favs.delete(gameId);
    nowFavorite = false;
  } else {
    favs.add(gameId);
    nowFavorite = true;
  }
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favs)));
  } catch {
    // ignore
  }
  notifyCatalogPreferences();
  return nowFavorite;
}

// -----------------------------------------------------------------------------
// POSITIVE (GOSTEI) & NEGATIVE (NÃO GOSTEI) RATINGS
// -----------------------------------------------------------------------------
export function getPlayerRatings(): Record<string, 'like' | 'dislike'> {
  try {
    const raw = localStorage.getItem(RATINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getGameRatingState(gameId: string): 'like' | 'dislike' | null {
  const ratings = getPlayerRatings();
  return ratings[gameId] || null;
}

export function setGameRating(gameId: string, rating: 'like' | 'dislike'): void {
  const ratings = getPlayerRatings();
  if (ratings[gameId] === rating) {
    delete ratings[gameId]; // toggle off
  } else {
    ratings[gameId] = rating;
  }
  try {
    localStorage.setItem(RATINGS_KEY, JSON.stringify(ratings));
  } catch {
    // ignore
  }
  notifyCatalogPreferences();
}

// -----------------------------------------------------------------------------
// GAMEPLAY SESSIONS & PERSONALIZED RECOMMENDATIONS
// -----------------------------------------------------------------------------
export function recordGameplaySession(gameId: string, durationSeconds: number = 60): void {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    const sessions: PlayerHistorySession[] = raw ? JSON.parse(raw) : [];
    sessions.unshift({
      gameId,
      playedAt: new Date().toISOString(),
      durationSeconds,
    });
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 40)));
    notifyCatalogPreferences();
  } catch {
    // ignore
  }
}

export function getPlayerSessions(): PlayerHistorySession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export interface RealGameProgress {
  hasStarted: boolean;
  progressPercent: number | null;
  progressLabel: string | null;
}

/**
 * Returns ONLY real, persisted progress for a game without inventing fake percentages.
 */
export function getRealGameProgress(
  gameId: string,
  obbyStage: number = 1,
  tycoonBanked: number = 0
): RealGameProgress {
  const sessions = getPlayerSessions();
  const hasSession = sessions.some((s) => s.gameId === gameId);

  if ((gameId === 'obby' || gameId === 'obby_extremo' || gameId === 'parkour_rush') && obbyStage > 1) {
    const pct = Math.min(100, Math.round((obbyStage / 20) * 100));
    return {
      hasStarted: true,
      progressPercent: pct,
      progressLabel: `Fase ${obbyStage}/20`,
    };
  }

  if (gameId === 'tycoon' && tycoonBanked > 0) {
    return {
      hasStarted: true,
      progressPercent: null,
      progressLabel: 'Ativo',
    };
  }

  if (hasSession) {
    return {
      hasStarted: true,
      progressPercent: null,
      progressLabel: 'Continuar',
    };
  }

  return {
    hasStarted: false,
    progressPercent: null,
    progressLabel: null,
  };
}

/**
 * Returns started games ordered by real session history, falling back to the
 * player's saved favorites/starter catalog only when no sessions exist yet.
 */
export function getContinuePlayingGames(obbyStage: number = 1): CatalogGame[] {
  const allGames = getAllCatalogGames();
  const sessions = getPlayerSessions();
  const seen = new Set<string>();
  const result: CatalogGame[] = [];

  sessions.forEach((s) => {
    if (!seen.has(s.gameId)) {
      const found = allGames.find((g) => g.id === s.gameId);
      if (found) {
        seen.add(found.id);
        result.push(found);
      }
    }
  });

  if (obbyStage > 1 && !seen.has('obby')) {
    const obbyGame = allGames.find((g) => g.id === 'obby');
    if (obbyGame) {
      seen.add('obby');
      result.unshift(obbyGame);
    }
  }

  if (result.length === 0) {
    const favorites = getPlayerFavorites();
    allGames.forEach((g) => {
      if (favorites.has(g.id) && !seen.has(g.id)) {
        seen.add(g.id);
        result.push(g);
      }
    });
  }

  const starterOrder = ['parkour_rush', 'corrida_maluca', 'zombie_zone', 'obby', 'splash', 'arena', 'tycoon'];
  starterOrder.forEach((id) => {
    if (!seen.has(id)) {
      const g = allGames.find((item) => item.id === id);
      if (g) {
        seen.add(id);
        result.push(g);
      }
    }
  });

  return result;
}

export function getTotalGamesPlayedCount(): number {
  const sessions = getPlayerSessions();
  if (sessions.length > 0) {
    const set = new Set(sessions.map((s) => s.gameId));
    return set.size;
  }
  return 3;
}

export function getPersonalizedRecommendations(): RecommendationSection | null {
  const sessions = getPlayerSessions();
  const allGames = getAllCatalogGames();

  if (sessions.length < 2) {
    return null;
  }

  const counts: Record<string, number> = {};
  sessions.forEach((s) => {
    counts[s.gameId] = (counts[s.gameId] || 0) + 1;
  });

  const topGameId = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const topGame = allGames.find((g) => g.id === topGameId);

  if (!topGame) return null;

  const relatedGames = allGames.filter((g) => {
    if (g.id === topGame.id) return false;
    const samePrimary = g.genre === topGame.genre;
    const sharedTag = g.secondaryGenres.some((t) => topGame.secondaryGenres.includes(t));
    return samePrimary || sharedTag;
  });

  const recommendedGames =
    relatedGames.length > 0
      ? relatedGames
      : allGames.filter((g) => g.id !== topGame.id).slice(0, 3);

  return {
    title: `PORQUE VOCÊ JOGOU ${topGame.title.toUpperCase()}`,
    reason: `Baseado no seu histórico de aventuras em ${topGame.genre}`,
    games: recommendedGames,
  };
}

// -----------------------------------------------------------------------------
// TOP 10 BRASIL & TOP 10 MUNDIAL RANKINGS
// -----------------------------------------------------------------------------
export interface RankedGame {
  rank: number;
  game: CatalogGame;
  score: number;
  region: 'BR' | 'GLOBAL';
}

export function getTop10Brasil(): RankedGame[] {
  const games = getAllCatalogGames();
  const scored = games
    .map((game) => ({
      game,
      score: Math.round(game.activePlayers * 1.8 + game.ratingAverage * 250 + game.totalPlays * 0.15),
      region: 'BR' as const,
    }))
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 10).map((item, idx) => ({
    rank: idx + 1,
    game: item.game,
    score: item.score,
    region: 'BR',
  }));
}

export function getTop10Mundial(): RankedGame[] {
  const games = getAllCatalogGames();
  const scored = games
    .map((game) => ({
      game,
      score: Math.round(game.activePlayers * 2.2 + game.ratingAverage * 300 + game.totalPlays * 0.25),
      region: 'GLOBAL' as const,
    }))
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 10).map((item, idx) => ({
    rank: idx + 1,
    game: item.game,
    score: item.score,
    region: 'GLOBAL',
  }));
}

// -----------------------------------------------------------------------------
// RECÉM-CHEGADOS (RECENTLY PUBLISHED GAMES)
// -----------------------------------------------------------------------------
export function getRecentlyPublishedGames(
  sortBy: 'recent' | 'popular' | 'rating' = 'recent'
): CatalogGame[] {
  const games = [...getAllCatalogGames()];

  if (sortBy === 'recent') {
    return games.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  } else if (sortBy === 'popular') {
    return games.sort((a, b) => b.activePlayers - a.activePlayers);
  } else {
    return games.sort((a, b) => b.ratingAverage - a.ratingAverage);
  }
}

// -----------------------------------------------------------------------------
// CREATOR COVER & GAMEPLAY CLIP UPDATE (FROM BLOCKBUILDERS STUDIO)
// -----------------------------------------------------------------------------
export function updateGamePromotionalMedia(
  gameId: string,
  media: { coverImage?: string; videoPreview?: string }
): void {
  try {
    const current = getCustomMediaMap();
    current[gameId] = {
      ...current[gameId],
      ...media,
    };
    localStorage.setItem(CUSTOM_MEDIA_KEY, JSON.stringify(current));
    notifyCatalogPreferences();
  } catch (error) {
    console.error('Failed to save promotional media:', error);
  }
}
