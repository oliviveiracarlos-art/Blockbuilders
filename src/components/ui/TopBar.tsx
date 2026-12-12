/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  MessageSquare,
  Smile,
  Coins,
  Compass,
  Volume2,
  VolumeX,
  User as UserIcon,
  Shield,
  Trophy,
  Target,
  Users,
  ChevronDown,
  ChevronRight,
  Sparkles,
  LogOut,
  LogIn,
  CheckCircle,
  ExternalLink,
  Crown,
  Zap,
  Award,
  Wallet,
  ArrowUpRight,
  Heart,
  Tv,
  Home,
  Camera,
  Eye,
  Video,
} from 'lucide-react';
import { AvatarConfig, CameraViewMode, GameMode, WeatherCondition } from '../../types/game';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { isVerifiedOfficialCreator } from './OfficialBrandAssets';
import { User } from 'firebase/auth';
import { getOfficialCharacterById } from '../../data/officialCharacters';

interface TopBarProps {
  currentMode: GameMode;
  coins: number;
  health: number;
  maxHealth: number;
  isMuted: boolean;
  unreadChats: number;
  unclaimedQuests?: number;
  friendsBadgeCount?: number;
  onlineFriendsCount?: number;
  sentRequestsCount?: number;
  receivedRequestsCount?: number;
  user?: User | null;
  userEmail?: string;
  playerName?: string;
  playerLevel?: number;
  avatarConfig?: AvatarConfig;
  weather?: WeatherCondition;
  isAutoWeather?: boolean;
  onCycleWeather?: () => void;
  cameraMode?: CameraViewMode;
  onToggleCameraMode?: () => void;
  onToggleMenu: () => void;
  onToggleChat: () => void;
  onToggleEmote: () => void;
  onToggleAvatarShop: () => void;
  onToggleGlobalLeaderboard: () => void;
  onToggleQuests: () => void;
  onToggleFriends: (tab?: 'friends' | 'requests' | 'add') => void;
  onToggleMute: () => void;
  onChangeMode: (mode: GameMode) => void;
  onReturnToHome?: () => void;
  onGoogleLogin?: () => void;
  onGoogleLogout?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentMode,
  coins,
  health,
  maxHealth,
  isMuted,
  unreadChats,
  unclaimedQuests = 0,
  friendsBadgeCount = 0,
  onlineFriendsCount = 2,
  sentRequestsCount = 0,
  receivedRequestsCount = 0,
  user = null,
  userEmail = 'oliviveira.carlos@gmail.com',
  playerName = 'Carlos Oliveira',
  playerLevel = 12,
  avatarConfig,
  weather = 'day',
  isAutoWeather = true,
  onCycleWeather,
  cameraMode = 'third_person',
  onToggleCameraMode,
  onToggleMenu,
  onToggleChat,
  onToggleEmote,
  onToggleAvatarShop,
  onToggleGlobalLeaderboard,
  onToggleQuests,
  onToggleFriends,
  onToggleMute,
  onChangeMode,
  onReturnToHome,
  onGoogleLogin,
  onGoogleLogout,
}) => {
  const [showModeDropdown, setShowModeDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(e.target as Node)
      ) {
        setShowProfileDropdown(false);
      }
    };
    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showProfileDropdown]);

  const modeNames: Record<GameMode, { label: string; icon: string }> = {
    party: { label: 'RUSH RUN', icon: '🏃' },
    splash: { label: 'Splash Arena', icon: '🎨' },
    zombie: { label: 'Zombie Zone', icon: '🧟' },
    obby: { label: 'Mega Obby', icon: '🧗' },
    tycoon: { label: 'Blox Tycoon', icon: '🏭' },
    arena: { label: 'Battle Arena', icon: '⚔️' },
    sandbox: { label: 'BlockBuilder Studio', icon: '✨' },
  };

  const healthPct = Math.max(0, Math.min(100, (health / maxHealth) * 100));

  const activeOfficialChar = getOfficialCharacterById(avatarConfig?.officialCharacterId);
  const displayName = user?.displayName || playerName || 'PlayerBR';
  const email = user?.email || userEmail || 'Visitante';
  const isOfficialCreator = isVerifiedOfficialCreator(displayName);

  const totalRequestsCount = receivedRequestsCount || friendsBadgeCount;

  return (
    <header className="absolute top-0 left-0 right-0 z-40 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 bg-slate-900/85 backdrop-blur-md border-b border-white/10 shadow-lg select-none text-white font-sans">
      {/* =========================================================================
          LEFT ZONE: Menu Esc + HOME + ATALHO DE AMIGOS + Mode Switcher
         ========================================================================= */}
      <div className="flex items-center gap-2">
        {/* Iconic Menu Button (Esc) */}
        <button
          onClick={onToggleMenu}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800/95 hover:bg-slate-750 active:scale-95 border border-slate-700 hover:border-red-500/50 rounded-xl text-xs font-bold shadow transition cursor-pointer"
          title="Menu Principal / Pausa (Esc)"
        >
          <div className="w-5 h-5 bg-gradient-to-br from-red-600 to-rose-700 rounded-md flex items-center justify-center font-black text-[11px] text-white shadow-sm border border-red-400/40">
            B
          </div>
          <span className="hidden xl:inline font-mono tracking-tight text-slate-200">MENU</span>
        </button>

        {/* 2. BOTÃO VOLTAR AO HOME (com ícone de casa limpo) */}
        {onReturnToHome && (
          <button
            onClick={onReturnToHome}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 active:scale-95 border border-red-400/50 rounded-xl text-xs font-black text-white shadow-md transition cursor-pointer uppercase tracking-wider"
            title="Voltar à Tela Inicial HOME"
          >
            <Home className="w-3.5 h-3.5 text-white" />
            <span className="hidden sm:inline">HOME</span>
          </button>
        )}

        {/* ATALHO DE AMIGOS (Desktop/Tablet) */}
        <button
          onClick={() => onToggleFriends('friends')}
          className="hidden md:flex relative group items-center gap-2 px-2.5 py-1.5 bg-slate-800/90 hover:bg-indigo-900/70 border border-indigo-500/35 rounded-xl shadow-md transition cursor-pointer active:scale-95"
          title="Atalho de Amigos"
        >
          <Users className="w-4 h-4 text-indigo-300" />
          <span className="text-xs font-black tracking-tight text-white">Amigos</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          {(totalRequestsCount > 0 || sentRequestsCount > 0) && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onToggleFriends('requests');
              }}
              className="ml-0.5 px-1.5 py-0.2 bg-red-600 text-white text-[10px] font-black rounded-full"
            >
              +{totalRequestsCount + sentRequestsCount}
            </span>
          )}
        </button>

        {/* Experience Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowModeDropdown(!showModeDropdown)}
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 bg-slate-800/90 hover:bg-slate-750 border border-slate-700 rounded-xl text-xs font-semibold cursor-pointer transition max-w-[140px] sm:max-w-none"
          >
            <Compass className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span className="hidden lg:inline text-slate-300">Modo:</span>
            <span className="text-amber-300 font-bold truncate">{modeNames[currentMode].icon} {modeNames[currentMode].label}</span>
            <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
          </button>

          {showModeDropdown && (
            <div className="absolute left-0 mt-1.5 w-56 bg-slate-800 border border-slate-600 rounded-xl shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="text-[10px] uppercase font-bold text-slate-400 px-2 py-1">
                Escolher Experiência
              </div>
              {(Object.keys(modeNames) as GameMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    onChangeMode(m);
                    setShowModeDropdown(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-left transition cursor-pointer ${
                    currentMode === m
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'hover:bg-slate-700/80 text-slate-200'
                  }`}
                >
                  <span className="text-base">{modeNames[m].icon}</span>
                  <div>
                    <div className="font-bold">{modeNames[m].label}</div>
                    <div className="text-[10px] text-slate-300 font-normal">
                      {m === 'party' && 'Corrida eliminatória Party Royale'}
                      {m === 'splash' && 'Pintura 3v3 com mochila e mangueira'}
                      {m === 'zombie' && 'Floresta noturna e cabanas até amanhecer'}
                      {m === 'obby' && '10 fases épicas com lava e parkour'}
                      {m === 'tycoon' && 'Droppers automáticos e esteiras'}
                      {m === 'arena' && 'Batalha PVP com bots e armas'}
                      {m === 'sandbox' && 'Construção livre com blocos'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Chat Toggle Button */}
        <button
          onClick={onToggleChat}
          className="relative p-2 bg-slate-800/90 hover:bg-slate-700 active:scale-95 border border-slate-700 rounded-xl text-slate-200 cursor-pointer transition hidden sm:flex"
          title="Abrir Chat (C)"
        >
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          {unreadChats > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
              {unreadChats}
            </span>
          )}
        </button>

        {/* Emote Wheel Button */}
        <button
          onClick={onToggleEmote}
          className="p-2 bg-slate-800/90 hover:bg-slate-700 active:scale-95 border border-slate-700 rounded-xl text-slate-200 cursor-pointer transition hidden sm:flex"
          title="Emotes e Danças (/e)"
        >
          <Smile className="w-4 h-4 text-amber-400" />
        </button>
      </div>

      {/* =========================================================================
          CENTER ZONE: Clean Compact Health Bar (Title banner hidden on mobile to keep HUD clean)
         ========================================================================= */}
      <div className="flex flex-col items-center justify-center pointer-events-auto min-w-0">
        <div className="hidden md:flex items-center gap-2 select-none">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-black uppercase tracking-tight bg-gradient-to-r from-white via-amber-200 to-amber-400 bg-clip-text text-transparent">
              BLOCKBUILDERS
            </span>
          </div>
        </div>

        {/* Compact Health Bar */}
        <div className="flex items-center gap-1.5 w-20 sm:w-44 md:mt-0.5">
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/80">
            <div
              className={`h-full transition-all duration-200 ${
                healthPct > 50
                  ? 'bg-gradient-to-r from-emerald-500 to-green-400'
                  : healthPct > 25
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                  : 'bg-gradient-to-r from-red-600 to-rose-500'
              }`}
              style={{ width: `${healthPct}%` }}
            />
          </div>
          <span className="text-[9px] font-mono font-bold text-slate-300 tabular-nums shrink-0">
            {health}HP
          </span>
        </div>
      </div>

      {/* =========================================================================
          RIGHT ZONE: Quick Actions + PERFIL DO JOGADOR ESTILO IPHONE (Requirement 2)
         ========================================================================= */}
      <div className="flex items-center gap-2">
        {/* Camera View Mode Toggle Button */}
        {onToggleCameraMode && (
          <button
            onClick={onToggleCameraMode}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded-xl text-xs font-semibold cursor-pointer transition shadow-sm active:scale-95 ${
              cameraMode === 'first_person'
                ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                : cameraMode === 'cinematic'
                ? 'bg-purple-600/30 border-purple-400 text-purple-200 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                : 'bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-750'
            }`}
            title="Alternar Modo de Câmera: Terceira Pessoa / Primeira Pessoa / Órbita Cinemática (Atalho: Tecla V)"
          >
            {cameraMode === 'first_person' ? (
              <Eye className="w-3.5 h-3.5 text-emerald-300" />
            ) : cameraMode === 'cinematic' ? (
              <Video className="w-3.5 h-3.5 text-purple-300" />
            ) : (
              <Camera className="w-3.5 h-3.5 text-sky-300" />
            )}
            <span className="hidden xl:inline capitalize text-[11px]">
              {cameraMode === 'first_person'
                ? '1ª Pessoa'
                : cameraMode === 'cinematic'
                ? 'Cinemática'
                : '3ª Pessoa'}
            </span>
            <span className="hidden sm:inline font-mono text-[9px] text-slate-400 font-bold bg-slate-900/60 px-1 py-0.5 rounded">
              V
            </span>
          </button>
        )}

        {/* Weather Indicator */}
        {onCycleWeather && (
          <button
            onClick={onCycleWeather}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800/90 hover:bg-slate-750 active:scale-95 border border-slate-700 rounded-xl text-xs font-semibold text-slate-200 cursor-pointer transition shadow-sm"
            title={`Clima: ${weather === 'day' ? '☀️ Dia' : weather === 'night' ? '🌙 Noite' : '🌧️ Chuva'} • ${isAutoWeather ? 'Ciclo Auto' : 'Manual'}`}
          >
            <span className="text-sm">
              {weather === 'day' ? '☀️' : weather === 'night' ? '🌙' : '🌧️'}
            </span>
            <span className="hidden xl:inline capitalize text-[11px]">
              {weather === 'day' ? 'Dia' : weather === 'night' ? 'Noite' : 'Chuva'}
            </span>
          </button>
        )}

        {/* Global & Regional Leaderboard shortcut (desktop/tablet) */}
        <button
          onClick={onToggleGlobalLeaderboard}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-amber-600/90 to-yellow-600/90 hover:from-amber-500 hover:to-yellow-500 active:scale-95 rounded-xl text-xs font-bold text-white shadow-md cursor-pointer transition"
          title="Ver Ranking Global & Regional dos Construtores"
        >
          <Trophy className="w-3.5 h-3.5 text-yellow-200" />
          <span className="hidden lg:inline">Rankings</span>
        </button>

        {/* Sound toggle */}
        <button
          onClick={onToggleMute}
          className="p-2 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-xl text-slate-300 cursor-pointer transition hidden sm:flex"
          title={isMuted ? 'Desmutar Som' : 'Mutar Som'}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-slate-300" />}
        </button>

        {/* -------------------------------------------------------------------
            2. PERFIL DO JOGADOR (Canto Superior Direito)
            - Foto da conta Google logada
            - Seta para baixo ao lado da foto
            - Menu suspenso estilo iPhone com grid de moedas e nível
           ------------------------------------------------------------------- */}
        <div className="relative" ref={profileDropdownRef}>
          <button
            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
            className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1.5 bg-slate-800/95 hover:bg-slate-750 active:scale-95 border border-slate-700 hover:border-red-500/60 rounded-full sm:rounded-2xl transition cursor-pointer shadow-md group"
            title="Perfil do Jogador & Configurações"
          >
            {/* Official Climbies Avatar Portrait with online indicator */}
            <div className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden border-2 border-sky-400/80 shadow-inner bg-slate-800 shrink-0">
              <img
                src={activeOfficialChar.avatarImage}
                alt={displayName}
                className="w-full h-full object-cover"
              />
              {/* Online Green Indicator Dot */}
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-400 border border-slate-900" />
            </div>

            {/* User Name Preview on larger screens */}
            <div className="hidden lg:flex flex-col text-left leading-tight pr-1">
              <span className="text-xs font-bold text-slate-200 truncate max-w-[100px]">
                {displayName.split(' ')[0]}
              </span>
              <span className="text-[10px] text-amber-400 font-mono font-semibold">
                Nível {playerLevel}
              </span>
            </div>

            {/* Seta para baixo (Chevron Down) que abre o menu suspenso */}
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-transform duration-200 ${
                showProfileDropdown ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* -----------------------------------------------------------------
              MENU SUSPENSO (DROPDOWN) ESTILO IPHONE
              - Design frosted glass iOS refinado
              - Grid com ícones minimalistas: Saldo de Moedas & Nível do Jogador
              - Ações rápidas e conta Google
             ----------------------------------------------------------------- */}
          {showProfileDropdown && (
            <div className="absolute right-0 mt-2.5 w-[min(90vw,320px)] bg-slate-900/95 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.85)] p-4 text-white z-50 animate-in fade-in zoom-in-95 duration-150 select-none">
              {/* iPhone Drag Handle Indicator */}
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3.5" />

              {/* Profile Card Header */}
              <div className="flex items-center gap-3 pb-3.5 border-b border-white/10">
                <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-sky-400 shadow-lg shrink-0">
                  <img
                    src={activeOfficialChar.avatarImage}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-900" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black text-white truncate">{displayName}</h3>
                    <CheckCircle className="w-3.5 h-3.5 text-sky-400 shrink-0 fill-sky-400/20" />
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{email}</p>
                  
                  {isOfficialCreator && (
                    <div className="inline-flex items-center gap-1 mt-1">
                      <CommunityCreatorBadge
                        size="sm"
                        verified={true}
                        creatorName={displayName}
                        showLabel={true}
                        interactive={false}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* -------------------------------------------------------------
                  GRID COM ÍCONES MINIMALISTAS (Requirement 2)
                  - Saldo de dinheiro (moedas)
                  - Nível atual do jogador
                 ------------------------------------------------------------- */}
              <div className="grid grid-cols-2 gap-2.5 my-3.5">
                {/* 1. Saldo de Dinheiro (Moedas) */}
                <div className="p-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-2xl flex flex-col justify-between transition-colors shadow-sm">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shadow-sm">
                      <Wallet className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400/90 font-mono">
                      Saldo
                    </span>
                  </div>
                  <div>
                    <div className="text-base font-black text-white tabular-nums tracking-tight">
                      {coins.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">BloxCoins 🪙</div>
                  </div>
                </div>

                {/* 2. Nível Atual do Jogador */}
                <div className="p-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-2xl flex flex-col justify-between transition-colors shadow-sm">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="w-7 h-7 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-300 shadow-sm">
                      <Zap className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-purple-400/90 font-mono">
                      Level
                    </span>
                  </div>
                  <div>
                    <div className="text-base font-black text-white tracking-tight flex items-baseline gap-1">
                      <span>Nível {playerLevel}</span>
                    </div>
                    <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 to-indigo-400 rounded-full"
                        style={{ width: `${Math.min(100, ((coins % 100) / 100) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* iOS-Style Grouped Actions List */}
              <div className="space-y-1 bg-white/5 p-1 rounded-2xl border border-white/5 text-xs font-semibold">
                <button
                  onClick={() => {
                    onToggleAvatarShop();
                    setShowProfileDropdown(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 transition cursor-pointer text-slate-200 hover:text-white"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                    <span>Builder Store (Skins 3D)</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>

                <button
                  onClick={() => {
                    onToggleQuests();
                    setShowProfileDropdown(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 transition cursor-pointer text-slate-200 hover:text-white"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <Target className="w-3.5 h-3.5" />
                    </div>
                    <span>Missões Diárias</span>
                  </div>
                  {unclaimedQuests > 0 && (
                    <span className="px-1.5 py-0.2 bg-emerald-500 text-slate-950 text-[10px] font-black rounded-full">
                      {unclaimedQuests}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>

                <button
                  onClick={() => {
                    onToggleGlobalLeaderboard();
                    setShowProfileDropdown(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 transition cursor-pointer text-slate-200 hover:text-white"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
                      <Trophy className="w-3.5 h-3.5" />
                    </div>
                    <span>Ranking Global & Regional</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
              </div>

              {/* Google Auth Row */}
              <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                {user ? (
                  <button
                    onClick={() => {
                      onGoogleLogout?.();
                      setShowProfileDropdown(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 rounded-xl font-bold cursor-pointer transition active:scale-98"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Desconectar Conta Google</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      onGoogleLogin?.();
                      setShowProfileDropdown(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-slate-800 hover:bg-slate-750 text-white border border-slate-700 rounded-xl font-bold cursor-pointer transition active:scale-98 shadow-sm"
                  >
                    <LogIn className="w-3.5 h-3.5 text-sky-400" />
                    <span>Conectar com Google</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
