import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Video,
  Upload,
  Play,
  Square,
  Scissors,
  Check,
  AlertTriangle,
  Sparkles,
  Layers,
  Eye,
  RefreshCw,
  Save,
  Image as ImageIcon,
} from 'lucide-react';
import { updateGamePromotionalMedia, CatalogGame, getAllCatalogGames } from '../../firebase/gamesService';

interface GameCoverVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  getCanvasElement: () => HTMLCanvasElement | null;
  projectName: string;
  creatorName: string;
}

export const GameCoverVideoModal: React.FC<GameCoverVideoModalProps> = ({
  isOpen,
  onClose,
  getCanvasElement,
  projectName,
  creatorName,
}) => {
  const [activeTab, setActiveTab] = useState<'cover' | 'video' | 'preview'>('cover');
  const [targetGameId, setTargetGameId] = useState('sandbox');
  const [coverDataUrl, setCoverDataUrl] = useState<string | null>(null);
  const [videoDataUrl, setVideoDataUrl] = useState<string | null>(null);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedChunks, setRecordedChunks] = useState<Blob[]>([]);
  const [recordingError, setRecordingError] = useState<string | null>(null);

  // Trim & Thumbnail State
  const [trimStart, setTrimStart] = useState(0); // 0 to 100%
  const [trimEnd, setTrimEnd] = useState(100);
  const [previewMode, setPreviewMode] = useState<'standard' | 'expanded' | 'featured'>('standard');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPlayerRef = useRef<HTMLVideoElement>(null);

  const games = getAllCatalogGames();

  // Reset states on open
  useEffect(() => {
    if (isOpen) {
      setSaveSuccess(false);
      setRecordingError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // ---------------------------------------------------------------------------
  // 1. CAPTURE SCREENSHOT FROM 3D CANVAS
  // ---------------------------------------------------------------------------
  const handleCaptureScreenshot = () => {
    const canvas = getCanvasElement();
    if (!canvas) {
      setRecordingError('Canvas 3D indisponível para captura.');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      setCoverDataUrl(dataUrl);
      setRecordingError(null);
    } catch (err) {
      setRecordingError('Erro ao capturar tela do canvas 3D.');
    }
  };

  // ---------------------------------------------------------------------------
  // 2. UPLOAD CUSTOM COVER
  // ---------------------------------------------------------------------------
  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate format
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setRecordingError('Formato inválido! Envie uma imagem PNG, JPEG ou WEBP.');
      return;
    }

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setRecordingError('Arquivo muito grande! O tamanho máximo é 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverDataUrl(reader.result);
        setRecordingError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // ---------------------------------------------------------------------------
  // 3. RECORD REAL GAMEPLAY CLIP FROM CANVAS
  // ---------------------------------------------------------------------------
  const handleStartRecording = () => {
    const canvas = getCanvasElement();
    if (!canvas) {
      setRecordingError('Canvas do jogo indisponível para gravação.');
      return;
    }

    setRecordedChunks([]);
    setRecordingError(null);
    setRecordingSeconds(0);

    try {
      const stream = canvas.captureStream(30);
      const mimeTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
      const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

      const recorder = new MediaRecorder(stream, selectedMime ? { mimeType: selectedMime } : undefined);
      mediaRecorderRef.current = recorder;

      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: selectedMime || 'video/webm' });
        const videoUrl = URL.createObjectURL(blob);
        // Also convert to dataURL for persistent storage
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setVideoDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);
      setIsRecording(true);

      // 15 seconds max recording timer
      let secs = 0;
      timerIntervalRef.current = setInterval(() => {
        secs += 1;
        setRecordingSeconds(secs);
        if (secs >= 15) {
          handleStopRecording();
        }
      }, 1000);
    } catch (err) {
      setRecordingError('Seu navegador não suporta gravação direta de canvas.');
      setIsRecording(false);
    }
  };

  const handleStopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  // ---------------------------------------------------------------------------
  // 4. SELECT THUMBNAIL FROM VIDEO
  // ---------------------------------------------------------------------------
  const handleSelectThumbnailFromVideo = () => {
    const video = videoPlayerRef.current;
    if (!video) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frameUrl = canvas.toDataURL('image/png');
        setCoverDataUrl(frameUrl);
      }
    } catch {
      // fallback
    }
  };

  // ---------------------------------------------------------------------------
  // 5. SAVE MEDIA TO GAME CATALOG
  // ---------------------------------------------------------------------------
  const handleSaveToCatalog = () => {
    updateGamePromotionalMedia(targetGameId, {
      coverImage: coverDataUrl || undefined,
      videoPreview: videoDataUrl || undefined,
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-3xl bg-slate-900 border-2 border-slate-700/80 rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col text-white max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-400">
              <Video className="w-5 h-5" />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-black text-white tracking-tight leading-none">
                Capa e Vídeo do Jogo
              </h2>
              <span className="text-xs text-slate-400">
                Grave clipes reais de gameplay e crie capas profissionais
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition border border-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center px-6 pt-3 border-b border-slate-800 gap-2 bg-slate-950/50">
          <button
            onClick={() => setActiveTab('cover')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition ${
              activeTab === 'cover'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>1. Capa Oficial</span>
          </button>

          <button
            onClick={() => setActiveTab('video')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition ${
              activeTab === 'video'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>2. Clipe de Gameplay (8-15s)</span>
          </button>

          <button
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition ${
              activeTab === 'preview'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>3. Visualizar no Catálogo</span>
          </button>
        </div>

        {/* Error / Alert notification */}
        {recordingError && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span>{recordingError}</span>
          </div>
        )}

        {/* Success notification */}
        {saveSuccess && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 flex-shrink-0 text-emerald-400" />
            <span>Capa e vídeo salvos com sucesso no catálogo de jogos!</span>
          </div>
        )}

        {/* Body content */}
        <div className="p-6 overflow-y-auto space-y-5 text-left">
          {/* Target Game Selector */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                Jogo Destino no Catálogo
              </span>
              <span className="text-[11px] text-slate-400">
                A capa e o vídeo serão vinculados a este jogo
              </span>
            </div>
            <select
              value={targetGameId}
              onChange={(e) => setTargetGameId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-semibold focus:border-cyan-400 outline-none cursor-pointer"
            >
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.genre})
                </option>
              ))}
            </select>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* TAB 1: COVER CREATOR                                         */}
          {/* ------------------------------------------------------------- */}
          {activeTab === 'cover' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Left: Actions */}
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Método de Criação da Capa
                  </span>

                  {/* Capture from 3D Viewport */}
                  <button
                    onClick={handleCaptureScreenshot}
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-850 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-400/60 text-white cursor-pointer transition text-left group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Capturar Tela do 3D</div>
                      <div className="text-[11px] text-slate-400">
                        Tira uma foto em alta definição do seu projeto no Studio
                      </div>
                    </div>
                  </button>

                  {/* Upload Custom File */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-850 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-400/60 text-white cursor-pointer transition text-left group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Enviar Imagem do PC</div>
                      <div className="text-[11px] text-slate-400">
                        PNG, JPG ou WEBP (16:9 recomendado, máx. 5MB)
                      </div>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadFile}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Right: Cover Preview */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Pré-visualização da Capa
                  </span>
                  <div className="relative w-full aspect-video rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
                    {coverDataUrl ? (
                      <img
                        src={coverDataUrl}
                        alt="Capa do Jogo"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-slate-500 text-xs text-center p-4">
                        <ImageIcon className="w-8 h-8 text-slate-600" />
                        <span>Nenhuma capa capturada ainda.</span>
                        <span className="text-[10px]">
                          Clique em &quot;Capturar Tela do 3D&quot; para fotografar sua criação.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* TAB 2: GAMEPLAY CLIP RECORDER                                */}
          {/* ------------------------------------------------------------- */}
          {activeTab === 'video' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                    <Video className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Gravador Real de Gameplay</h3>
                    <p className="text-xs text-slate-400">
                      Grave de 8 a 15 segundos do seu jogo em movimento diretamente do canvas 3D.
                    </p>
                  </div>
                </div>

                {/* Record Button Controls */}
                <div className="flex items-center gap-3">
                  {isRecording ? (
                    <button
                      onClick={handleStopRecording}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider shadow-[0_0_20px_rgba(244,63,94,0.6)] cursor-pointer transition active:scale-95 animate-pulse"
                    >
                      <Square className="w-4 h-4 fill-white" />
                      <span>Parar ({recordingSeconds}s / 15s)</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleStartRecording}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 text-white text-xs font-black uppercase tracking-wider shadow-[0_0_20px_rgba(244,63,94,0.4)] cursor-pointer transition active:scale-95"
                    >
                      <Video className="w-4 h-4" />
                      <span>Iniciar Gravação</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Video Player & Clip Editing Controls */}
              {videoDataUrl && (
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Clipe Gravado (Pré-visualização em Loop)
                  </span>
                  <div className="relative w-full aspect-video rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden">
                    <video
                      ref={videoPlayerRef}
                      src={videoDataUrl}
                      controls
                      autoPlay
                      loop
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <button
                      onClick={handleSelectThumbnailFromVideo}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer transition"
                    >
                      <Camera className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Usar Frame Atual como Capa</span>
                    </button>

                    <button
                      onClick={() => setVideoDataUrl(null)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 font-semibold cursor-pointer transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Descartar e Gravar Outro</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* TAB 3: PREVIEW BEFORE PUBLISHING                             */}
          {/* ------------------------------------------------------------- */}
          {activeTab === 'preview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Simulação de Exibição no Catálogo
                </span>
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                  <button
                    onClick={() => setPreviewMode('standard')}
                    className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                      previewMode === 'standard' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Card Padrão
                  </button>
                  <button
                    onClick={() => setPreviewMode('expanded')}
                    className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                      previewMode === 'expanded' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Card Expandido
                  </button>
                  <button
                    onClick={() => setPreviewMode('featured')}
                    className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                      previewMode === 'featured' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Destaque da Semana
                  </button>
                </div>
              </div>

              {/* Render Selected Preview */}
              <div className="w-full flex items-center justify-center p-6 rounded-2xl bg-slate-950/80 border border-slate-800">
                {previewMode === 'standard' && (
                  <div className="w-64 h-40 rounded-2xl bg-slate-900 border border-slate-850 overflow-hidden relative shadow-2xl">
                    {coverDataUrl ? (
                      <img src={coverDataUrl} alt="Capa" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-slate-800 flex items-center justify-center text-slate-500 text-xs">
                        Sem capa configurada
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent flex flex-col justify-end p-3">
                      <span className="text-[10px] font-bold text-cyan-400 uppercase">Sandbox</span>
                      <h4 className="text-sm font-black text-white">{projectName}</h4>
                      <span className="text-[10px] text-slate-400">por {creatorName}</span>
                    </div>
                  </div>
                )}

                {previewMode === 'expanded' && (
                  <div className="w-72 rounded-2xl bg-slate-900 border-2 border-cyan-400/80 overflow-hidden shadow-2xl p-0 text-left">
                    <div className="w-full h-36 bg-slate-950 relative overflow-hidden">
                      {videoDataUrl ? (
                        <video
                          src={videoDataUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : coverDataUrl ? (
                        <img src={coverDataUrl} alt="Capa" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                          Sem clipe
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <h4 className="text-sm font-black text-white">{projectName}</h4>
                      <p className="text-[11px] text-slate-300 mt-1">
                        Cenário e construções criados no BlockBuilder Studio.
                      </p>
                    </div>
                  </div>
                )}

                {previewMode === 'featured' && (
                  <div className="w-full max-w-xl h-48 rounded-3xl bg-slate-900 border border-amber-500/50 overflow-hidden relative shadow-2xl flex flex-col justify-end p-5 text-left">
                    {videoDataUrl ? (
                      <video
                        src={videoDataUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="absolute inset-0 w-full h-full object-cover opacity-60"
                      />
                    ) : coverDataUrl ? (
                      <img
                        src={coverDataUrl}
                        alt="Capa"
                        className="absolute inset-0 w-full h-full object-cover opacity-60"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />
                    <div className="relative z-10">
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                        DESTAQUE DA SEMANA
                      </span>
                      <h3 className="text-2xl font-black text-white mt-1">{projectName}</h3>
                      <span className="text-xs text-slate-300">por {creatorName}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer with Save Action */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-400">
            {coverDataUrl && videoDataUrl
              ? '✓ Capa e clipe de vídeo prontos'
              : coverDataUrl
              ? '✓ Capa pronta (adicione um clipe de gameplay para melhor engajamento)'
              : 'Defina a capa ou clipe antes de salvar'}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs uppercase cursor-pointer transition"
            >
              Cancelar
            </button>

            <button
              onClick={handleSaveToCatalog}
              disabled={!coverDataUrl && !videoDataUrl}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-40 text-white font-black text-xs uppercase tracking-wider cursor-pointer shadow-lg transition active:scale-95"
            >
              <Save className="w-4 h-4" />
              <span>Salvar no Catálogo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
