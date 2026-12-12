import React from 'react';
import { Swords, Trophy, Timer, Skull, RotateCcw, Home, Award, Users, Shield, Sparkles } from 'lucide-react';
import { ArenaMatchState } from '../../types/game';

interface ArenaHUDProps {
  matchState: ArenaMatchState;
  onRestartMatch: () => void;
  onExitToHome: () => void;
}

export const ArenaHUD: React.FC<ArenaHUDProps> = ({ matchState, onRestartMatch, onExitToHome }) => {
  const formatTime = (seconds: number) => {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const isLowTime = matchState.timeRemaining <= 20 && matchState.status === 'in_progress';
  const playerTeam = matchState.teams?.find((t) => t.isPlayerTeam);

  return (
    <>
      {/* ------------------------------------------------------------- */}
      {/* TOP HEADER: 4-Team Scoreboard & Match Timer                   */}
      {/* ------------------------------------------------------------- */}
      <div className="absolute top-16 inset-x-0 z-30 pointer-events-none select-none flex flex-col items-center">
        <div className="w-full max-w-3xl px-4 flex flex-col items-center gap-2">
          {/* Top Row: Timer + Mode Badge + Base Heal Alert */}
          <div className="flex items-center justify-between w-full">
            {/* Mode Title with Player Team Pill */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-lg">
                <Swords className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-black text-white uppercase tracking-wider">
                  Battle Arena
                </span>
              </div>

              {playerTeam && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl shadow-lg border backdrop-blur-md font-bold text-xs text-white"
                  style={{
                    backgroundColor: `${playerTeam.color}30`,
                    borderColor: playerTeam.color,
                  }}
                >
                  <div
                    className="w-2.5 h-2.5 rounded-full shadow-[0_0_8px_currentColor]"
                    style={{ backgroundColor: playerTeam.color }}
                  />
                  <span>Sua: {playerTeam.name}</span>
                </div>
              )}
            </div>

            {/* Match Countdown Timer (3 Minutes) */}
            <div
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl shadow-lg border backdrop-blur-md transition-all font-mono font-black ${
                isLowTime
                  ? 'bg-rose-950/90 border-rose-500 text-rose-200 animate-pulse text-base'
                  : 'bg-slate-900/90 border-slate-700 text-sky-300 text-sm'
              }`}
            >
              <Timer className={`w-4 h-4 ${isLowTime ? 'text-rose-400' : 'text-sky-400'}`} />
              <span>{formatTime(matchState.timeRemaining)}</span>
            </div>

            {/* Player Kills Indicator */}
            <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900/90 backdrop-blur-md border border-amber-500/40 rounded-xl shadow-lg text-amber-300 text-xs font-bold">
              <Skull className="w-3.5 h-3.5 text-amber-400" />
              <span>{matchState.playerKills} Kills</span>
            </div>
          </div>

          {/* 4-Team Scores Header Row */}
          <div className="grid grid-cols-4 gap-2 w-full">
            {matchState.teams?.map((team) => (
              <div
                key={team.id}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border backdrop-blur-md transition shadow-md ${
                  team.isPlayerTeam ? 'ring-2 ring-white/60 font-black' : 'font-semibold'
                }`}
                style={{
                  backgroundColor: `${team.color}25`,
                  borderColor: team.color,
                }}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <div
                    className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_6px_currentColor]"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="text-[11px] text-white truncate">{team.name}</span>
                </div>
                <span className="font-mono text-xs font-black text-white ml-1">
                  {team.score} pts
                </span>
              </div>
            ))}
          </div>

          {/* Base Energy Restoration Floating Notification */}
          {matchState.isHealingInBase && (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-950/90 border border-emerald-400 text-emerald-300 rounded-full text-xs font-black shadow-lg animate-bounce">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
              <span>BASE ALIADA: Regenerando Energia (+26 HP/s)</span>
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* PRE-MATCH COUNTDOWN OVERLAY                                   */}
      {/* ------------------------------------------------------------- */}
      {matchState.status === 'countdown' && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center">
          <div className="flex flex-col items-center animate-bounce-short">
            <div className="text-8xl sm:text-9xl font-black text-amber-400 drop-shadow-[0_0_35px_rgba(250,204,21,0.8)] font-mono">
              {matchState.countdown}
            </div>
            <div className="mt-3 px-6 py-2 bg-slate-900/90 border-2 border-amber-400/80 rounded-2xl text-white font-black text-sm uppercase tracking-widest shadow-2xl">
              BATALHA DAS 4 EQUIPES INICIANDO!
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* END-OF-MATCH RESULTS MODAL (4-Team Ranking)                    */}
      {/* ------------------------------------------------------------- */}
      {matchState.status === 'match_ended' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none">
          <div className="w-full max-w-md bg-slate-900 border-2 border-amber-500/80 rounded-3xl shadow-[0_0_40px_rgba(245,158,11,0.4)] overflow-hidden text-white">
            {/* Header with Winner Announcement */}
            <div className="p-6 bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-900 border-b border-slate-800 text-center flex flex-col items-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.5)] mb-3">
                <Trophy className="w-8 h-8 text-amber-400" />
              </div>

              <h2 className="text-2xl font-black tracking-tight text-white uppercase">
                Batalha Encerrada!
              </h2>

              <p className="text-sm font-bold mt-1 text-slate-300">
                {matchState.winnerTeam === 'tie' ? (
                  'Empate de pontuação entre as equipes!'
                ) : matchState.isPlayerWinner ? (
                  <span className="text-emerald-400 font-black">
                    🎉 Sua equipe venceu a Batalha das 4 Bases!
                  </span>
                ) : (
                  <span className="text-amber-400 font-bold">
                    Vitória da {matchState.winnerName}!
                  </span>
                )}
              </p>
            </div>

            {/* Team Ranking Leaderboard */}
            <div className="p-6 space-y-3 text-xs">
              <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Classificação Final por Equipes
              </div>

              <div className="space-y-1.5">
                {matchState.teams
                  ?.slice()
                  .sort((a, b) => b.score - a.score)
                  .map((t, idx) => (
                    <div
                      key={t.id}
                      className={`flex items-center justify-between p-2.5 rounded-xl border ${
                        t.isPlayerTeam ? 'bg-slate-800/90 border-white/40' : 'bg-slate-800/50 border-slate-700/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-slate-400 w-4">
                          #{idx + 1}
                        </span>
                        <div
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: t.color }}
                        />
                        <span className="font-bold text-white">
                          {t.name} {t.isPlayerTeam && '(Você)'}
                        </span>
                      </div>
                      <span className="font-mono font-black text-amber-300">
                        {t.score} elims
                      </span>
                    </div>
                  ))}
              </div>

              {/* Individual Rewards */}
              <div className="flex items-center justify-between p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  <span className="font-bold text-slate-200">Recompensa da Partida</span>
                </div>
                <span className="font-mono text-sm font-black text-emerald-400">
                  +{matchState.rewardCoins || 20} BloxCoins
                </span>
              </div>

              {/* Action Buttons */}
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
