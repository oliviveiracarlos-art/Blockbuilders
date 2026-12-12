import React from 'react';
import {
  PlusCircle,
  Trash2,
  Wind,
  Castle,
  Sparkles,
  RotateCcw,
  Gauge,
  Compass,
  Cog,
  DoorClosed,
  Zap,
} from 'lucide-react';
import { SandboxBlock, SandboxToolMode } from '../../types/game';

interface SandboxToolbarProps {
  currentAction: SandboxToolMode;
  onChangeAction: (act: SandboxToolMode) => void;
  selectedMaterial: SandboxBlock['materialType'];
  onChangeMaterial: (mat: SandboxBlock['materialType']) => void;
  selectedColor: string;
  onChangeColor: (col: string) => void;
  isFlying: boolean;
  onToggleFly: () => void;
  isDriving: boolean;
  onToggleDrive: () => void;
  onSpawnVehicle: () => void;
  onSpawnCatapult: () => void;
  onSpawnDoor: () => void;
  onSpawnRotor: () => void;
  onLoadPreset: (preset: 'machines' | 'castle' | 'parkour') => void;
  onClearAll: () => void;
  firstConstraintBlock: string | null;
}

export const SandboxToolbar: React.FC<SandboxToolbarProps> = ({
  currentAction,
  onChangeAction,
  selectedMaterial,
  onChangeMaterial,
  selectedColor,
  onChangeColor,
  isFlying,
  onToggleFly,
  isDriving,
  onToggleDrive,
  onSpawnVehicle,
  onSpawnCatapult,
  onSpawnDoor,
  onSpawnRotor,
  onLoadPreset,
  onClearAll,
  firstConstraintBlock,
}) => {
  const materials: { id: SandboxBlock['materialType']; label: string; icon: string }[] = [
    { id: 'stud', label: 'Stud Plástico', icon: '🧱' },
    { id: 'neon', label: 'Neon Brilhante', icon: '💡' },
    { id: 'bouncy', label: 'Pula-Pula', icon: '🌀' },
    { id: 'lava', label: 'Lava Letal', icon: '🔥' },
    { id: 'glass', label: 'Vidro Cristal', icon: '🪟' },
  ];

  const colors = [
    '#3b82f6', // Blue
    '#ef4444', // Red
    '#facc15', // Yellow
    '#22c55e', // Green
    '#06b6d4', // Cyan
    '#a855f7', // Purple
    '#f8fafc', // White
    '#1e293b', // Slate
  ];

  return (
    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 max-w-[96vw]">
      {/* Main Bar */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-900/90 border border-slate-700/80 rounded-xl shadow-2xl text-xs text-white select-none overflow-x-auto max-w-full">
        {/* Tool Action Modes */}
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg shrink-0">
          <button
            onClick={() => onChangeAction('block')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md font-bold cursor-pointer transition ${
              currentAction === 'block'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Colocar Blocos Normais"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Bloco</span>
          </button>

          {/* Spring Constraint */}
          <button
            onClick={() => onChangeAction('spring')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md font-bold cursor-pointer transition ${
              currentAction === 'spring'
                ? 'bg-cyan-600 text-white shadow'
                : 'text-slate-400 hover:text-cyan-300'
            }`}
            title="Ligar Mola Elástica entre dois blocos"
          >
            <span className="text-sm">🌀</span>
            <span>Mola</span>
          </button>

          {/* Hinge Joint */}
          <button
            onClick={() => onChangeAction('hinge')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md font-bold cursor-pointer transition ${
              currentAction === 'hinge'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-amber-300'
            }`}
            title="Ligar Junta Articulada / Motor (Hinge) entre dois blocos"
          >
            <Cog className="w-3.5 h-3.5 text-amber-400" />
            <span>Hinge</span>
          </button>

          {/* Delete tool */}
          <button
            onClick={() => onChangeAction('delete')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md font-bold cursor-pointer transition ${
              currentAction === 'delete'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Apagar Blocos e Conexões"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Apagar</span>
          </button>
        </div>

        {/* Drive Vehicle Quick Toggle */}
        <button
          onClick={onToggleDrive}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-bold cursor-pointer transition shrink-0 ${
            isDriving
              ? 'bg-emerald-600 border-emerald-400 text-white shadow-[0_0_12px_rgba(16,185,129,0.6)]'
              : 'bg-slate-800 border-slate-700 hover:bg-slate-750 text-emerald-300 hover:border-emerald-500'
          }`}
          title="Entrar ou Sair do Veículo Buggy 4x4 (Tecla E)"
        >
          <Gauge className="w-3.5 h-3.5" />
          <span>{isDriving ? 'Sair do Carro (E)' : 'Dirigir (E)'}</span>
        </button>

        {/* Quick Machines Spawners */}
        <div className="flex items-center gap-1 bg-slate-800/90 p-1 rounded-lg shrink-0">
          <button
            onClick={onSpawnVehicle}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-700/70 hover:bg-red-600/80 text-white font-semibold cursor-pointer transition text-[11px]"
            title="Spawnar Buggy 4x4 com 4 Molas e 4 Motores"
          >
            <span>🏎️</span>
            <span className="hidden md:inline">+Veículo</span>
          </button>
          <button
            onClick={onSpawnCatapult}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-700/70 hover:bg-purple-600/80 text-white font-semibold cursor-pointer transition text-[11px]"
            title="Spawnar Catapulta de Mola Interativa"
          >
            <span>🚀</span>
            <span className="hidden md:inline">+Catapulta</span>
          </button>
          <button
            onClick={onSpawnDoor}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-700/70 hover:bg-amber-600/80 text-white font-semibold cursor-pointer transition text-[11px]"
            title="Spawnar Porta Articulada de Saloon (Hinge)"
          >
            <DoorClosed className="w-3 h-3 text-amber-400" />
            <span className="hidden md:inline">+Porta</span>
          </button>
          <button
            onClick={onSpawnRotor}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-700/70 hover:bg-cyan-600/80 text-white font-semibold cursor-pointer transition text-[11px]"
            title="Spawnar Rotor Motorizado Contínuo"
          >
            <Zap className="w-3 h-3 text-cyan-400" />
            <span className="hidden md:inline">+Rotor</span>
          </button>
        </div>

        {/* Fly Mode Toggle */}
        <button
          onClick={onToggleFly}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer transition shrink-0 ${
            isFlying
              ? 'bg-purple-600 border-purple-400 text-white shadow-[0_0_10px_rgba(168,85,247,0.5)]'
              : 'bg-slate-800 border-slate-700 hover:bg-slate-750 text-slate-300'
          }`}
          title="Ativar Voo Livre (Tecla F)"
        >
          <Wind className="w-3.5 h-3.5" />
          <span>Voo {isFlying ? 'ON' : 'OFF'}</span>
        </button>

        {/* Material & Color (only when placing blocks) */}
        {currentAction === 'block' && (
          <>
            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg shrink-0">
              {materials.map((mat) => (
                <button
                  key={mat.id}
                  onClick={() => onChangeMaterial(mat.id)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                    selectedMaterial === mat.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>{mat.icon}</span>
                  <span className="hidden lg:inline">{mat.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-800 p-1.5 rounded-lg shrink-0">
              {colors.map((col) => (
                <button
                  key={col}
                  onClick={() => onChangeColor(col)}
                  className={`w-5 h-5 rounded-md border-2 transition cursor-pointer ${
                    selectedColor === col ? 'border-white scale-110 shadow' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </>
        )}

        {/* Presets & Clear */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onLoadPreset('machines')}
            className="flex items-center gap-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 font-semibold cursor-pointer transition"
            title="Carregar Laboratório de Máquinas e Veículos"
          >
            <Compass className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Máquinas</span>
          </button>
          <button
            onClick={() => onLoadPreset('castle')}
            className="flex items-center gap-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 font-semibold cursor-pointer transition"
            title="Carregar Castelo com Pátio para Veículos"
          >
            <Castle className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Castelo</span>
          </button>
          <button
            onClick={() => onLoadPreset('parkour')}
            className="flex items-center gap-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 font-semibold cursor-pointer transition"
            title="Carregar Pista de Saltos & Buggy"
          >
            <Sparkles className="w-3.5 h-3.5 text-pink-400" />
            <span className="hidden md:inline">Parkour</span>
          </button>
          <button
            onClick={onClearAll}
            className="p-1.5 bg-slate-800 hover:bg-red-900/60 border border-slate-700 hover:border-red-500 rounded-lg text-slate-300 hover:text-red-300 cursor-pointer transition"
            title="Limpar Todos os Blocos e Máquinas"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Constraint Selection Banner Indicator */}
      {firstConstraintBlock && (
        <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/95 text-slate-950 font-bold rounded-full shadow-lg border border-amber-300 text-xs animate-bounce">
          <span>🔗</span>
          <span>
            1º Bloco selecionado ({firstConstraintBlock})! Agora clique no 2º bloco para conectar{' '}
            {currentAction === 'spring' ? 'a Mola Elástica' : 'o Hinge Motorizado'}.
          </span>
        </div>
      )}
    </div>
  );
};
