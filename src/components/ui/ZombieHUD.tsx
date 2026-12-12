import React from 'react';
import { Moon, Sun, ShieldCheck, DoorOpen, DoorClosed, Skull, RotateCcw, Home, Trees } from 'lucide-react';
import { ZombieMatchState } from '../../types/game';

interface ZombieHUDProps {
  matchState: ZombieMatchState;
  onToggleDoor: () => void;
  onRestartMatch: () => void;
  onExitToHome: () => void;
}

export const ZombieHUD: React.FC<ZombieHUDProps> = ({
  matchState,
  onToggleDoor,
  onRestartMatch,
  onExitToHome,
}) => {
  const percent = Math.round(matchState.progressToDawn * 100);
  const isDawnClose = matchState.progressToDawn >= 0.8;

  return (
    <>
      {/* TOP HEADER: Night Clock (00:00 -> 06:00 AMANHECER) & Shelter Status */}
      <div className="absolute top-14 sm:top-16 inset-x-0 z-30 pointer-events-none select-none flex flex-col items-center px-3">
        <div className="w-full max-w-md flex flex-col items-center gap-1.5">
          <div className="w-full flex items-center justify-between gap-2 bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-2xl px-3 py-1.5 shadow-xl">
            <div className="flex items-center gap-1.5">
              {isDawnClose ? (
                <Sun className="w-4 h-4 text-amber-400 animate-pulse" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-300" />
              )}
              <span className="font-mono font-black text-xs sm:text-sm text-white">
                {matchState.clockLabel}
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase hidden sm:inline">
                / 06:00 Amanhecer
              </span>
            </div>

            {matchState.isInsideCabin ? (
              <div
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-black ${
                  matchState.isDoorClosed
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/50 animate-pulse'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{matchState.isDoorClosed ? 'Escondido (Porta Fechada)' : 'Feche a Porta!'}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40">
                <Trees className="w-3.5 h-3.5" />
                <span>
                  {matchState.zombiesChasingCount > 0
                    ? `${matchState.zombiesChasingCount} Zumbis Perseguindo!`
                    : 'Procure uma Cabana'}
                </span>
              </div>
            )}
          </div>

          {/* Night -> Dawn Progress Bar */}
          <div className="w-full h-2 bg-slate-950/90 rounded-full overflow-hidden border border-slate-800 shadow-lg">
            <div
              className="h-full transition-all duration-300 bg-gradient-to-r from-indigo-500 via-purple-400 to-amber-400"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* CONTEXTUAL DOOR INTERACTION BUTTON (Desktop + Mobile Tap) */}
      {matchState.nearbyDoorName && matchState.status === 'in_progress' && (
        <div className="fixed bottom-28 sm:bottom-20 left-1/2 -translate-x-1/2 z-40">
          <button
            onClick={onToggleDoor}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900/95 hover:bg-slate-800 border-2 border-amber-400 text-white rounded-2xl shadow-[0_0_25px_rgba(251,191,36,0.35)] font-black text-xs sm:text-sm cursor-pointer active:scale-95 transition"
          >
            {matchState.nearbyDoorIsOpen ? (
              <DoorClosed className="w-4 h-4 text-amber-400" />
            ) : (
              <DoorOpen className="w-4 h-4 text-emerald-400" />
            )}
            <span>
              {matchState.nearbyDoorIsOpen ? 'Fechar Porta' : 'Abrir Porta'} ({matchState.nearbyDoorName}) [E]
            </span>
          </button>
        </div>
      )}

      {/* PRE-MATCH COUNTDOWN */}
      {matchState.status === 'countdown' && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center px-4">
          <div className="flex flex-col items-center text-center">
            <div className="text-7xl sm:text-9xl font-black text-emerald-400 drop-shadow-[0_0_30px_rgba(16,185,129,0.75)] font-mono">
              {matchState.countdown}
            </div>
            <div className="mt-3 px-4 py-2 bg-slate-950/90 border-2 border-emerald-400/70 rounded-2xl text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-2xl">
              SOBREVIVA ATÉ O AMANHECER! USE AS CABANAS!
            </div>
          </div>
        </div>
      )}

      {/* SURVIVED TO DAWN VICTORY MODAL */}
      {matchState.status === 'survived' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md select-none">
          <div className="w-full max-w-md bg-slate-900 border-2 border-amber-400 rounded-3xl shadow-[0_0_45px_rgba(251,191,36,0.4)] overflow-hidden text-white">
            <div className="p-6 bg-gradient-to-b from-amber-500/20 via-slate-900 to-slate-900 text-center flex flex-col items-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/25 border border-amber-400 flex items-center justify-center mb-3">
                <Sun className="w-8 h-8 text-amber-300" />
              </div>
              <h2 className="text-2xl font-black uppercase text-amber-300">Amanheceu!</h2>
              <p className="text-sm text-slate-200 mt-1 font-semibold">
                Você sobreviveu à horda na floresta até as 06:00!
              </p>
              <div className="mt-4 px-4 py-2 bg-emerald-500/20 border border-emerald-400/50 rounded-xl text-emerald-300 font-black text-sm">
                +{matchState.rewardCoins || 50} BloxCoins
              </div>
            </div>
            <div className="p-5 flex items-center gap-2">
              <button
                onClick={onRestartMatch}
                className="flex-1 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Nova Noite</span>
              </button>
              <button
                onClick={onExitToHome}
                className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-700 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEFEATED MODAL */}
      {matchState.status === 'defeated' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
          <div className="w-full max-w-md bg-slate-900 border-2 border-rose-500 rounded-3xl shadow-[0_0_45px_rgba(244,63,94,0.4)] overflow-hidden text-white">
            <div className="p-6 bg-gradient-to-b from-rose-950/60 via-slate-900 to-slate-900 text-center flex flex-col items-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-400 flex items-center justify-center mb-3">
                <Skull className="w-8 h-8 text-rose-400" />
              </div>
              <h2 className="text-2xl font-black uppercase text-rose-400">Você Foi Pego!</h2>
              <p className="text-sm text-slate-300 mt-1">
                Os zumbis alcançaram você às <span className="font-mono font-bold text-white">{matchState.clockLabel}</span>. Feche as portas das cabanas para se proteger!
              </p>
            </div>
            <div className="p-5 flex items-center gap-2">
              <button
                onClick={onRestartMatch}
                className="flex-1 py-3 bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tentar Novamente</span>
              </button>
              <button
                onClick={onExitToHome}
                className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-700 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
