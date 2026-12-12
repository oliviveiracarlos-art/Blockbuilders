/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Settings,
  Volume2,
  VolumeX,
  LogIn,
  LogOut,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
  Shield,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { soundEngine } from '../../audio/SoundEffects';

interface HomeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: User | null;
  playerName: string;
  onGoogleLogin?: () => void;
  onGoogleLogout?: () => void;
  onOpenShop: () => void;
  onOpenProfile: () => void;
}

export const HomeSettingsModal: React.FC<HomeSettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  playerName,
  onGoogleLogin,
  onGoogleLogout,
  onOpenShop,
  onOpenProfile,
}) => {
  const [musicVol, setMusicVol] = useState(() => Math.round(soundEngine.getMusicVolume() * 100));
  const [isMuted, setIsMuted] = useState(false);

  if (!isOpen) return null;

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-white"
      >
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-sky-400" />
            <h2 className="text-base sm:text-lg font-black text-white">
              Configurações BLOCKBUILDERS
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar configurações"
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Audio Volume */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 flex items-center gap-2">
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-sky-400" />
                )}
                <span>Áudio e Música</span>
              </span>
              <button
                onClick={handleToggleMute}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer transition ${
                  isMuted
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {isMuted ? 'Silenciado' : 'Ativo'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={musicVol}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMusicVol(val);
                  soundEngine.setMusicVolume(val / 100);
                }}
                className="flex-1 accent-sky-500 cursor-pointer"
              />
              <span className="font-mono font-bold text-slate-300 w-10 text-right tabular-nums">
                {musicVol}%
              </span>
            </div>
          </div>

          {/* Account Sync */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-200">
              <Shield className="w-4 h-4 text-amber-400" />
              <span>Conta e Sincronização</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              {user
                ? `Conectado como ${user.displayName || playerName} (${user.email}).`
                : 'Você está no modo visitante. Conecte sua conta Google para salvar amigos e pontuações na nuvem.'}
            </p>
            {user ? (
              <button
                onClick={() => {
                  onGoogleLogout?.();
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-bold flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair da Conta Google</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  onGoogleLogin?.();
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <LogIn className="w-4 h-4" />
                <span>Entrar com Google</span>
              </button>
            )}
          </div>

          {/* Quick Shortcuts */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center gap-2 font-bold cursor-pointer transition"
            >
              <UserIcon className="w-4 h-4 text-cyan-400" />
              <span>Perfil Completo</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenShop();
              }}
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center gap-2 font-bold cursor-pointer transition"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span>BuilderStore</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-1">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Dica: Pressione V durante o jogo para alternar câmera (1ª/3ª pessoa).</span>
          </div>
        </div>
      </div>
    </div>
  );
};
