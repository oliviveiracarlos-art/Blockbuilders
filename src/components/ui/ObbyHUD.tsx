import React from 'react';
import { Skull, Timer, Trophy, Flag, ShieldCheck } from 'lucide-react';
import { ObbyStats } from '../../types/game';

interface ObbyHUDProps {
  stats: ObbyStats;
}

export const ObbyHUD: React.FC<ObbyHUDProps> = ({ stats }) => {
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = Math.min(100, Math.round((stats.currentStage / stats.totalStages) * 100));

  return (
    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none flex flex-col items-center gap-1.5 w-full max-w-xl px-4">
      {/* Top Banner Row */}
      <div className="w-full flex items-center justify-between gap-2">
        {/* Tier Indicator */}
        <div className="flex items-center gap-2 px-3 py-1 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-lg">
          <div
            className="w-2.5 h-2.5 rounded-full animate-pulse shadow-sm"
            style={{ backgroundColor: stats.tierColor }}
          />
          <span
            className="text-[11px] font-black uppercase tracking-wider"
            style={{ color: stats.tierColor }}
          >
            {stats.tierName}
          </span>
          <span className="text-[10px] text-slate-400 font-semibold">
            (Fases {stats.currentStage <= 5 ? '1-5' : stats.currentStage <= 10 ? '6-10' : stats.currentStage <= 15 ? '11-15' : '16-20'})
          </span>
        </div>

        {/* Stage Number Badge */}
        <div className="flex items-center gap-1.5 px-3.5 py-1 bg-slate-900/90 backdrop-blur-md border border-amber-500/50 rounded-xl shadow-lg">
          <Flag className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-xs font-black text-white">
            Fase {stats.currentStage} <span className="text-slate-400 font-normal">/ {stats.totalStages}</span>
          </span>
        </div>

        {/* Deaths & Time Stats */}
        <div className="flex items-center gap-2">
          {/* Deaths */}
          <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-900/90 backdrop-blur-md border border-rose-500/40 rounded-xl shadow-lg text-rose-300 text-xs font-bold font-mono">
            <Skull className="w-3.5 h-3.5 text-rose-400" />
            <span>{stats.deaths}</span>
          </div>

          {/* Time */}
          <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-900/90 backdrop-blur-md border border-sky-500/40 rounded-xl shadow-lg text-sky-300 text-xs font-bold font-mono">
            <Timer className="w-3.5 h-3.5 text-sky-400" />
            <span>{formatTimer(stats.elapsedTime)}</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-900/80 backdrop-blur-md border border-slate-700/60 rounded-full h-2.5 p-0.5 shadow-md flex items-center">
        <div
          className="h-full rounded-full transition-all duration-300 shadow-sm"
          style={{
            width: `${progressPercent}%`,
            backgroundColor: stats.tierColor,
          }}
        />
      </div>
    </div>
  );
};
