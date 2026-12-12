import React, { useState } from 'react';
import { Star, MessageSquare, Check, X, Sparkles } from 'lucide-react';
import { GameMode } from '../../types/game';
import { submitGameRating } from '../../firebase/ratingService';
import { soundEngine } from '../../audio/SoundEffects';

interface GameRatingModalProps {
  isOpen: boolean;
  gameMode: GameMode;
  gameTitle: string;
  sessionId: string;
  onClose: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poderia ser melhor 😕',
  2: 'Razoável 😐',
  3: 'Bom! 🙂',
  4: 'Muito Divertido! 😃',
  5: 'Obra de Arte! 🏆🔥',
};

export const GameRatingModal: React.FC<GameRatingModalProps> = ({
  isOpen,
  gameMode,
  gameTitle,
  sessionId,
  onClose,
}) => {
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [hoveredStars, setHoveredStars] = useState<number>(0);
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);

  if (!isOpen) return null;

  const currentDisplayStars = hoveredStars || selectedStars;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    soundEngine.playCoin();
    await submitGameRating(gameMode, sessionId, selectedStars, feedbackText);
    setIsSubmitting(false);
    setHasSubmitted(true);
    setTimeout(() => {
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none">
      <div className="w-full max-w-md bg-slate-900 border-2 border-slate-700/80 rounded-3xl shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden text-white flex flex-col font-sans">
        {/* Header with Title and Mode */}
        <div className="relative p-6 bg-gradient-to-b from-indigo-950/80 via-slate-900 to-slate-900 border-b border-slate-800 text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full cursor-pointer transition"
            title="Pular"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-2xl shadow-lg">
            ⭐
          </div>

          <span className="px-2.5 py-0.5 bg-slate-800 border border-slate-700 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-300 inline-block mb-1">
            Fim de Partida
          </span>

          <h3 className="text-xl font-black text-white">{gameTitle}</h3>
          <p className="text-sm font-bold text-slate-300 mt-2">
            Como você avalia este jogo?
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {hasSubmitted ? (
            <div className="py-8 text-center space-y-2 animate-fade-in">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-xl">
                <Check className="w-6 h-6" />
              </div>
              <h4 className="font-black text-base text-emerald-300">Obrigado pela Avaliação!</h4>
              <p className="text-xs text-slate-400">
                Seu feedback ajuda a melhorar a experiência para toda a comunidade.
              </p>
            </div>
          ) : (
            <>
              {/* Star Rating Selector */}
              <div className="flex flex-col items-center justify-center gap-2 py-2">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoveredStars(star)}
                      onMouseLeave={() => setHoveredStars(0)}
                      onClick={() => {
                        setSelectedStars(star);
                        soundEngine.playKick();
                      }}
                      className="p-1.5 cursor-pointer transition transform hover:scale-125 active:scale-95 focus:outline-none"
                    >
                      <Star
                        className={`w-9 h-9 transition-colors ${
                          star <= currentDisplayStars
                            ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.6)]'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <span className="text-xs font-bold text-amber-300/90 h-5">
                  {RATING_LABELS[currentDisplayStars] || 'Selecione sua nota'}
                </span>
              </div>

              {/* Optional Written Feedback */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                  <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                  <span>Comentário ou sugestão (opcional):</span>
                </label>
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="O que você mais gostou ou gostaria de ver adicionado na próxima atualização?"
                  maxLength={500}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700/80 rounded-2xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 transition resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  Pular
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="flex-1 py-2.5 px-4 bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 hover:from-amber-400 hover:to-red-400 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg transition active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Enviando...' : 'Enviar Avaliação'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
