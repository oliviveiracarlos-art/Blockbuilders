import React from 'react';
import { Trophy, Timer, Droplet, RotateCcw, Home, Sparkles, AlertTriangle } from 'lucide-react';
import { SplashMatchState } from '../../types/game';

interface SplashHUDProps {
  matchState: SplashMatchState;
  onRestartMatch: () => void;
  onExitToHome: () => void;
}

export const SplashHUD: React.FC<SplashHUDProps> = ({
  matchState,
  onRestartMatch,
  onExitToHome,
}) => {
  const formatTime = (seconds: number) => {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const isLowTime = matchState.timeRemaining <= 20 && matchState.status === 'in_progress';
  const isTeamA = matchState.playerTeam === 'team_a';
  const myTeam = isTeamA ? matchState.teamA : matchState.teamB;
  const enemyTeam = isTeamA ? matchState.teamB : matchState.teamA;

  return (
    <>
      {/* TOP HEADER: Compact Territory Progress & 3-Min Match Timer */}
      <div className="absolute top-14 sm:top-16 inset-x-0 z-30 pointer-events-none select-none flex flex-col items-center px-2 sm:px-4">
        <div className="w-full max-w-xl flex flex-col items-center gap-1.5">
          <div className="flex items-center justify-between w-full gap-1.5">
            {/* My Team Territory Badge */}
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl shadow-lg border backdrop-blur-md min-w-0"
              style={{
                backgroundColor: `${myTeam.color}28`,
                borderColor: myTeam.color,
              }}
            >
              <div
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: myTeam.color }}
              />
              <span className="hidden sm:inline text-[11px] font-black text-white truncate">{myTeam.name}</span>
              <span className="text-xs sm:text-sm font-black text-white font-mono">
                {myTeam.territoryPercent.toFixed(1)}%
              </span>
            </div>

            {/* Match Countdown Timer */}
            <div
              className={`flex items-center gap-1 px-3 py-1 rounded-xl shadow-lg border backdrop-blur-md font-mono font-black shrink-0 ${
                isLowTime
                  ? 'bg-rose-950/90 border-rose-500 text-rose-200 animate-pulse text-sm'
                  : 'bg-slate-900/90 border-slate-700 text-sky-300 text-xs sm:text-sm'
              }`}
            >
              <Timer className={`w-3.5 h-3.5 ${isLowTime ? 'text-rose-400' : 'text-sky-400'}`} />
              <span>{formatTime(matchState.timeRemaining)}</span>
            </div>

            {/* Enemy Team Territory Badge */}
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl shadow-lg border backdrop-blur-md min-w-0"
              style={{
                backgroundColor: `${enemyTeam.color}28`,
                borderColor: enemyTeam.color,
              }}
            >
              <span className="text-xs sm:text-sm font-black text-white font-mono">
                {enemyTeam.territoryPercent.toFixed(1)}%
              </span>
              <span className="hidden sm:inline text-[11px] font-black text-white truncate">{enemyTeam.name}</span>
              <div
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: enemyTeam.color }}
              />
            </div>
          </div>

          {/* Unified Territory Tug-of-War Bar */}
          <div className="w-full h-2.5 bg-slate-950/90 rounded-full overflow-hidden p-0.5 border border-slate-700/80 shadow-xl flex">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${matchState.teamA.territoryPercent}%`,
                backgroundColor: matchState.teamA.color,
              }}
            />
            <div
              className="h-full bg-slate-800 transition-all duration-300"
              style={{
                width: `${Math.max(
                  0,
                  100 - (matchState.teamA.territoryPercent + matchState.teamB.territoryPercent)
                )}%`,
              }}
            />
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${matchState.teamB.territoryPercent}%`,
                backgroundColor: matchState.teamB.color,
              }}
            />
          </div>
        </div>
      </div>

      {/* INK BACKPACK GAUGE: Top-right below header on mobile/tablet so bottom-right TouchControls stay completely unobstructed */}
      <div className="absolute top-28 right-2.5 md:top-auto md:bottom-6 md:right-6 z-30 pointer-events-none select-none flex flex-col items-end gap-1.5">
        {matchState.isRefillingInk && (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-950/90 border border-emerald-400 text-emerald-300 text-[10px] sm:text-xs font-black shadow-lg">
            <Sparkles className="w-3 h-3 text-emerald-400 animate-spin" />
            <span>RECARREGANDO MOCHILA</span>
          </div>
        )}

        {matchState.playerInk <= 12 && !matchState.isRefillingInk && (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-950/90 border border-red-500 text-red-200 text-[10px] sm:text-xs font-black shadow-lg animate-pulse max-w-[190px] sm:max-w-none text-right">
            <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
            <span>{matchState.playerInk <= 1 ? 'SEM TINTA! Ande na sua cor' : 'TINTA BAIXA! Pise na sua cor'}</span>
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-3 px-2.5 py-2 sm:p-3 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl">
          <div className="flex flex-col items-end">
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400">
              Mochila
            </span>
            <span className="font-mono text-xs sm:text-sm font-black text-white">
              {matchState.playerInk}%
            </span>
          </div>

          <div className="w-4 sm:w-5 h-11 sm:h-16 bg-slate-950 rounded-lg p-0.5 border border-slate-600 flex flex-col justify-end overflow-hidden shadow-inner">
            <div
              className="w-full rounded transition-all duration-100"
              style={{
                height: `${matchState.playerInk}%`,
                backgroundColor: myTeam.color,
              }}
            />
          </div>
        </div>
      </div>

      {/* PRE-MATCH COUNTDOWN OVERLAY */}
      {matchState.status === 'countdown' && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center px-4">
          <div className="flex flex-col items-center text-center">
            <div className="text-7xl sm:text-9xl font-black text-amber-400 drop-shadow-[0_0_35px_rgba(250,204,21,0.8)] font-mono">
              {matchState.countdown}
            </div>
            <div className="mt-3 px-4 py-2 bg-slate-900/90 border-2 border-amber-400/80 rounded-2xl text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-2xl">
              SEGURE PARA PINTAR COM A MANGUEIRA!
            </div>
          </div>
        </div>
      )}

      {/* ELIMINATED / RESPAWN OVERLAY */}
      {matchState.isPlayerEliminated && matchState.status === 'in_progress' && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="p-5 bg-slate-900/95 border-2 border-rose-500 rounded-3xl shadow-2xl flex flex-col items-center gap-2 text-center max-w-xs w-full">
            <Droplet className="w-9 h-9 text-rose-500 animate-bounce" />
            <h3 className="text-lg font-black text-white uppercase">Eliminado!</h3>
            <p className="text-xs text-slate-300">
              Voltando com mochila cheia em:
            </p>
            <div className="text-3xl font-mono font-black text-rose-400">
              {matchState.respawnCountdown}s
            </div>
          </div>
        </div>
      )}

      {/* END-OF-MATCH RESULTS MODAL */}
      {matchState.status === 'match_ended' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
          <div className="w-full max-w-md bg-slate-900 border-2 border-amber-500/80 rounded-3xl shadow-[0_0_40px_rgba(245,158,11,0.4)] overflow-hidden text-white">
            <div className="p-5 bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-900 border-b border-slate-800 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-7 h-7 text-amber-400" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">
                Fim de Partida!
              </h2>
              <p className="text-xs sm:text-sm font-bold mt-1 text-slate-300">
                {matchState.winnerTeam === 'tie' ? (
                  'Empate épico de território!'
                ) : matchState.isPlayerWinner ? (
                  <span className="text-emerald-400 font-black">
                    🎉 Sua equipe pintou mais e venceu!
                  </span>
                ) : (
                  <span className="text-rose-400 font-bold">
                    A equipe adversária dominou a maior área.
                  </span>
                )}
              </p>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between font-bold">
                  <span style={{ color: matchState.teamA.color }}>{matchState.teamA.name}</span>
                  <span className="font-mono text-sm">{matchState.teamA.territoryPercent.toFixed(1)}%</span>
                </div>
                <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${matchState.teamA.territoryPercent}%`,
                      backgroundColor: matchState.teamA.color,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between font-bold">
                  <span style={{ color: matchState.teamB.color }}>{matchState.teamB.name}</span>
                  <span className="font-mono text-sm">{matchState.teamB.territoryPercent.toFixed(1)}%</span>
                </div>
                <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${matchState.teamB.territoryPercent}%`,
                      backgroundColor: matchState.teamB.color,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center">
                  <div className="text-slate-400 text-[10px] font-bold uppercase">Eliminações</div>
                  <div className="text-lg font-black text-amber-300 font-mono">
                    {matchState.playerKills}
                  </div>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center">
                  <div className="text-slate-400 text-[10px] font-bold uppercase">Recompensa</div>
                  <div className="text-lg font-black text-emerald-400 font-mono">
                    +{matchState.rewardCoins || 20} Coins
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={onRestartMatch}
                  className="flex-1 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Jogar Novamente</span>
                </button>
                <button
                  onClick={onExitToHome}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-700 cursor-pointer transition active:scale-95"
                >
                  <Home className="w-4 h-4" />
                  <span>Home</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
