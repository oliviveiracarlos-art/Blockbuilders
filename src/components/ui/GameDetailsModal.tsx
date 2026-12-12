import React, { useEffect, useState } from 'react';
import {
  X,
  Play,
  Heart,
  ThumbsUp,
  ThumbsDown,
  Star,
  Users,
  Calendar,
} from 'lucide-react';
import {
  CatalogGame,
  isGameFavorite,
  toggleFavoriteGame,
  getGameRatingState,
  setGameRating,
} from '../../firebase/gamesService';
import { GameModeAnimatedPreview } from './GameModeAnimatedPreview';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { isVerifiedOfficialCreator } from './OfficialBrandAssets';

interface GameDetailsModalProps {
  game: CatalogGame | null;
  isOpen: boolean;
  onClose: () => void;
  onPlay: (game: CatalogGame) => void;
  onOpenCreatorProfile?: (creatorName: string, creatorVerified?: boolean) => void;
}

export const GameDetailsModal: React.FC<GameDetailsModalProps> = ({
  game,
  isOpen,
  onClose,
  onPlay,
  onOpenCreatorProfile,
}) => {
  const [isFav, setIsFav] = useState(false);
  const [userRating, setUserRating] = useState<'like' | 'dislike' | null>(null);

  useEffect(() => {
    if (game) {
      setIsFav(isGameFavorite(game.id));
      setUserRating(getGameRatingState(game.id));
    }
  }, [game]);

  if (!isOpen || !game) return null;

  const isOfficial = isVerifiedOfficialCreator(game.creatorName, game.creatorVerified);

  const handleToggleFavorite = () => {
    const nowFav = toggleFavoriteGame(game.id);
    setIsFav(nowFav);
  };

  const handleRate = (rating: 'like' | 'dislike') => {
    setGameRating(game.id, rating);
    setUserRating(getGameRatingState(game.id));
  };

  const publishDateFormatted = new Date(game.publishedAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md select-none"
    >
      <div
        className="relative w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-white max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Media Area */}
        <div className="relative w-full h-52 sm:h-72 bg-slate-950 overflow-hidden">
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
            <img src={game.coverImage} alt={game.title} className="w-full h-full object-cover" />
          ) : (
            <GameModeAnimatedPreview mode={game.mode} className="w-full h-full" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-black/50" />

          <button
            onClick={onClose}
            aria-label="Fechar detalhes do jogo"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-slate-950/80 hover:bg-slate-900 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition border border-white/20 shadow-lg"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold mb-1">
                <span className="text-sky-300">{game.genre}</span>
                {game.isSponsored && (
                  <>
                    <span className="text-slate-400">·</span>
                    <span className="text-amber-300 font-black uppercase tracking-wide">
                      Patrocinado
                    </span>
                  </>
                )}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white drop-shadow-md">
                {game.title}
              </h2>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-left">
          {/* Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  onClose();
                  onPlay(game);
                }}
                className="flex items-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl cursor-pointer shadow-lg transition active:scale-95 text-xs uppercase tracking-wider"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Jogar Agora</span>
              </button>

              <button
                onClick={handleToggleFavorite}
                className={`flex items-center gap-1.5 px-3.5 py-3 rounded-xl border text-xs font-bold cursor-pointer transition ${
                  isFav
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span>{isFav ? 'Favoritado' : 'Favoritar'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleRate('like')}
                className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center gap-1 text-xs font-bold ${
                  userRating === 'like'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Gostei"
              >
                <ThumbsUp className="w-4 h-4" />
                <span className="hidden sm:inline">Gostei</span>
              </button>

              <button
                onClick={() => handleRate('dislike')}
                className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center gap-1 text-xs font-bold ${
                  userRating === 'dislike'
                    ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Não gostei"
              >
                <ThumbsDown className="w-4 h-4" />
                <span className="hidden sm:inline">Não gostei</span>
              </button>
            </div>
          </div>

          {/* Metadata Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold block">Avaliação</span>
              <div className="text-base font-black text-amber-400 flex items-center gap-1 mt-0.5 tabular-nums">
                <Star className="w-4 h-4 fill-amber-400" />
                <span>{game.ratingAverage.toFixed(1)}</span>
                <span className="text-[11px] text-slate-500 font-normal">({game.ratingCount})</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold block">Jogando agora</span>
              <div className="text-base font-black text-cyan-300 flex items-center gap-1 mt-0.5 tabular-nums">
                <Users className="w-4 h-4" />
                <span>{game.activePlayers.toLocaleString('pt-BR')}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold block">Partidas</span>
              <div className="text-base font-black text-emerald-400 mt-0.5 tabular-nums">
                {game.totalPlays.toLocaleString('pt-BR')}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenCreatorProfile?.(game.creatorName, isOfficial)}
              className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-sky-500/50 text-left cursor-pointer transition"
              title="Ver perfil público do criador"
            >
              <span className="text-[11px] text-slate-400 font-bold block">Criador</span>
              <div className="text-xs font-bold text-white flex items-center gap-1.5 mt-1 truncate">
                <span className="truncate hover:text-sky-300 transition">{game.creatorName}</span>
                {isOfficial && (
                  <CommunityCreatorBadge
                    size="sm"
                    verified={true}
                    creatorName={game.creatorName}
                    interactive={false}
                  />
                )}
              </div>
            </button>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Sobre o Jogo
            </h4>
            <p className="text-sm text-slate-200 leading-relaxed">{game.description}</p>
          </div>

          {/* Categories inline metadata */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="text-slate-400 font-semibold">Categorias:</span>
            <span className="text-sky-300 font-semibold">{game.genre}</span>
            {game.secondaryGenres.map((t) => (
              <React.Fragment key={t}>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>{t}</span>
              </React.Fragment>
            ))}
          </div>

          <div className="pt-2 text-xs text-slate-500 flex items-center gap-1.5 font-mono">
            <Calendar className="w-3.5 h-3.5" />
            <span>Publicado em {publishDateFormatted}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
