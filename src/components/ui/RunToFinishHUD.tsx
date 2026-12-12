import React from 'react';
import {
  Timer,
  Trophy,
  RotateCcw,
  Zap,
  Users,
  AlertTriangle,
  ArrowRight,
  Flame,
  Skull,
  Award,
} from 'lucide-react';
import { PartyRaceState } from '../../types/game';

interface RunToFinishHUDProps {
  raceState: PartyRaceState;
  onDive: () => void;
  onRestartRace: () => void;
  onNextRound?: () => void;
  canDive: boolean;
  diveCooldownPercent: number; // 0 to 1
}

const ROUND_NAMES: Record<number, { title: string; subtitle: string }> = {
  1: { title: 'Fase 1: Sky Islands', subtitle: 'Elimina 2 corredores' },
  2: { title: 'Fase 2: Fábrica Industrial', subtitle: 'Elimina 3 corredores' },
  3: { title: 'Fase 3: Lava Canyon', subtitle: 'Elimina 4 corredores' },
  4: { title: 'Fase 4: Cyber Sprint Final', subtitle: 'Apenas 1 Campeão!' },
};

export const RunToFinishHUD: React.FC<RunToFinishHUDProps> = ({
  raceState,
  onDive,
  onRestartRace,
  onNextRound,
  canDive,
}) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms}`;
  };

  const formatCountdown = (seconds: number) => {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const checkpoints = [
    { label: 'Largada', pct: 0 },
    { label: 'Portas', pct: 20 },
    { label: 'Pêndulos', pct: 40 },
    { label: 'Ventiladores', pct: 60 },
    { label: 'Rolos', pct: 80 },
    { label: 'Chegada', pct: 100 },
  ];

  const roundInfo = ROUND_NAMES[raceState.currentRound] || {
    title: `Fase ${raceState.currentRound}`,
    subtitle: `Elimina ${raceState.toEliminateCount} corredores`,
  };

  const isTimeCritical = raceState.timeRemaining <= 12 && raceState.roundStatus === 'racing';

  return (
    <div className="absolute inset-x-0 top-14 pointer-events-none select-none z-30 flex flex-col items-center">
      {/* ------------------------------------------------------------- */}
      {/* TOP HEADER: Round Stage Banner + Time Remaining + Quota + Track */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col items-center gap-1.5 w-full max-w-3xl px-3 sm:px-4">
        {/* Metric Badges Row */}
        <div className="flex items-center justify-between w-full text-white text-xs font-bold gap-2">
          {/* Round Indicator Badge */}
          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900/90 backdrop-blur-md border border-amber-500/50 rounded-xl shadow-lg">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <div className="flex flex-col text-left leading-none">
              <span className="text-[10px] uppercase tracking-wider text-amber-400 font-black">
                {roundInfo.title}
              </span>
              <span className="text-[8px] text-slate-300 font-normal">
                {roundInfo.subtitle}
              </span>
            </div>
          </div>

          {/* Time Remaining Countdown (Flashing Red when <= 12s) */}
          <div
            className={`flex items-center gap-1.5 px-3.5 py-1 backdrop-blur-md border rounded-xl shadow-lg transition-colors ${
              isTimeCritical
                ? 'bg-rose-950/95 border-rose-500 text-rose-300 animate-pulse'
                : 'bg-slate-900/90 border-slate-700/80 text-sky-200'
            }`}
          >
            <Timer className={`w-3.5 h-3.5 ${isTimeCritical ? 'text-rose-400' : 'text-sky-400'}`} />
            <div className="flex flex-col text-left leading-none">
              <span className="text-[8px] uppercase tracking-wider text-slate-400">Tempo</span>
              <span className="font-mono text-sm tracking-wider tabular-nums font-black">
                {formatCountdown(raceState.timeRemaining)}
              </span>
            </div>
          </div>

          {/* Player Position / Rank Tag */}
          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-lg">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <div className="flex flex-col text-left leading-none">
              <span className="text-[8px] uppercase tracking-wider text-slate-400">Posição</span>
              <span
                className={`text-sm font-black font-mono leading-none ${
                  raceState.playerRank === 1
                    ? 'text-amber-400'
                    : raceState.playerRank <= 3
                    ? 'text-sky-300'
                    : 'text-white'
                }`}
              >
                #{raceState.playerRank}{' '}
                <span className="text-slate-400 text-[9px] font-normal">
                  / {raceState.runners.length}
                </span>
              </span>
            </div>
          </div>

          {/* Qualified Count Counter & Elimination target */}
          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-lg">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <div className="flex flex-col text-left leading-none">
              <span className="text-[8px] uppercase tracking-wider text-slate-400">Classificados</span>
              <span className="font-mono text-sm font-bold text-emerald-300 leading-none">
                {raceState.qualifiedCount} / {raceState.maxQualified}
              </span>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* LINEAR RACE PROGRESS TRACK BAR */}
        {/* ----------------------------------------------------------- */}
        <div className="w-full bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl p-2.5 shadow-2xl">
          <div className="relative w-full h-7 flex items-center">
            {/* Background Track Rail */}
            <div className="absolute inset-x-3 h-2 bg-gradient-to-r from-blue-600 via-amber-500 to-rose-500 rounded-full opacity-40 shadow-inner" />

            {/* Checkpoint Markings */}
            {checkpoints.map((cp, idx) => (
              <div
                key={idx}
                className="absolute -translate-x-1/2 flex flex-col items-center"
                style={{ left: `${cp.pct}%` }}
              >
                <div
                  className={`w-2.5 h-2.5 rounded-full border-2 ${
                    raceState.currentCheckpoint >= idx
                      ? 'bg-emerald-400 border-white shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                      : 'bg-slate-700 border-slate-500'
                  }`}
                />
              </div>
            ))}

            {/* Start Flag & Finish Crown Icons */}
            <div className="absolute left-0 -top-2 flex items-center gap-1">
              <span className="text-sm">🏁</span>
            </div>
            <div className="absolute right-0 -top-2.5 flex items-center gap-1">
              <span className="text-base drop-shadow-[0_0_8px_rgba(250,204,21,0.8)]">👑</span>
            </div>

            {/* Sliding Runner Avatars / Pins */}
            {raceState.runners.map((r) => {
              const clampedPct = Math.max(3, Math.min(97, r.progressPercent));
              return (
                <div
                  key={r.id}
                  className={`absolute -translate-x-1/2 transition-all duration-100 flex flex-col items-center ${
                    r.isPlayer ? 'z-20 scale-125' : 'z-10 opacity-80'
                  }`}
                  style={{ left: `${clampedPct}%` }}
                >
                  {/* Floating Indicator */}
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black border-2 shadow-md ${
                      r.isPlayer
                        ? 'bg-amber-400 border-white text-slate-950 shadow-[0_0_12px_rgba(250,204,21,0.9)] animate-pulse'
                        : 'border-slate-800 text-white'
                    }`}
                    style={{ backgroundColor: r.isPlayer ? '#facc15' : r.avatarColor }}
                    title={`${r.name} (#${r.rank})`}
                  >
                    {r.isPlayer ? '★' : r.name[0]}
                  </div>
                  {r.isPlayer && (
                    <span className="text-[8px] font-black tracking-tight text-amber-300 drop-shadow mt-0.5">
                      VOCÊ
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* COUNTDOWN POPUP (3, 2, 1, JÁ!) */}
      {/* ------------------------------------------------------------- */}
      {raceState.countdown > 0 && (
        <div className="mt-16 flex flex-col items-center justify-center animate-in zoom-in-50 duration-300">
          <div className="px-8 py-4 bg-slate-950/90 border-4 border-amber-400 rounded-3xl shadow-[0_0_40px_rgba(251,191,36,0.6)] flex flex-col items-center">
            <span className="text-6xl sm:text-7xl font-black text-amber-300 font-mono tracking-tighter animate-bounce">
              {raceState.countdown}
            </span>
            <span className="text-xs uppercase font-extrabold tracking-widest text-slate-300 mt-1">
              Prepare-se para correr!
            </span>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* DIVE ACTION BUTTON (Bottom-Right Floating Touch & Click) */}
      {/* ------------------------------------------------------------- */}
      <div className="fixed bottom-24 right-6 pointer-events-auto z-40 flex flex-col items-end gap-2">
        <button
          onClick={onDive}
          disabled={!canDive}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl border-2 font-black text-sm uppercase tracking-wider shadow-2xl transition cursor-pointer active:scale-95 ${
            canDive
              ? 'bg-gradient-to-r from-amber-500 to-rose-600 border-amber-300 text-white shadow-[0_0_24px_rgba(245,158,11,0.6)] hover:brightness-110'
              : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed opacity-60'
          }`}
          title="Mergulhar para frente (Atalho: Tecla SHIFT ou Tecla C)"
        >
          <Zap className="w-5 h-5 text-amber-200" />
          <div className="flex flex-col text-left">
            <span>Mergulho (Shift)</span>
            <span className="text-[9px] lowercase font-normal opacity-80">
              {canDive ? 'pronto!' : 'recarregando...'}
            </span>
          </div>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* STATE 1: TRANSITION / QUALIFIED FOR NEXT ROUND MODAL */}
      {/* ------------------------------------------------------------- */}
      {raceState.roundStatus === 'round_over' && (
        <div className="fixed inset-0 pointer-events-auto z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in zoom-in-95 duration-200">
          <div className="w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-emerald-400 rounded-3xl p-6 shadow-[0_0_50px_rgba(52,211,153,0.5)] text-center text-white flex flex-col items-center">
            {/* Header Icon */}
            <div className="w-16 h-16 rounded-2xl bg-emerald-400/20 border-2 border-emerald-400 flex items-center justify-center text-3xl shadow-inner mb-3">
              🎉
            </div>

            <span className="px-3 py-1 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider rounded-lg mb-2">
              Vaga Garantida • Posição #{raceState.playerRank}
            </span>

            <h2 className="text-2xl font-black tracking-tight text-white">
              CLASSIFICADO PARA A FASE {raceState.currentRound + 1}!
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xs">
              Você cruzou entre os {raceState.maxQualified} mais rápidos e avançou no torneio!
            </p>

            {/* Round Summary Card */}
            <div className="w-full bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3 my-4 grid grid-cols-2 gap-3 text-left">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Seu Tempo</span>
                <div className="text-lg font-black font-mono text-emerald-300">
                  {formatTime(raceState.timeElapsed)}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Eliminados</span>
                <div className="text-lg font-black font-mono text-rose-400 flex items-center gap-1">
                  <Skull className="w-4 h-4 text-rose-400" />
                  <span>{raceState.toEliminateCount} jogadores</span>
                </div>
              </div>
            </div>

            {/* List of Eliminated Runners in this Round */}
            {raceState.eliminatedRunners.length > 0 && (
              <div className="w-full bg-slate-950/60 rounded-xl p-2.5 border border-slate-800 text-left mb-4">
                <span className="text-[10px] text-rose-400 uppercase font-bold block mb-1">
                  Corredores Eliminados nesta Rodada:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {raceState.eliminatedRunners.map((name, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 bg-rose-950/60 border border-rose-800/60 text-rose-300 text-[10px] rounded font-medium"
                    >
                      💀 {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Auto-advance Countdown Banner */}
            <div className="flex items-center justify-between w-full px-3 py-2 bg-slate-800/60 border border-slate-700/60 rounded-xl mb-4">
              <span className="text-xs text-slate-300">Iniciando próxima fase em:</span>
              <span className="text-sm font-black font-mono text-amber-300">
                {Math.max(1, Math.ceil(raceState.roundTransitionCountdown || 3))}s
              </span>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={onNextRound}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl cursor-pointer shadow-lg transition active:scale-95 text-xs uppercase tracking-wide"
              >
                <span>Avançar Imediatamente</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STATE 2: ELIMINATED SCREEN MODAL */}
      {/* ------------------------------------------------------------- */}
      {raceState.roundStatus === 'eliminated' && (
        <div className="fixed inset-0 pointer-events-auto z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in zoom-in-95 duration-200">
          <div className="w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-rose-500 rounded-3xl p-6 shadow-[0_0_50px_rgba(244,63,94,0.5)] text-center text-white flex flex-col items-center">
            {/* Header Icon */}
            <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center text-3xl shadow-inner mb-3">
              💀
            </div>

            <span className="px-3 py-1 bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-black uppercase tracking-wider rounded-lg mb-2">
              Fora do Torneio
            </span>

            <h2 className="text-2xl font-black tracking-tight text-white">
              VOCÊ FOI ELIMINADO!
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xs">
              Você não conseguiu cruzar entre as {raceState.maxQualified} vagas da{' '}
              {roundInfo.title} antes do tempo esgotar!
            </p>

            {/* Stats Card */}
            <div className="w-full bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3 my-4 grid grid-cols-2 gap-3 text-left">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Fase Alcançada</span>
                <div className="text-lg font-black font-mono text-amber-300">
                  {raceState.currentRound} / {raceState.totalRounds}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Tempo de Prova</span>
                <div className="text-lg font-black font-mono text-slate-300">
                  {formatTime(raceState.timeElapsed)}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={onRestartRace}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-xl cursor-pointer shadow-lg transition active:scale-95 text-xs uppercase tracking-wide"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reiniciar Torneio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STATE 3: TOURNAMENT WON (CROWN CHAMPION) */}
      {/* ------------------------------------------------------------- */}
      {raceState.roundStatus === 'tournament_won' && (
        <div className="fixed inset-0 pointer-events-auto z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in zoom-in-95 duration-200">
          <div className="w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 shadow-[0_0_60px_rgba(251,191,36,0.7)] text-center text-white flex flex-col items-center">
            {/* Header Crown */}
            <div className="w-20 h-20 rounded-3xl bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center text-4xl shadow-inner mb-3 animate-bounce">
              👑
            </div>

            <span className="px-3.5 py-1 bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs font-black uppercase tracking-widest rounded-lg mb-2">
              Grande Vencedor • Campeão Supremo
            </span>

            <h2 className="text-3xl font-black tracking-tight text-amber-300">
              COROA CONQUISTADA!
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xs">
              Você superou todas as 4 fases eliminatórias do RUSH RUN e é o grande campeão da arena!
            </p>

            {/* Reward Card */}
            <div className="w-full bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 my-4 grid grid-cols-2 gap-3 text-left">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Tempo Final</span>
                <div className="text-xl font-black font-mono text-sky-300">
                  {formatTime(raceState.timeElapsed)}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Prêmio do Campeão</span>
                <div className="text-xl font-black font-mono text-emerald-400 flex items-center gap-1">
                  <span>+$500</span>
                  <span className="text-xs">BloxCoins</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={onRestartRace}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl cursor-pointer shadow-[0_0_24px_rgba(250,204,21,0.6)] transition active:scale-95 text-xs uppercase tracking-wider"
              >
                <Award className="w-4 h-4" />
                <span>Jogar Novo Torneio</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
