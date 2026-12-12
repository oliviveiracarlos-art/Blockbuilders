/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Package,
  Sparkles,
  Coins,
  ShieldAlert,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Gift,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundEngine } from '../../audio/SoundEffects';
import { SurpriseBoxDefinition, SkinDefinition } from '../../types/store';
import { openSurpriseBox } from '../../services/storeService';
import { SkinShowroom3D } from './SkinShowroom3D';

interface SurpriseBoxModalProps {
  box: SurpriseBoxDefinition | null;
  isOpen: boolean;
  onClose: () => void;
  playerCoins: number;
  onUpdateCoins: (newCoins: number) => void;
  onEquipSkin?: (skinId: string) => void;
}

export const SurpriseBoxModal: React.FC<SurpriseBoxModalProps> = ({
  box,
  isOpen,
  onClose,
  playerCoins,
  onUpdateCoins,
  onEquipSkin,
}) => {
  const [stage, setStage] = useState<'info' | 'opening' | 'reward'>('info');
  const [rewardSkin, setRewardSkin] = useState<SkinDefinition | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [compensation, setCompensation] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !box) return null;

  const handleStartOpen = () => {
    if (playerCoins < box.price) {
      setErrorMessage(`Saldo insuficiente. Você precisa de ${box.price} BloxCoins.`);
      return;
    }

    setErrorMessage(null);
    setStage('opening');
    soundEngine.playSpeedCoil();

    // Opening suspense sequence (1.8s)
    setTimeout(() => {
      try {
        const result = openSurpriseBox(box.id, playerCoins);
        if (result.success) {
          onUpdateCoins(result.newCoins);
          setRewardSkin(result.skin);
          setIsDuplicate(result.isDuplicate);
          setCompensation(result.compensationCoins);
          setStage('reward');

          soundEngine.playFinishHorn();
          confetti({
            particleCount: 160,
            spread: 90,
            origin: { y: 0.55 },
          });
        } else {
          setErrorMessage(result.error || 'Falha ao abrir a caixa.');
          setStage('info');
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Erro desconhecido.');
        setStage('info');
      }
    }, 1800);
  };

  const handleReset = () => {
    setStage('info');
    setRewardSkin(null);
    setIsDuplicate(false);
    setCompensation(0);
    setErrorMessage(null);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md select-none">
      <div
        className="relative w-full max-w-xl rounded-3xl bg-[#090f22] border-2 border-cyan-500/40 shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col text-white animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{box.icon}</span>
            <div>
              <h2 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                {box.name}
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border"
                  style={{
                    backgroundColor: `${box.accentColor}25`,
                    borderColor: box.accentColor,
                    color: box.accentColor,
                  }}
                >
                  {box.price} BloxCoins
                </span>
              </h2>
              <p className="text-xs text-slate-400">{box.tagline}</p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex flex-col items-center">
          {/* STAGE 1: INFO & PROBABILITIES */}
          {stage === 'info' && (
            <div className="w-full flex flex-col items-center gap-5">
              {/* Box Animated Presentation */}
              <div
                className="w-40 h-40 rounded-3xl flex items-center justify-center text-7xl shadow-2xl border-2 relative group"
                style={{
                  backgroundColor: `${box.accentColor}15`,
                  borderColor: box.accentColor,
                  boxShadow: `0 0 35px ${box.glowColor}`,
                }}
              >
                <div className="animate-bounce">{box.icon}</div>
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-t from-black/40 via-transparent to-white/10 pointer-events-none" />
              </div>

              {/* Description */}
              <p className="text-sm text-slate-300 text-center max-w-md">
                {box.description}
              </p>

              {/* Error Alert */}
              {errorMessage && (
                <div className="w-full px-4 py-2.5 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Transparent Probabilities Table */}
              <div className="w-full p-4 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                  <span>Raridade</span>
                  <span>Probabilidade Oficial</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                  {box.probabilities.common > 0 && (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                      <span className="text-slate-300 font-extrabold">Comum</span>
                      <span className="font-mono text-slate-200">{box.probabilities.common}%</span>
                    </div>
                  )}

                  {box.probabilities.rare > 0 && (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-emerald-500/30">
                      <span className="text-emerald-400 font-extrabold">Rara</span>
                      <span className="font-mono text-emerald-300">{box.probabilities.rare}%</span>
                    </div>
                  )}

                  {box.probabilities.epic > 0 && (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-cyan-500/30">
                      <span className="text-cyan-400 font-extrabold">Épica</span>
                      <span className="font-mono text-cyan-300">{box.probabilities.epic}%</span>
                    </div>
                  )}

                  {box.probabilities.legendary > 0 && (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-amber-500/30">
                      <span className="text-amber-400 font-extrabold">Lendária</span>
                      <span className="font-mono text-amber-300">{box.probabilities.legendary}%</span>
                    </div>
                  )}

                  {box.probabilities.mythic > 0 && (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-purple-950/40 border border-purple-500/40">
                      <span className="text-purple-400 font-extrabold">Mítica ✨</span>
                      <span className="font-mono text-purple-300">{box.probabilities.mythic}%</span>
                    </div>
                  )}
                </div>

                {/* Duplicate Protection Notice */}
                <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-400 font-medium">
                  <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>
                    Proteção contra duplicatas ativa: se receber uma skin repetida, você receberá{' '}
                    <strong className="text-white">+{box.duplicateCompensation} BloxCoins</strong> como compensação imediata.
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="w-full flex items-center justify-between gap-3 pt-2">
                <button
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition cursor-pointer text-xs font-bold"
                >
                  Voltar
                </button>

                <button
                  onClick={handleStartOpen}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider text-slate-950 shadow-xl transition cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: box.accentColor,
                    boxShadow: `0 0 20px ${box.glowColor}`,
                  }}
                >
                  <Gift className="w-4 h-4 fill-slate-950" />
                  <span>Abrir Caixa ({box.price} 🪙)</span>
                </button>
              </div>
            </div>
          )}

          {/* STAGE 2: OPENING SUSPENSE ANIMATION */}
          {stage === 'opening' && (
            <div className="py-12 flex flex-col items-center gap-6">
              <div
                className="w-44 h-44 rounded-3xl flex items-center justify-center text-8xl shadow-2xl border-4 animate-spin relative"
                style={{
                  backgroundColor: `${box.accentColor}25`,
                  borderColor: box.accentColor,
                  boxShadow: `0 0 60px ${box.glowColor}`,
                  animationDuration: '1.2s',
                }}
              >
                <div>{box.icon}</div>
              </div>

              <div className="flex flex-col items-center gap-1.5 animate-pulse">
                <span className="text-lg font-black text-cyan-300 uppercase tracking-widest">
                  Destrancando Caixa Cósmica...
                </span>
                <span className="text-xs text-slate-400">
                  Sorteando traje tridimensional seguro no servidor
                </span>
              </div>
            </div>
          )}

          {/* STAGE 3: REWARD REVEAL & 3D PREVIEW */}
          {stage === 'reward' && rewardSkin && (
            <div className="w-full flex flex-col items-center gap-4 animate-in fade-in zoom-in-95 duration-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-xs font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Recompensa Revelada!
                </span>
                <h3 className="text-2xl font-black text-white tracking-tight mt-0.5">
                  {rewardSkin.name}
                </h3>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider mt-1 border"
                  style={{
                    backgroundColor: `${rewardSkin.previewColors.accent}20`,
                    borderColor: rewardSkin.previewColors.accent,
                    color: rewardSkin.previewColors.accent,
                  }}
                >
                  {rewardSkin.rarity.toUpperCase()}
                </span>
              </div>

              {/* Duplicate compensation alert if already owned */}
              {isDuplicate && (
                <div className="w-full px-4 py-2 rounded-xl bg-amber-950/70 border border-amber-500/60 text-amber-200 text-xs font-bold flex items-center justify-between">
                  <span>Skin já possuída! Compensação convertida:</span>
                  <span className="text-amber-300 font-extrabold text-sm font-mono">
                    +{compensation} 🪙
                  </span>
                </div>
              )}

              {/* Real-time 3D Showroom of Unboxed Skin */}
              <div className="w-full h-56 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <SkinShowroom3D skinId={rewardSkin.id} />
              </div>

              {/* Action Buttons */}
              <div className="w-full flex items-center gap-3 pt-2">
                <button
                  onClick={handleReset}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Abrir Outra</span>
                </button>

                {onEquipSkin && !isDuplicate && (
                  <button
                    onClick={() => {
                      onEquipSkin(rewardSkin.id);
                      handleClose();
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider transition cursor-pointer shadow-lg active:scale-95"
                  >
                    Equipar Agora
                  </button>
                )}

                <button
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition cursor-pointer text-xs font-bold"
                >
                  Concluir
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
