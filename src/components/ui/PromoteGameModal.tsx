import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Megaphone,
  ShieldCheck,
  Sparkles,
  ImagePlus,
  RotateCcw,
  CheckCircle2,
  Play,
  Star,
} from 'lucide-react';
import { getAllCatalogGames } from '../../firebase/gamesService';
import { auth } from '../../firebase/config';
import {
  DEFAULT_FEATURED_COPY,
  FeaturedPromotion,
  PROMOTION_PLANS,
  PromotionPlan,
  clearLocalFeaturedPromotions,
  publishFeaturedPromotion,
} from '../../firebase/promotionsService';

interface PromoteGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  creatorName: string;
  activePromotion?: FeaturedPromotion | null;
  onPublished?: (promotion: FeaturedPromotion) => void;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 760;
        const maxH = 420;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Falha ao carregar imagem.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
    reader.readAsDataURL(file);
  });
}

export const PromoteGameModal: React.FC<PromoteGameModalProps> = ({
  isOpen,
  onClose,
  creatorName,
  activePromotion = null,
  onPublished,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const games = getAllCatalogGames();

  const [selectedGameId, setSelectedGameId] = useState(
    activePromotion?.gameId || 'obby_extremo'
  );
  const [badgeLabel, setBadgeLabel] = useState(
    activePromotion?.badgeLabel || DEFAULT_FEATURED_COPY.badgeLabel
  );
  const [headlineTop, setHeadlineTop] = useState(
    activePromotion?.headlineTop || DEFAULT_FEATURED_COPY.headlineTop
  );
  const [headlineAccent, setHeadlineAccent] = useState(
    activePromotion?.headlineAccent ?? DEFAULT_FEATURED_COPY.headlineAccent
  );
  const [subtitle, setSubtitle] = useState(
    activePromotion?.subtitle || DEFAULT_FEATURED_COPY.subtitle
  );
  const [customCover, setCustomCover] = useState<string | undefined>(
    activePromotion?.coverImage
  );
  const [selectedPlan, setSelectedPlan] = useState<PromotionPlan>(
    activePromotion?.plan || '1week'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    promotion: FeaturedPromotion;
    syncedToCloud: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSubmittedResult(null);
    setSelectedGameId(activePromotion?.gameId || 'obby_extremo');
    setBadgeLabel(activePromotion?.badgeLabel || DEFAULT_FEATURED_COPY.badgeLabel);
    setHeadlineTop(activePromotion?.headlineTop || DEFAULT_FEATURED_COPY.headlineTop);
    setHeadlineAccent(
      activePromotion?.headlineAccent ?? DEFAULT_FEATURED_COPY.headlineAccent
    );
    setSubtitle(activePromotion?.subtitle || DEFAULT_FEATURED_COPY.subtitle);
    setCustomCover(activePromotion?.coverImage);
    setSelectedPlan(activePromotion?.plan || '1week');
  }, [isOpen, activePromotion]);

  if (!isOpen) return null;

  const selectedGame = games.find((g) => g.id === selectedGameId) || games[0];
  const previewArt =
    customCover ||
    (selectedGame.id === 'obby_extremo' || !selectedGame.coverImage
      ? '/assets/home/banner_featured_chars.png'
      : selectedGame.coverImage);

  const handleSelectGame = (nextId: string) => {
    setSelectedGameId(nextId);
    const nextGame = games.find((g) => g.id === nextId);
    if (nextGame && !customCover) {
      // Offer helpful default headline/subtitle when switching to a specific game
      if (nextId === 'obby_extremo') {
        setHeadlineTop(DEFAULT_FEATURED_COPY.headlineTop);
        setHeadlineAccent(DEFAULT_FEATURED_COPY.headlineAccent);
        setSubtitle(DEFAULT_FEATURED_COPY.subtitle);
      } else {
        setHeadlineTop(nextGame.title);
        setHeadlineAccent('');
        setSubtitle(nextGame.tagline);
      }
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setCustomCover(compressed);
      setErrorMsg(null);
    } catch {
      setErrorMsg('Não foi possível processar a imagem enviada.');
    }
  };

  const handleCampaignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGame) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const currentUid = auth.currentUser?.uid || 'local_creator';
      const isUpdatingOwnCampaign =
        Boolean(activePromotion?.id) &&
        activePromotion?.gameId === selectedGame.id &&
        activePromotion?.creatorUserId === currentUid;

      const res = await publishFeaturedPromotion({
        id: isUpdatingOwnCampaign ? activePromotion?.id : undefined,
        startsAt: isUpdatingOwnCampaign ? activePromotion?.startsAt : undefined,
        gameId: selectedGame.id,
        gameTitle: selectedGame.title,
        gameMode: selectedGame.mode,
        badgeLabel: badgeLabel.trim() || 'Patrocinado · Destaque',
        headlineTop: headlineTop.trim() || selectedGame.title,
        headlineAccent: headlineAccent.trim(),
        subtitle: subtitle.trim() || selectedGame.tagline,
        coverImage: customCover || selectedGame.coverImage,
        plan: selectedPlan,
        creatorName: creatorName || 'Criador',
      });

      setSubmittedResult(res);
      onPublished?.(res.promotion);
    } catch (err) {
      console.error('Erro ao publicar destaque:', err);
      setErrorMsg('Erro ao publicar campanha no destaque. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreDefault = () => {
    clearLocalFeaturedPromotions();
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md select-none"
    >
      <div
        className="relative w-full max-w-xl max-h-[92vh] bg-slate-900 border-2 border-amber-400/60 rounded-3xl shadow-[0_25px_60px_rgba(245,158,11,0.28)] overflow-hidden flex flex-col text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-950/85 via-slate-900 to-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Megaphone className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-amber-300 tracking-tight leading-none">
                Editar Destaque da Semana
              </h2>
              <span className="text-xs text-slate-400">
                Espaço promocional pago para criadores divulgarem novos jogos
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor do destaque"
            className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition border border-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {submittedResult ? (
            <div className="flex flex-col items-center text-center py-5 gap-3">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-emerald-400">
                Destaque da Semana Publicado!
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed">
                O jogo <strong className="text-white">{submittedResult.promotion.gameTitle}</strong>{' '}
                já está ativo na área de Destaque da Semana da Home com a arte e os textos configurados.
              </p>
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 w-full text-xs text-slate-300">
                Selo:{' '}
                <span className="text-amber-300 font-bold">
                  {submittedResult.promotion.badgeLabel}
                </span>{' '}
                ·{' '}
                {submittedResult.syncedToCloud
                  ? 'Sincronizado na nuvem para todos os jogadores'
                  : 'Ativo neste dispositivo (faça login Google para sincronizar globalmente)'}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer transition"
              >
                Ver na Home
              </button>
            </div>
          ) : (
            <form onSubmit={handleCampaignSubmit} className="space-y-4 text-left">
              <div className="flex items-start gap-2 p-3 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 text-cyan-200 text-xs">
                <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                <span>
                  Personalize o jogo, títulos, descrição e capa da campanha paga exibida no banner principal de <strong>Destaque da Semana</strong>.
                </span>
              </div>

              {/* Live Banner Preview */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Pré-visualização do Banner
                </div>
                <div className="relative w-full h-32 rounded-2xl overflow-hidden border-2 border-sky-300/70 bg-blue-900 flex flex-col justify-between p-3">
                  <img
                    src={previewArt}
                    alt={selectedGame.title}
                    className="absolute inset-0 w-full h-full object-cover object-[78%_center]"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(6,58,154,0.92) 0%, rgba(7,68,176,0.72) 45%, rgba(8,82,204,0.08) 80%)',
                    }}
                  />
                  <div className="relative z-10 inline-flex items-center gap-1 pl-0.5 pr-2 py-0.5 rounded-full bg-[#062d7a]/90 border border-sky-300/75 w-fit">
                    <span className="w-4 h-4 rounded-full bg-amber-400 flex items-center justify-center">
                      <Star className="w-2.5 h-2.5 fill-white text-white" />
                    </span>
                    <span className="text-[10px] font-extrabold text-white">
                      {badgeLabel || DEFAULT_FEATURED_COPY.badgeLabel}
                    </span>
                  </div>
                  <div className="relative z-10 max-w-[65%]">
                    <div className="text-sm font-black text-white leading-none">
                      {headlineTop || DEFAULT_FEATURED_COPY.headlineTop}
                    </div>
                    {headlineAccent && (
                      <div className="text-xl font-black text-amber-300 leading-none">
                        {headlineAccent}
                      </div>
                    )}
                    <div className="text-[10px] text-white/90 line-clamp-1 mt-0.5">
                      {subtitle || DEFAULT_FEATURED_COPY.subtitle}
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                      <Play className="w-2.5 h-2.5 fill-white" /> Jogar
                    </span>
                  </div>
                </div>
              </div>

              {/* Game Selector & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1">
                    Jogo Promovido
                  </label>
                  <select
                    value={selectedGameId}
                    onChange={(e) => handleSelectGame(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-semibold focus:border-amber-400 outline-none cursor-pointer"
                  >
                    {games.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.genre})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1">
                    Selo do Destaque
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={badgeLabel}
                    onChange={(e) => setBadgeLabel(e.target.value)}
                    placeholder="Destaque da Semana"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-semibold focus:border-amber-400 outline-none"
                  />
                </div>
              </div>

              {/* Editable Headline Lines */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1">
                    Título (Linha 1)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={headlineTop}
                    onChange={(e) => setHeadlineTop(e.target.value)}
                    placeholder="Explore novos"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-semibold focus:border-amber-400 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1">
                    Destaque Amarelo (Linha 2)
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={headlineAccent}
                    onChange={(e) => setHeadlineAccent(e.target.value)}
                    placeholder="mundos!"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-semibold focus:border-amber-400 outline-none"
                  />
                </div>
              </div>

              {/* Editable Subtitle */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1">
                  Texto abaixo do Título
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Aventura, construção e diversão em um só lugar."
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-semibold focus:border-amber-400 outline-none"
                />
              </div>

              {/* Cover Art Upload */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1">
                  Arte de Fundo do Banner
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCover}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <ImagePlus className="w-4 h-4 text-sky-400" />
                    <span>Enviar Capa Personalizada</span>
                  </button>
                  {customCover && (
                    <button
                      type="button"
                      onClick={() => setCustomCover(undefined)}
                      className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      Usar Capa do Jogo
                    </button>
                  )}
                </div>
              </div>

              {/* Paid Plan Selector */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Período da Promoção Paga
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PROMOTION_PLANS.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlan(plan.id)}
                      className={`p-2.5 rounded-2xl border cursor-pointer text-center transition ${
                        selectedPlan === plan.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-black">{plan.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {plan.durationHint}
                      </div>
                      <div className="text-[10px] font-bold text-amber-400 mt-0.5">
                        {plan.priceCoins} Coins
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs">
                  {errorMsg}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                {activePromotion && (
                  <button
                    type="button"
                    onClick={handleRestoreDefault}
                    className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar Padrão</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-60 text-slate-950 font-black rounded-xl cursor-pointer shadow-lg transition active:scale-95 text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 fill-slate-950" />
                  <span>
                    {isSaving ? 'Publicando...' : 'Publicar no Destaque da Semana'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
