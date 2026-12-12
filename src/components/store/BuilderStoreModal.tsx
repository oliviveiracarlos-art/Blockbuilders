/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  SkinDefinition,
  SkinRarity,
  SkinCategory,
  SurpriseBoxType,
} from '../../types/store';
import { AvatarConfig } from '../../types/game';
import {
  INITIAL_SKINS_CATALOG,
  SURPRISE_BOXES,
  SEASONAL_COLLECTIONS,
  CREATOR_APPROVED_SKINS,
  getOwnedSkinIds,
  saveOwnedSkinIds,
  getEquippedSkinId,
  setEquippedSkinId,
  purchaseSkin,
  getCollectionProgress,
  findSkinById,
} from '../../services/storeService';
import { SkinShowroom3D } from './SkinShowroom3D';
import { SurpriseBoxModal } from './SurpriseBoxModal';
import { CreatorSubmissionModal } from './CreatorSubmissionModal';
import { soundEngine } from '../../audio/SoundEffects';
import {
  OFFICIAL_CHARACTERS,
  OfficialCharacter,
  applyOfficialCharacterToConfig,
  getOfficialCharacterById,
  saveOfficialCharacterId,
} from '../../data/officialCharacters';

interface BuilderStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerCoins: number;
  onUpdateCoins: (newCoins: number) => void;
  avatarConfig: AvatarConfig;
  onSaveAvatarConfig: (newConfig: AvatarConfig) => void;
  userId?: string;
  creatorName?: string;
}

type StoreTab =
  | 'all'
  | 'officials'
  | 'popular'
  | 'boxes'
  | 'seasonal'
  | 'creators'
  | 'inventory'
  | 'customize';

export const BuilderStoreModal: React.FC<BuilderStoreModalProps> = ({
  isOpen,
  onClose,
  playerCoins,
  onUpdateCoins,
  avatarConfig,
  onSaveAvatarConfig,
  userId,
  creatorName = 'Jogador',
}) => {
  // Navigation & Filter States
  const [activeTab, setActiveTab] = useState<StoreTab>('all');
  const [selectedRarity, setSelectedRarity] = useState<SkinRarity | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Skin for Showroom Preview & Purchase (null = official Climbie base model)
  const [selectedSkinId, setSelectedSkinId] = useState<string | null>(null);

  // Owned & Equipped tracking
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);

  // Modals
  const [isBoxModalOpen, setIsBoxModalOpen] = useState(false);
  const [selectedBoxType, setSelectedBoxType] = useState<SurpriseBoxType>('basic');
  const [isCreatorModalOpen, setIsCreatorModalOpen] = useState(false);

  // Notifications
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Load initial inventory and equipped skin on open
  useEffect(() => {
    if (isOpen) {
      const owned = getOwnedSkinIds();
      setOwnedIds(owned);
      const equipped = avatarConfig.equippedSkinId || getEquippedSkinId();
      setEquippedId(equipped);
      if (equipped && findSkinById(equipped)) {
        setSelectedSkinId(equipped);
      } else {
        setSelectedSkinId(null);
      }
    }
  }, [isOpen, avatarConfig.equippedSkinId]);

  // Dismiss notification automatically
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Catalog items computed based on active tab and filters
  const currentCatalog = useMemo(() => {
    let list: SkinDefinition[] = [];

    switch (activeTab) {
      case 'all':
        list = INITIAL_SKINS_CATALOG;
        break;
      case 'popular':
        list = INITIAL_SKINS_CATALOG.filter((s) => s.isPopular);
        break;
      case 'seasonal':
        list = SEASONAL_COLLECTIONS.flatMap((col) => col.skins);
        break;
      case 'creators':
        list = CREATOR_APPROVED_SKINS;
        break;
      case 'inventory':
        list = [
          ...INITIAL_SKINS_CATALOG,
          ...SEASONAL_COLLECTIONS.flatMap((c) => c.skins),
          ...CREATOR_APPROVED_SKINS,
        ].filter((s) => ownedIds.includes(s.id));
        break;
      default:
        list = INITIAL_SKINS_CATALOG;
        break;
    }

    // Apply rarity filter
    if (selectedRarity !== 'all') {
      list = list.filter((s) => s.rarity === selectedRarity);
    }

    // Apply search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.tagline.toLowerCase().includes(q)
      );
    }

    return list;
  }, [activeTab, selectedRarity, searchQuery, ownedIds]);

  // Selected skin details (null when previewing one of the 7 official BLOCKBUILDERS models)
  const selectedSkin = useMemo(() => {
    return selectedSkinId ? findSkinById(selectedSkinId) || null : null;
  }, [selectedSkinId]);

  const activeOfficialChar = useMemo(() => {
    return getOfficialCharacterById(avatarConfig.officialCharacterId);
  }, [avatarConfig.officialCharacterId]);

  // Collection progress metric
  const progress = useMemo(() => {
    return getCollectionProgress();
  }, [ownedIds]);

  if (!isOpen) return null;

  // Handlers
  const handlePurchase = (skin: SkinDefinition) => {
    soundEngine.playCoin();
    const result = purchaseSkin(skin.id, playerCoins, userId);

    if (result.success) {
      onUpdateCoins(result.newCoins);
      const updatedOwned = getOwnedSkinIds();
      setOwnedIds(updatedOwned);
      setNotification({
        type: 'success',
        message: `Parabéns! Você desbloqueou o traje "${skin.name}"!`,
      });
      // Automatically equip the freshly purchased skin
      handleEquip(skin.id);
    } else {
      soundEngine.playOof();
      setNotification({
        type: 'error',
        message: result.error || 'Não foi possível concluir a compra.',
      });
    }
  };

  const handleEquip = (skinId: string) => {
    soundEngine.playCoin();
    setEquippedSkinId(skinId);
    setEquippedId(skinId);
    const updatedConfig: AvatarConfig = {
      ...avatarConfig,
      equippedSkinId: skinId,
    };
    onSaveAvatarConfig(updatedConfig);
    setNotification({
      type: 'success',
      message: `Traje equipado com sucesso!`,
    });
  };

  const handleUnequip = () => {
    soundEngine.playCoin();
    setEquippedSkinId(null);
    setEquippedId(null);
    setSelectedSkinId(null);
    const updatedConfig: AvatarConfig = {
      ...avatarConfig,
      equippedSkinId: null,
    };
    onSaveAvatarConfig(updatedConfig);
    setNotification({
      type: 'success',
      message: `Traje desequipado. Exibindo o modelo oficial ${activeOfficialChar.shortName}!`,
    });
  };

  const handleSelectOfficialModel = (char: OfficialCharacter) => {
    soundEngine.playCoin();
    saveOfficialCharacterId(char.id);
    setEquippedSkinId(null);
    setEquippedId(null);
    setSelectedSkinId(null);
    const nextConfig = applyOfficialCharacterToConfig(avatarConfig, char.id);
    onSaveAvatarConfig(nextConfig);
    setNotification({
      type: 'success',
      message: `Personagem oficial ${char.name} equipado!`,
    });
  };

  const handleOpenBoxModal = (type: SurpriseBoxType) => {
    setSelectedBoxType(type);
    setIsBoxModalOpen(true);
  };

  // Helper colors for rarities
  const getRarityBadge = (rarity: SkinRarity) => {
    switch (rarity) {
      case 'common':
        return { label: 'Comum', bg: 'bg-slate-600/30 text-slate-300 border-slate-500/50' };
      case 'rare':
        return { label: 'Rara', bg: 'bg-blue-500/20 text-blue-400 border-blue-400/50' };
      case 'epic':
        return { label: 'Épica', bg: 'bg-purple-500/20 text-purple-300 border-purple-400/50' };
      case 'legendary':
        return { label: 'Lendária', bg: 'bg-amber-500/20 text-amber-300 border-amber-400/50' };
      case 'mythic':
        return { label: 'Mítica', bg: 'bg-rose-500/20 text-rose-300 border-rose-400/50' };
    }
  };

  const isSelectedOwned = selectedSkin ? ownedIds.includes(selectedSkin.id) : true;
  const isSelectedEquipped = selectedSkin ? equippedId === selectedSkin.id : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-xl animate-fadeIn select-none">
      <div className="relative w-full max-w-7xl h-[94vh] bg-gradient-to-b from-slate-900 via-indigo-950/70 to-slate-950 border-2 border-indigo-500/40 rounded-3xl shadow-[0_0_50px_rgba(79,70,229,0.25)] flex flex-col overflow-hidden">
        
        {/* =========================================================================
            HEADER BAR: LOGO, BALANCE, PROGRESS, CLOSE
            ========================================================================= */}
        <div className="px-6 py-4 bg-slate-900/90 border-b border-indigo-500/30 flex flex-wrap items-center justify-between gap-4 z-20">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-indigo-600 to-purple-600 p-0.5 shadow-[0_0_15px_rgba(234,179,8,0.5)] flex items-center justify-center">
              <span className="text-2xl">🛍️</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white font-mono uppercase tracking-wider drop-shadow-md">
                  BuilderStore
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-sm">
                  OFICIAL
                </span>
              </div>
              <p className="text-xs text-indigo-300/80 font-medium">
                Loja Oficial de Cosméticos 3D & Avatares BLOCKBUILDERS
              </p>
            </div>
          </div>

          {/* Center Info: Collection Progress */}
          <div className="hidden lg:flex items-center gap-3 px-4 py-2 rounded-2xl bg-indigo-950/60 border border-indigo-500/30">
            <span className="text-lg">🏆</span>
            <div className="text-left">
              <div className="flex items-center justify-between gap-4 text-xs font-bold text-indigo-200">
                <span>Coleção Inicial:</span>
                <span className="text-amber-400 font-mono">
                  {progress.owned} de {progress.total} ({progress.percentage}%)
                </span>
              </div>
              <div className="w-40 h-2 bg-slate-800 rounded-full mt-1 overflow-hidden border border-indigo-500/30">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right: Coins Balance & Close */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-500/20 to-yellow-500/10 border border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              <span className="text-xl animate-bounce">🪙</span>
              <div className="text-right">
                <span className="text-[10px] block font-bold text-amber-300 uppercase tracking-wider leading-none">
                  Moedas
                </span>
                <span className="text-lg font-black text-amber-400 font-mono leading-tight">
                  {playerCoins.toLocaleString('pt-BR')}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-10 h-10 rounded-2xl bg-slate-800/80 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center transition-all duration-200 font-black text-lg border border-slate-700"
              title="Fechar Loja"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Notification Toast */}
        {notification && (
          <div
            className={`absolute top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 text-sm font-bold backdrop-blur-md animate-scaleUp ${
              notification.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200 shadow-emerald-500/30'
                : 'bg-rose-950/90 border-rose-500 text-rose-200 shadow-rose-500/30'
            }`}
          >
            <span>{notification.type === 'success' ? '🎉' : '⚠️'}</span>
            <span>{notification.message}</span>
          </div>
        )}

        {/* =========================================================================
            MAIN CONTENT AREA: SPLIT LAYOUT (SHOWROOM 3D ON LEFT, CATALOG ON RIGHT)
            ========================================================================= */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* =====================================================================
              LEFT COLUMN: 3D REAL-TIME INTERACTIVE SKIN SHOWROOM (WIDTH: ~42%)
              ===================================================================== */}
          <div className="w-full md:w-[420px] lg:w-[460px] xl:w-[500px] flex-shrink-0 flex flex-col border-b md:border-b-0 md:border-r border-indigo-500/30 bg-gradient-to-b from-slate-950 via-indigo-950/40 to-slate-950 overflow-hidden relative">
            
            {/* 7 Official BLOCKBUILDERS Character Models Bar */}
            <div className="px-3 py-2 bg-slate-900/95 border-b border-indigo-500/30 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                  Personagens Oficiais (7):
                </span>
                <span className="text-[10px] text-slate-400 font-semibold">
                  Toque para visualizar em 3D
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
                {OFFICIAL_CHARACTERS.map((char) => {
                  const isActiveBase = activeOfficialChar.id === char.id && !selectedSkin;
                  return (
                    <button
                      key={char.id}
                      onClick={() => handleSelectOfficialModel(char)}
                      title={`${char.name} — ${char.outfitSummary}`}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[10px] font-black transition cursor-pointer shrink-0 ${
                        isActiveBase
                          ? 'bg-indigo-600/60 text-white shadow-md'
                          : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-sky-400/60 hover:text-white'
                      }`}
                      style={{
                        borderColor: isActiveBase ? char.accentColor : undefined,
                      }}
                    >
                      <img
                        src={char.avatarImage}
                        alt={char.shortName}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                      <span>{char.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3D Canvas Viewport */}
            <div className="relative flex-1 min-h-[310px] md:min-h-0 bg-slate-950/60 overflow-hidden">
              <SkinShowroom3D
                skinId={selectedSkin?.id || null}
                avatarConfig={avatarConfig}
                className="w-full h-full"
              />
            </div>

            {/* Selected Skin or Official Character Detail Panel & Buy/Equip Actions */}
            {selectedSkin ? (
              <div className="p-4 bg-slate-900/95 border-t border-indigo-500/30 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-white font-mono uppercase tracking-wide">
                        {selectedSkin.name}
                      </h3>
                      {selectedSkin.creatorVerified && (
                        <img
                          src="/assets/aistudio/file_0000000086a8820ea8f98eea3c788ae5_0011ea73.png"
                          alt="Selo Criador Oficial BLOCK BUILDERS"
                          className="w-6 h-6 object-contain shrink-0"
                          title="Criador Oficial BLOCKBUILDERS"
                        />
                      )}
                    </div>
                    <p className="text-xs text-amber-400/90 font-medium">
                      {selectedSkin.tagline}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                      getRarityBadge(selectedSkin.rarity).bg
                    }`}
                  >
                    {getRarityBadge(selectedSkin.rarity).label}
                  </span>
                </div>

                <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-2">
                  {selectedSkin.description}
                </p>

                {/* Action Buttons */}
                <div className="pt-1 flex items-center gap-3">
                  {isSelectedOwned ? (
                    isSelectedEquipped ? (
                      <div className="flex-1 flex gap-2">
                        <div className="flex-1 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-black text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2">
                          <span>✓</span>
                          <span>TRAJE EM USO</span>
                        </div>
                        <button
                          onClick={handleUnequip}
                          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700 cursor-pointer"
                          title="Remover traje e voltar ao personagem oficial BLOCKBUILDERS"
                        >
                          Desequipar
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleEquip(selectedSkin.id)}
                        className="flex-1 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-400 hover:to-blue-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-500/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <span>⚡</span>
                        <span>EQUIPAR NO PERSONAGEM</span>
                      </button>
                    )
                  ) : (
                    <button
                      onClick={() => handlePurchase(selectedSkin)}
                      disabled={playerCoins < selectedSkin.price}
                      className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-lg ${
                        playerCoins >= selectedSkin.price
                          ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-slate-950 shadow-amber-500/30 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <span>🪙</span>
                      <span>
                        COMPRAR POR {selectedSkin.price.toLocaleString('pt-BR')} MOEDAS
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-900/95 border-t border-indigo-500/30 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-black text-white font-mono uppercase tracking-wide">
                      {activeOfficialChar.name}
                    </h3>
                    <p className="text-xs text-sky-300 font-semibold">
                      {activeOfficialChar.roleTitle} • {activeOfficialChar.outfitSummary}
                    </p>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-white shadow"
                    style={{ backgroundColor: activeOfficialChar.accentColor }}
                  >
                    OFICIAL
                  </span>
                </div>

                <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-2">
                  {activeOfficialChar.description}
                </p>

                <div className="py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-black text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2">
                  <span>✓</span>
                  <span>MODELO OFICIAL ATIVO NA GAMEPLAY</span>
                </div>
              </div>
            )}
          </div>

          {/* =====================================================================
              RIGHT COLUMN: STORE BROWSER, TABS, SEARCH, FILTERS & CARDS
              ===================================================================== */}
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-900/40">
            
            {/* Store Navigation Tabs */}
            <div className="p-3 bg-slate-950/40 border-b border-indigo-500/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1 sm:pb-0">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  🌟 Tudo
                </button>
                <button
                  onClick={() => setActiveTab('officials')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider cursor-pointer ${
                    activeTab === 'officials'
                      ? 'bg-sky-500 text-white shadow-md'
                      : 'bg-slate-800/60 text-sky-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  ⭐ Personagens Oficiais (7)
                </button>
                <button
                  onClick={() => setActiveTab('popular')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider cursor-pointer ${
                    activeTab === 'popular'
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  🔥 Populares
                </button>
                <button
                  onClick={() => setActiveTab('boxes')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider ${
                    activeTab === 'boxes'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  🎁 Caixas Surpresa
                </button>
                <button
                  onClick={() => setActiveTab('seasonal')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider ${
                    activeTab === 'seasonal'
                      ? 'bg-cyan-600 text-white shadow-md'
                      : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  ❄️ Sazonais
                </button>
                <button
                  onClick={() => setActiveTab('creators')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider ${
                    activeTab === 'creators'
                      ? 'bg-rose-600 text-white shadow-md'
                      : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  🎨 Criadores
                </button>
                <button
                  onClick={() => setActiveTab('inventory')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap uppercase tracking-wider ${
                    activeTab === 'inventory'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  🎒 Meu Inventário ({ownedIds.length})
                </button>
              </div>

              {/* Creator Submission CTA */}
              <button
                onClick={() => setIsCreatorModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-500/20 hover:from-amber-500/30 hover:to-yellow-500/30 border border-amber-500/40 text-amber-300 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
              >
                <span>✨</span>
                <span>Enviar Skin</span>
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="px-4 py-2.5 bg-slate-900/50 border-b border-indigo-500/10 flex flex-wrap items-center justify-between gap-3">
              {/* Rarity Filter Pills */}
              <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                  Raridade:
                </span>
                <button
                  onClick={() => setSelectedRarity('all')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedRarity === 'all'
                      ? 'bg-slate-700 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:text-white'
                  }`}
                >
                  Todas
                </button>
                <button
                  onClick={() => setSelectedRarity('common')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedRarity === 'common'
                      ? 'bg-slate-600 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:text-white'
                  }`}
                >
                  Comum (500)
                </button>
                <button
                  onClick={() => setSelectedRarity('rare')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedRarity === 'rare'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:text-blue-300'
                  }`}
                >
                  Rara (1.200)
                </button>
                <button
                  onClick={() => setSelectedRarity('epic')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedRarity === 'epic'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:text-purple-300'
                  }`}
                >
                  Épica (2.500)
                </button>
                <button
                  onClick={() => setSelectedRarity('legendary')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedRarity === 'legendary'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:text-amber-300'
                  }`}
                >
                  Lendária (5.000)
                </button>
                <button
                  onClick={() => setSelectedRarity('mythic')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedRarity === 'mythic'
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:text-rose-300'
                  }`}
                >
                  Mítica (9.000)
                </button>
              </div>

              {/* Search input */}
              <div className="relative min-w-[180px] max-w-xs">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar skins..."
                  className="w-full pl-8 pr-7 py-1 rounded-xl bg-slate-900/90 border border-indigo-500/30 text-white text-xs focus:outline-none focus:border-indigo-400 placeholder-slate-500"
                />
                <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">🔍</span>
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1.5 text-xs text-slate-400 hover:text-white"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Catalog Grid View */}
            <div className="flex-1 p-4 overflow-y-auto custom-scrollbar space-y-6">
              {/* Official 7 BLOCKBUILDERS Characters Showcase */}
              {(activeTab === 'officials' || (activeTab === 'all' && !searchQuery.trim() && selectedRarity === 'all')) && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-black text-white uppercase tracking-wide flex items-center gap-2">
                        <span>⭐ Elenco Oficial BLOCKBUILDERS</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-sky-500/20 text-sky-300 border border-sky-400/40">
                          7 Personagens Jogáveis
                        </span>
                      </h3>
                      <p className="text-xs text-slate-400">
                        Grátis e prontos para jogar em todos os mundos 3D com movimentos e acessórios oficiais
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {OFFICIAL_CHARACTERS.map((char) => {
                      const isActiveBase = activeOfficialChar.id === char.id && !selectedSkin;
                      return (
                        <div
                          key={char.id}
                          onClick={() => handleSelectOfficialModel(char)}
                          className={`group relative rounded-2xl p-2.5 bg-gradient-to-b from-slate-900/95 to-indigo-950/70 border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden ${
                            isActiveBase
                              ? 'ring-2 ring-sky-400/40 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                              : 'border-indigo-500/30 hover:border-sky-400/70'
                          }`}
                          style={{
                            borderColor: isActiveBase ? char.accentColor : undefined,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1.5">
                            <span
                              className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-white"
                              style={{ backgroundColor: char.accentColor }}
                            >
                              {char.roleTitle}
                            </span>
                            {isActiveBase && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500 text-slate-950">
                                EM USO
                              </span>
                            )}
                          </div>

                          <div className="w-full h-32 rounded-xl bg-gradient-to-b from-sky-500/20 to-slate-950/90 border border-sky-400/20 flex items-center justify-center overflow-hidden p-1">
                            <img
                              src={char.frontImage}
                              alt={char.name}
                              className="h-full w-auto object-contain transition-transform duration-300 group-hover:scale-105 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                            />
                          </div>

                          <div className="mt-2">
                            <h4 className="text-xs font-black text-white truncate">{char.name}</h4>
                            <p className="text-[10px] text-slate-400 line-clamp-1">
                              {char.outfitSummary}
                            </p>
                          </div>

                          <div className="mt-2 pt-1.5 border-t border-indigo-500/20 flex items-center justify-between text-[10px] font-black">
                            <span className="text-emerald-400">GRÁTIS · OFICIAL</span>
                            <span className="text-sky-300 group-hover:text-amber-300 uppercase">
                              Equipar 3D →
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB: CAIXAS SURPRESA */}
              {activeTab === 'officials' ? null : activeTab === 'boxes' ? (
                <div className="space-y-6">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-900/40 via-indigo-900/30 to-purple-900/40 border border-purple-500/40 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-black text-white uppercase font-mono">
                        Caixas Misteriosas com Proteção contra Repetidas
                      </h3>
                      <p className="text-xs text-purple-200 mt-1 max-w-2xl">
                        Todas as caixas possuem probabilidades 100% transparentes e proteção contra duplicatas: se você tirar uma skin que já possui, receberá BloxCoins de volta imediatamente!
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {SURPRISE_BOXES.map((box) => (
                      <div
                        key={box.id}
                        className="rounded-3xl p-5 bg-gradient-to-b from-slate-900 to-indigo-950/80 border-2 border-indigo-500/40 hover:border-amber-400/80 transition-all duration-300 shadow-xl flex flex-col justify-between group"
                      >
                        <div>
                          <div className="w-full h-32 rounded-2xl bg-slate-950/70 border border-indigo-500/30 flex items-center justify-center text-6xl group-hover:scale-105 transition-transform duration-300 shadow-inner">
                            {box.icon}
                          </div>
                          <div className="mt-4">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                              {box.id.toUpperCase()}
                            </span>
                            <h4 className="text-lg font-black text-white font-mono mt-1">
                              {box.name}
                            </h4>
                            <p className="text-xs text-slate-300 mt-1">
                              {box.description}
                            </p>
                          </div>

                          {/* Probabilities pill list */}
                          <div className="mt-4 p-3 rounded-xl bg-slate-950/60 border border-indigo-500/20 space-y-1.5 text-[11px] font-mono">
                            <div className="flex justify-between text-slate-300">
                              <span>Comum:</span>
                              <span className="font-bold">{box.probabilities.common}%</span>
                            </div>
                            <div className="flex justify-between text-blue-300">
                              <span>Rara:</span>
                              <span className="font-bold">{box.probabilities.rare}%</span>
                            </div>
                            <div className="flex justify-between text-purple-300">
                              <span>Épica:</span>
                              <span className="font-bold">{box.probabilities.epic}%</span>
                            </div>
                            <div className="flex justify-between text-amber-300">
                              <span>Lendária:</span>
                              <span className="font-bold">{box.probabilities.legendary}%</span>
                            </div>
                            {box.probabilities.mythic > 0 && (
                              <div className="flex justify-between text-rose-300 font-bold">
                                <span>Mítica:</span>
                                <span>{box.probabilities.mythic}%</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-indigo-500/20 flex items-center justify-between gap-2">
                          <div className="text-amber-400 font-black font-mono text-sm">
                            🪙 {box.price.toLocaleString('pt-BR')}
                          </div>
                          <button
                            onClick={() => handleOpenBoxModal(box.id)}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-lg active:scale-95 transition-all"
                          >
                            Abrir Caixa
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : currentCatalog.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="text-5xl">🔍</div>
                  <h4 className="text-lg font-bold text-white font-mono uppercase">
                    Nenhum traje encontrado
                  </h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Tente ajustar o termo de pesquisa ou selecionar outra raridade nos filtros acima.
                  </p>
                </div>
              ) : (
                /* Standard Skin Grid */
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-3.5">
                  {currentCatalog.map((skin) => {
                    const isOwned = ownedIds.includes(skin.id);
                    const isEquipped = equippedId === skin.id;
                    const isSelected = selectedSkin?.id === skin.id;
                    const badge = getRarityBadge(skin.rarity);

                    return (
                      <div
                        key={skin.id}
                        onClick={() => setSelectedSkinId(skin.id)}
                        className={`group relative rounded-2xl p-3 bg-gradient-to-b from-slate-900/90 to-slate-950/90 border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden ${
                          isSelected
                            ? 'border-amber-400 ring-2 ring-amber-400/40 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                            : 'border-indigo-500/30 hover:border-indigo-400/60 hover:shadow-lg'
                        }`}
                      >
                        {/* Top badges */}
                        <div className="flex items-center justify-between gap-1 mb-2 z-10">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${badge.bg}`}
                          >
                            {badge.label}
                          </span>
                          {skin.creatorVerified && (
                            <img
                              src="/assets/aistudio/file_0000000086a8820ea8f98eea3c788ae5_0011ea73.png"
                              alt="Criador Oficial BLOCKBUILDERS"
                              className="w-5 h-5 object-contain shrink-0"
                              title="Criador Oficial BLOCKBUILDERS"
                            />
                          )}
                          {isEquipped ? (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500 text-slate-950 shadow-sm">
                              EM USO
                            </span>
                          ) : isOwned ? (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-indigo-500/30 text-indigo-300 border border-indigo-500/50">
                              ADQUIRIDO
                            </span>
                          ) : null}
                        </div>

                        {/* Visual Color Preview Box */}
                        <div className="w-full h-24 rounded-xl bg-slate-950/80 border border-indigo-500/20 relative flex items-center justify-center overflow-hidden my-1">
                          {/* Stylized Avatar Body Tint Preview */}
                          <div className="relative flex flex-col items-center">
                            {/* Head */}
                            <div
                              className="w-6 h-6 rounded-md shadow-md border border-white/20 mb-0.5 transition-transform group-hover:scale-105"
                              style={{ backgroundColor: skin.previewColors.head }}
                            />
                            {/* Torso & Arms */}
                            <div className="flex items-center gap-0.5">
                              <div
                                className="w-2 h-7 rounded-sm shadow-sm"
                                style={{ backgroundColor: skin.previewColors.limbs }}
                              />
                              <div
                                className="w-7 h-7 rounded-md shadow-md border border-white/20"
                                style={{ backgroundColor: skin.previewColors.torso }}
                              />
                              <div
                                className="w-2 h-7 rounded-sm shadow-sm"
                                style={{ backgroundColor: skin.previewColors.limbs }}
                              />
                            </div>
                            {/* Legs */}
                            <div className="flex items-center gap-0.5 mt-0.5">
                              <div
                                className="w-3 h-5 rounded-sm shadow-sm"
                                style={{ backgroundColor: skin.previewColors.limbs }}
                              />
                              <div
                                className="w-3 h-5 rounded-sm shadow-sm"
                                style={{ backgroundColor: skin.previewColors.limbs }}
                              />
                            </div>
                          </div>

                          {/* Accent Color Dot */}
                          <div
                            className="absolute top-2 right-2 w-3 h-3 rounded-full border border-white/40 shadow-sm"
                            style={{ backgroundColor: skin.previewColors.accent }}
                            title="Cor de Destaque"
                          />
                        </div>

                        {/* Name and Price */}
                        <div className="mt-2">
                          <h4 className="text-xs font-black text-white font-mono truncate">
                            {skin.name}
                          </h4>
                          <p className="text-[10px] text-slate-400 truncate">
                            {skin.tagline}
                          </p>
                        </div>

                        {/* Card Footer: Price or Owned Status */}
                        <div className="mt-3 pt-2 border-t border-indigo-500/20 flex items-center justify-between text-[11px] font-mono font-bold">
                          {isOwned ? (
                            <span className="text-indigo-300">No Inventário</span>
                          ) : (
                            <span className="text-amber-400 flex items-center gap-1">
                              <span>🪙</span>
                              <span>{skin.price.toLocaleString('pt-BR')}</span>
                            </span>
                          )}

                          <span className="text-[10px] text-indigo-400 group-hover:text-amber-300 transition-colors uppercase">
                            Ver 3D →
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Surprise Box Unboxing Modal */}
      <SurpriseBoxModal
        box={SURPRISE_BOXES.find((b) => b.id === selectedBoxType) || SURPRISE_BOXES[0]}
        isOpen={isBoxModalOpen}
        onClose={() => {
          setIsBoxModalOpen(false);
          setOwnedIds(getOwnedSkinIds());
        }}
        playerCoins={playerCoins}
        onUpdateCoins={onUpdateCoins}
        onEquipSkin={(skinId) => {
          handleEquip(skinId);
          setOwnedIds(getOwnedSkinIds());
          setSelectedSkinId(skinId);
        }}
      />

      {/* Creator Submission Modal */}
      <CreatorSubmissionModal
        isOpen={isCreatorModalOpen}
        onClose={() => setIsCreatorModalOpen(false)}
        creatorName={creatorName}
      />
    </div>
  );
};
