import React from 'react';
import { Moon, Sparkles } from 'lucide-react';
import { GravityEffectState } from '../../types/game';

interface GravityGaugeHUDProps {
  state: GravityEffectState;
}

export const GravityGaugeHUD: React.FC<GravityGaugeHUDProps> = ({ state }) => {
  const percent = Math.max(0, Math.min(100, (state.remainingTime / (state.maxDuration || 2.0)) * 100));
  const isOutOfCharges = state.chargesRemaining <= 0 && !state.isActive;

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 pointer-events-none select-none flex flex-col items-center animate-fade-in">
      <div className={`px-4 py-2 bg-slate-900/95 backdrop-blur-md border rounded-2xl flex flex-col items-center gap-1.5 min-w-[240px] transition-all duration-300 ${
        state.isActive
          ? 'border-cyan-400 shadow-[0_0_24px_rgba(6,182,212,0.6)] ring-2 ring-cyan-400/50'
          : isOutOfCharges
          ? 'border-red-500/50 shadow-[0_0_16px_rgba(239,68,68,0.3)] bg-slate-950/95'
          : 'border-slate-700/80 shadow-[0_0_16px_rgba(0,0,0,0.6)]'
      }`}>
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-1.5">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
              state.isActive ? 'bg-cyan-500/30 text-cyan-300 animate-pulse' : isOutOfCharges ? 'bg-red-500/20 text-red-400' : 'bg-slate-800 text-slate-400'
            }`}>
              <Moon className={`w-3.5 h-3.5 ${state.isActive ? 'text-cyan-300 animate-spin-slow' : isOutOfCharges ? 'text-red-400' : 'text-slate-400'}`} />
            </div>
            <div className="flex flex-col">
              <span className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1 ${
                state.isActive ? 'text-cyan-300' : isOutOfCharges ? 'text-red-400' : 'text-slate-300'
              }`}>
                Gravidade Lunar
                {state.isActive && <Sparkles className="w-3 h-3 text-cyan-400 animate-bounce" />}
              </span>
              <span className="text-[9px] font-bold text-slate-400">
                {state.isActive
                  ? '⚡ Ativa (2.0s máx)'
                  : isOutOfCharges
                  ? '🚫 Cargas esgotadas na rodada'
                  : 'Pressione [Clique/Espaço] com Mola de Gravidade'}
              </span>
            </div>
          </div>

          {/* Charges Remaining Badges (Max 2 per round) */}
          <div className="flex items-center gap-1.5">
            {[0, 1].map((idx) => {
              const hasCharge = idx < state.chargesRemaining || (state.isActive && idx === 0 && state.chargesRemaining === 0);
              return (
                <div
                  key={idx}
                  title={`Carga ${idx + 1}`}
                  className={`w-3.5 h-3.5 rounded-full border transition-all ${
                    hasCharge
                      ? 'bg-cyan-400 border-white shadow-[0_0_8px_rgba(34,211,238,0.9)] ring-1 ring-cyan-300'
                      : 'bg-slate-800/80 border-slate-700 opacity-40'
                  }`}
                />
              );
            })}
            <span className="font-mono text-xs font-black text-white ml-1">
              {state.isActive ? `${state.remainingTime.toFixed(1)}s` : `${state.chargesRemaining}/${state.maxCharges || 2}`}
            </span>
          </div>
        </div>

        {/* 2-Second Depleting Progress Bar when Active */}
        {state.isActive && (
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-cyan-500/40">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 rounded-full transition-all duration-75 shadow-[0_0_10px_rgba(56,189,248,0.9)]"
              style={{ width: `${percent}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
