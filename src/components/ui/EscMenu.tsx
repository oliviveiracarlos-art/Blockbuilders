import React, { useState } from 'react';
import {
  X,
  RefreshCw,
  LogOut,
  Settings,
  HelpCircle,
  Monitor,
  Sliders,
  Volume2,
  Music,
  Sun,
  Moon,
  CloudRain,
  Sparkles,
  Camera,
  Eye,
  Video,
  Package,
  Cloud,
  Check,
  Lock,
  Unlock,
  Database,
  CheckCircle2,
  Layers,
  Home as HomeIcon,
} from 'lucide-react';
import { soundEngine } from '../../audio/SoundEffects';
import { CameraViewMode, GameMode, WeatherCondition } from '../../types/game';
import { ItemCategory, PlayerInventoryData } from '../../types/inventory';
import { CATALOG_ITEMS, DEFAULT_STARTER_ITEMS } from '../../firebase/inventoryService';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { OFFICIAL_BRAND_ASSETS } from './OfficialBrandAssets';

interface EscMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onResetCharacter: () => void;
  currentMode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onReturnToHome?: () => void;
  cameraMode?: CameraViewMode;
  onSetCameraMode?: (mode: CameraViewMode) => void;
  currentWeather?: WeatherCondition;
  isAutoWeather?: boolean;
  onSetWeather?: (weather: WeatherCondition) => void;
  onToggleAutoWeather?: () => void;
  inventory?: PlayerInventoryData;
  equippedToolId?: string | null;
  onSelectTool?: (toolId: string | null) => void;
  onCollectItem?: (itemId: string) => void;
  onSyncInventoryToFirebase?: () => Promise<boolean>;
  userEmail?: string | null;
}

export const EscMenu: React.FC<EscMenuProps> = ({
  isOpen,
  onClose,
  onResetCharacter,
  currentMode,
  onChangeMode,
  onReturnToHome,
  cameraMode = 'third_person',
  onSetCameraMode,
  currentWeather = 'day',
  isAutoWeather = true,
  onSetWeather,
  onToggleAutoWeather,
  inventory,
  equippedToolId,
  onSelectTool,
  onCollectItem,
  onSyncInventoryToFirebase,
  userEmail,
}) => {
  const [activeTab, setActiveTab] = useState<'main' | 'inventory' | 'settings' | 'controls'>('main');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory>('all');
  const [graphicsQuality, setGraphicsQuality] = useState(8);
  const [cameraSens, setCameraSens] = useState(5);
  const [musicVol, setMusicVol] = useState(Math.round(soundEngine.getMusicVolume() * 100));
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const collectedItemsList = inventory?.items || DEFAULT_STARTER_ITEMS;
  const totalCollected = collectedItemsList.length;
  const allCatalogList = Object.values(CATALOG_ITEMS);
  const totalCatalogCount = allCatalogList.length;

  const filteredItems = allCatalogList.filter((item) => {
    if (categoryFilter === 'all') return true;
    return item.category === categoryFilter;
  });

  const handleManualSync = async () => {
    if (!onSyncInventoryToFirebase) return;
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const ok = await onSyncInventoryToFirebase();
      soundEngine.playCoin();
      setSyncFeedback(ok ? 'Sincronizado com sucesso!' : 'Salvo no cache local.');
    } catch {
      setSyncFeedback('Erro ao sincronizar. Salvo em cache.');
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncFeedback(null), 3500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="w-full max-w-2xl max-h-[92vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-white flex flex-col">
        {/* Top Header with Roblox-inspired tabs */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-800 border-b border-slate-700 shrink-0">
          <div className="flex items-center gap-3 sm:gap-5 text-xs font-bold overflow-x-auto">
            <button
              onClick={() => setActiveTab('main')}
              className={`cursor-pointer transition pb-1 border-b-2 shrink-0 ${
                activeTab === 'main' ? 'border-red-500 text-white' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Principal
            </button>
            <button
              onClick={() => setActiveTab('inventory')}
              className={`flex items-center gap-1.5 cursor-pointer transition pb-1 border-b-2 shrink-0 ${
                activeTab === 'inventory' ? 'border-red-500 text-white' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-amber-400" />
              <span>Inventário</span>
              <span className="px-1.5 py-0.2 bg-red-600/80 text-white text-[10px] font-mono font-black rounded-full">
                {totalCollected}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`cursor-pointer transition pb-1 border-b-2 shrink-0 ${
                activeTab === 'settings' ? 'border-red-500 text-white' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Configurações
            </button>
            <button
              onClick={() => setActiveTab('controls')}
              className={`cursor-pointer transition pb-1 border-b-2 shrink-0 ${
                activeTab === 'controls' ? 'border-red-500 text-white' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Controles
            </button>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab 1: MAIN */}
        {activeTab === 'main' && (
          <div className="p-6 space-y-3.5">
            {/* Centered BLOCKBUILDERS Official Title & Logo Details */}
            <div className="flex flex-col items-center justify-center text-center pb-3 border-b border-slate-800">
              <div className="mb-2">
                <img
                  src={OFFICIAL_BRAND_ASSETS.logo}
                  alt="BLOCKBUILDERS"
                  className="h-16 w-auto object-contain mx-auto"
                />
              </div>

              <div className="flex items-center justify-center gap-2">
                <span className="text-lg font-black uppercase tracking-tight text-white">
                  BLOCKBUILDERS
                </span>
                <CommunityCreatorBadge
                  size="sm"
                  verified={true}
                  creatorName="BLOCKBUILDERS Studios"
                  interactive={true}
                />
              </div>

              <p className="text-xs text-slate-400 mt-1">
                Plataforma Oficial de Jogos & Estúdio 3D
              </p>
            </div>

            {/* Resume button */}
            <button
              onClick={onClose}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-sm shadow cursor-pointer transition active:scale-98"
            >
              Continuar Jogando
            </button>

            {/* Reset Character button */}
            <button
              onClick={() => {
                onResetCharacter();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 py-3 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-xl font-bold text-sm text-slate-200 cursor-pointer transition active:scale-98"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              <span>Resetar Personagem (Respawn)</span>
            </button>

            {/* Sair para o HOME */}
            {onReturnToHome && (
              <button
                onClick={() => {
                  onClose();
                  onReturnToHome();
                }}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white rounded-xl font-bold text-sm shadow-md cursor-pointer transition active:scale-98 border border-red-400/40 uppercase tracking-wide"
              >
                <HomeIcon className="w-4 h-4 text-white" />
                <span>Sair para o HOME</span>
              </button>
            )}

            {/* Switch Mode Grid */}
            <div className="pt-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Trocar de Experiência:
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { id: 'party', name: 'RUSH RUN (Party Royale)', icon: '🏃' },
                  { id: 'splash', name: 'Splash Arena', icon: '🎨' },
                  { id: 'zombie', name: 'Zombie Zone', icon: '🧟' },
                  { id: 'obby', name: 'Mega Obby 2026', icon: '🧗' },
                  { id: 'tycoon', name: 'Blox Tycoon', icon: '🏭' },
                  { id: 'arena', name: 'Battle Arena PVP', icon: '⚔️' },
                  { id: 'sandbox', name: 'BlockBuilder Studio', icon: '✨' },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      onChangeMode(m.id as GameMode);
                      onClose();
                    }}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border font-bold cursor-pointer transition ${
                      currentMode === m.id
                        ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                        : 'bg-slate-800 border-slate-700 hover:bg-slate-750 text-slate-300'
                    }`}
                  >
                    <span>{m.icon}</span>
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: INVENTORY & PERSISTENT TOOLS */}
        {activeTab === 'inventory' && (
          <div className="p-4 sm:p-5 flex flex-col h-full overflow-hidden space-y-3.5">
            {/* Header Status Card & Firebase Sync Info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 bg-slate-800/90 border border-slate-700/80 rounded-xl">
              <div>
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-amber-400" />
                  <span className="font-extrabold text-sm text-white">Mochila & Inventário Persistente</span>
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Firebase Nuvem
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {userEmail
                    ? `Vinculado à conta: ${userEmail} · Coleções salvas no Firestore.`
                    : 'Modo Convidado ativo · Sincronizado no Firestore e cache local.'}
                </p>
              </div>

              {/* Sync Actions */}
              <div className="flex items-center gap-2 self-start sm:self-auto">
                {syncFeedback && (
                  <span className="text-[11px] font-semibold text-emerald-300 animate-fade-in flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    {syncFeedback}
                  </span>
                )}
                {onSyncInventoryToFirebase && (
                  <button
                    onClick={handleManualSync}
                    disabled={isSyncing}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold cursor-pointer transition active:scale-95 shadow-sm"
                    title="Forçar sincronização de ferramentas com Firebase"
                  >
                    <Cloud className={`w-3.5 h-3.5 ${isSyncing ? 'animate-bounce' : ''}`} />
                    <span>{isSyncing ? 'Salvando...' : 'Salvar Nuvem'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold shrink-0">
              {[
                { id: 'all' as ItemCategory, label: 'Todos', count: allCatalogList.length },
                { id: 'tools' as ItemCategory, label: 'Ferramentas', count: allCatalogList.filter((i) => i.category === 'tools').length },
                { id: 'weapons' as ItemCategory, label: 'Armas', count: allCatalogList.filter((i) => i.category === 'weapons').length },
                { id: 'coils' as ItemCategory, label: 'Coils', count: allCatalogList.filter((i) => i.category === 'coils').length },
                { id: 'consumables' as ItemCategory, label: 'Consumíveis', count: allCatalogList.filter((i) => i.category === 'consumables').length },
                { id: 'collectibles' as ItemCategory, label: 'Colecionáveis', count: allCatalogList.filter((i) => i.category === 'collectibles').length },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition shrink-0 ${
                    categoryFilter === cat.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm'
                      : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:bg-slate-755'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="text-[10px] font-mono opacity-70">({cat.count})</span>
                </button>
              ))}
            </div>

            {/* Items Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto max-h-[46vh] pr-1.5">
              {filteredItems.map((item) => {
                const isCollected = collectedItemsList.includes(item.id);
                const isEquipped = equippedToolId === item.id;

                const rarityMeta = {
                  common: { label: 'Comum', color: 'text-slate-300 bg-slate-700/80 border-slate-600' },
                  uncommon: { label: 'Incomum', color: 'text-emerald-300 bg-emerald-950/60 border-emerald-600/50' },
                  rare: { label: 'Raro', color: 'text-sky-300 bg-sky-950/60 border-sky-500/50' },
                  epic: { label: 'Épico', color: 'text-purple-300 bg-purple-950/60 border-purple-500/50' },
                  legendary: { label: 'Lendário', color: 'text-amber-300 bg-amber-950/60 border-amber-500/50 shadow-[0_0_10px_rgba(245,158,11,0.25)]' },
                }[item.rarity];

                return (
                  <div
                    key={item.id}
                    className={`relative flex flex-col justify-between p-3 rounded-2xl border transition ${
                      isEquipped
                        ? 'bg-gradient-to-br from-sky-950/60 to-slate-900 border-sky-400 ring-2 ring-sky-400/60 shadow-[0_0_16px_rgba(56,189,248,0.25)]'
                        : isCollected
                        ? 'bg-slate-800/90 border-slate-700 hover:border-slate-500 shadow-sm'
                        : 'bg-slate-850/50 border-slate-800/80 opacity-75 hover:opacity-90'
                    }`}
                  >
                    <div>
                      {/* Top item badge row */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-inner border"
                            style={{
                              backgroundColor: `${item.color}25`,
                              borderColor: `${item.color}60`,
                            }}
                          >
                            <span>{item.icon}</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm text-white">{item.name}</span>
                              {isEquipped && (
                                <span className="px-1.5 py-0.2 bg-sky-500 text-slate-950 text-[9px] font-black rounded-md uppercase tracking-wider">
                                  Ativo
                                </span>
                              )}
                            </div>
                            <span
                              className={`inline-block px-1.5 py-0.2 text-[9px] font-bold rounded-md border uppercase tracking-wider ${rarityMeta.color}`}
                            >
                              {rarityMeta.label}
                            </span>
                          </div>
                        </div>

                        {/* Status Icon */}
                        <div>
                          {isCollected ? (
                            <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-950/40 border border-emerald-500/30 px-1.5 py-0.5 rounded-lg">
                              <Check className="w-3 h-3" />
                              <span className="hidden xs:inline">Obtido</span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-900/60 border border-slate-700 px-1.5 py-0.5 rounded-lg">
                              <Lock className="w-3 h-3 text-slate-500" />
                              <span className="hidden xs:inline">Bloqueado</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-slate-300 leading-snug mb-2">
                        {item.description}
                      </p>

                      {/* Stats & Source */}
                      <div className="space-y-1 mb-2.5 text-[10px]">
                        <div className="flex items-center gap-1 text-slate-400">
                          <span className="font-mono text-amber-300/90 bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-500/20">
                            {item.stats}
                          </span>
                        </div>
                        <div className="text-slate-400 text-[10px] flex items-center gap-1">
                          <span className="text-slate-500">Origem:</span>
                          <span className="text-slate-300">{item.source}</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Button */}
                    <div className="pt-2 border-t border-slate-750 flex items-center justify-between gap-2">
                      {isCollected ? (
                        item.isEquippable ? (
                          isEquipped ? (
                            <button
                              onClick={() => {
                                onSelectTool?.(null);
                                soundEngine.playKick();
                              }}
                              className="w-full py-1.5 px-3 bg-slate-700 hover:bg-slate-650 text-slate-200 border border-slate-600 rounded-xl font-bold text-xs cursor-pointer transition active:scale-98 flex items-center justify-center gap-1.5"
                            >
                              <span>Desequipar</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                onSelectTool?.(item.id);
                                soundEngine.playKick();
                              }}
                              className="w-full py-1.5 px-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold text-xs cursor-pointer transition active:scale-98 shadow flex items-center justify-center gap-1.5"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-sky-200" />
                              <span>Equipar Ferramenta</span>
                            </button>
                          )
                        ) : (
                          <div className="w-full py-1.5 px-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-center text-[11px] font-bold text-amber-300 flex items-center justify-center gap-1.5">
                            <span>🏆 Relíquia Desbloqueada</span>
                          </div>
                        )
                      ) : (
                        <div className="w-full flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400 italic">Item bloqueado</span>
                          {onCollectItem && (
                            <button
                              onClick={() => {
                                onCollectItem(item.id);
                                soundEngine.playCoin();
                              }}
                              className="py-1 px-2.5 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 text-emerald-300 rounded-lg text-[10px] font-bold cursor-pointer transition active:scale-95 flex items-center gap-1"
                              title="Coletar e salvar agora no Firebase"
                            >
                              <Unlock className="w-3 h-3 text-emerald-300" />
                              <span>Resgatar / Testar</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inventory Footer Summary */}
            <div className="p-3 bg-slate-800/80 border border-slate-700/80 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Progresso da Coleção:</span>
                <span className="font-mono font-extrabold text-amber-400">
                  {totalCollected} / {totalCatalogCount} ({Math.round((totalCollected / totalCatalogCount) * 100)}%)
                </span>
              </div>
              <div className="w-full sm:w-48 h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300 rounded-full"
                  style={{ width: `${(totalCollected / totalCatalogCount) * 100}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: SETTINGS */}
        {activeTab === 'settings' && (
          <div className="p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 bg-slate-800 rounded-xl">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-400" />
                <span className="font-bold">Qualidade Gráfica: {graphicsQuality}/10</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={graphicsQuality}
                onChange={(e) => setGraphicsQuality(Number(e.target.value))}
                className="w-32 accent-sky-500 cursor-pointer"
              />
            </div>

            {/* Camera View Mode Settings */}
            <div className="p-3.5 bg-slate-800 rounded-xl space-y-2 border border-slate-700/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-sky-400" />
                  <span className="font-bold text-white">Modo de Câmera & Imersão</span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">[Tecla V]</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    id: 'third_person' as CameraViewMode,
                    label: '3ª Pessoa',
                    icon: <Camera className="w-4 h-4" />,
                    desc: 'Seguir personagem',
                  },
                  {
                    id: 'first_person' as CameraViewMode,
                    label: '1ª Pessoa',
                    icon: <Eye className="w-4 h-4" />,
                    desc: 'Imersão direta',
                  },
                  {
                    id: 'cinematic' as CameraViewMode,
                    label: 'Cinemática',
                    icon: <Video className="w-4 h-4" />,
                    desc: 'Órbita panorâmica',
                  },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onSetCameraMode?.(c.id)}
                    className={`flex flex-col items-center p-2 rounded-xl border text-center cursor-pointer transition ${
                      cameraMode === c.id
                        ? 'bg-sky-600/30 border-sky-400 text-white shadow-sm ring-1 ring-sky-400/50'
                        : 'bg-slate-750 border-slate-700 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="mb-0.5">{c.icon}</span>
                    <span className="font-bold text-[11px]">{c.label}</span>
                    <span className="text-[9px] text-slate-400 mt-0.5">{c.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-800 rounded-xl">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-purple-400" />
                <span className="font-bold">Sensibilidade da Câmera: {cameraSens}</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={cameraSens}
                onChange={(e) => setCameraSens(Number(e.target.value))}
                className="w-32 accent-purple-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-800 rounded-xl">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-amber-400" />
                <div>
                  <span className="font-bold block">Música de Fundo (BGM): {musicVol}%</span>
                  <span className="text-[10px] text-slate-400">
                    Trilha: {currentMode === 'obby' ? '🏃 Mega Obby Arcade' : currentMode === 'arena' ? '⚔️ Combat Cyberpunk' : currentMode === 'sandbox' ? '🛠️ Ambient Studio' : '💰 Blox Tycoon'}
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={musicVol}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMusicVol(val);
                  soundEngine.setMusicVolume(val / 100);
                }}
                className="w-32 accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="p-3 bg-slate-800 rounded-xl space-y-1 text-slate-300">
              <div className="font-bold text-white mb-1">Áudio & Trilha Sonora</div>
              <div className="text-[11px] text-slate-300">
                ✨ Transição dinâmica de áudio: Ao alternar entre Obby, Arena e Sandbox, as músicas realizam cross-fade suave em tempo real!
              </div>
            </div>

            {/* Weather & Dynamic Skybox Settings */}
            <div className="p-3.5 bg-slate-800 rounded-xl space-y-2.5 border border-slate-700/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  <span className="font-bold text-white">Clima & Atmosfera 3D</span>
                </div>
                {onToggleAutoWeather && (
                  <button
                    onClick={onToggleAutoWeather}
                    className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                      isAutoWeather
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                        : 'bg-slate-700 text-slate-400 border border-slate-600'
                    }`}
                    title="Alternar ciclo automático de tempo"
                  >
                    {isAutoWeather ? '🔄 Ciclo Auto: LIGADO' : '⏸️ Ciclo Auto: PAUSADO'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'day' as WeatherCondition, label: 'Ensolarado', icon: '☀️', desc: 'Céu azul e sol' },
                  { id: 'rainy' as WeatherCondition, label: 'Chuva & Raios', icon: '🌧️', desc: 'Neblina e trovões' },
                  { id: 'night' as WeatherCondition, label: 'Noite', icon: '🌙', desc: 'Lua e estrelas' },
                ].map((w) => (
                  <button
                    key={w.id}
                    onClick={() => onSetWeather?.(w.id)}
                    className={`flex flex-col items-center p-2 rounded-xl border text-center cursor-pointer transition ${
                      currentWeather === w.id
                        ? 'bg-sky-600/30 border-sky-400 text-white shadow-sm'
                        : 'bg-slate-750 border-slate-700 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="text-xl mb-0.5">{w.icon}</span>
                    <span className="font-bold text-[11px]">{w.label}</span>
                    <span className="text-[9px] text-slate-400 mt-0.5">{w.desc}</span>
                  </button>
                ))}
              </div>

              <div className="text-[10px] text-slate-400 leading-tight">
                ☀️ <strong>Sky Dome Procedural</strong>: Ciclo contínuo de dia, noite com estrelas cintilantes e tempestade com partículas de chuva, relâmpagos e trovões procedurais.
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: CONTROLS */}
        {activeTab === 'controls' && (
          <div className="p-6 space-y-2.5 text-xs text-slate-300">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">W, A, S, D / Setas</span>
                Mover Personagem
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Barra de Espaço</span>
                Pular
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Botão Direito (Segurar)</span>
                Girar Visão da Câmera
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Scroll do Mouse</span>
                Zoom / Primeira Pessoa
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Tecla V</span>
                Alternar Câmera (3ª Pessoa / 1ª Pessoa / Cinemática)
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Teclas 1 a 6</span>
                Equipar Ferramentas da Mochila
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Tecla F (Sandbox)</span>
                Ativar / Desativar Voo Livre
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Tecla C</span>
                Abrir Janela de Chat
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Tecla Q</span>
                Missões Diárias & Recompensas
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Tecla G</span>
                Amigos, Status Online & Sessões
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Tecla K</span>
                Alternar Clima (Dia / Chuva / Noite)
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">/day, /night, /rain</span>
                Comandos de Clima no Chat
              </div>
              <div className="p-2.5 bg-slate-800 rounded-lg">
                <span className="font-bold text-white block">Esc / Logo</span>
                Menu de Pausa
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
