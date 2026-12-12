import React from 'react';
import { Sword, Zap, Orbit, Crosshair, Coffee, Hammer, ChevronDown, ChevronUp } from 'lucide-react';
import { InventoryItem } from '../../types/game';

interface HotbarProps {
  equippedToolId: string | null;
  onSelectTool: (toolId: string | null) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Hotbar: React.FC<HotbarProps> = ({
  equippedToolId,
  onSelectTool,
  isCollapsed,
  onToggleCollapse,
}) => {
  const tools: (InventoryItem & { key: string; iconComponent: React.ReactNode })[] = [
    {
      id: 'sword',
      name: 'Espada Blox',
      icon: '⚔️',
      type: 'weapon',
      description: 'Lâmina afiada para batalhas e duelo PVP',
      color: '#ef4444',
      key: '1',
      iconComponent: <Sword className="w-5 h-5 text-rose-400" />,
    },
    {
      id: 'speed_coil',
      name: 'Speed Coil',
      icon: '⚡',
      type: 'coil',
      description: 'Aumenta sua velocidade de corrida em 2.5x',
      color: '#06b6d4',
      key: '2',
      iconComponent: <Zap className="w-5 h-5 text-cyan-400" />,
    },
    {
      id: 'gravity_coil',
      name: 'Gravity Coil',
      icon: '🌌',
      type: 'coil',
      description: 'Pulo lunar super alto com baixa gravidade',
      color: '#d946ef',
      key: '3',
      iconComponent: <Orbit className="w-5 h-5 text-fuchsia-400" />,
    },
    {
      id: 'paintball',
      name: 'Paint Blaster',
      icon: '🔫',
      type: 'weapon',
      description: 'Dispara tiros coloridos com física e repulsão',
      color: '#3b82f6',
      key: '4',
      iconComponent: <Crosshair className="w-5 h-5 text-blue-400" />,
    },
    {
      id: 'cola',
      name: 'Bloxi-Cola',
      icon: '🥤',
      type: 'consumable',
      description: 'Beba para regenerar +50 de Vida',
      color: '#f97316',
      key: '5',
      iconComponent: <Coffee className="w-5 h-5 text-amber-400" />,
    },
    {
      id: 'build_tool',
      name: 'Ferramenta Build',
      icon: '🔨',
      type: 'tool',
      description: 'Coloque e quebre blocos no modo Sandbox',
      color: '#10b981',
      key: '6',
      iconComponent: <Hammer className="w-5 h-5 text-emerald-400" />,
    },
  ];

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center select-none pointer-events-auto">
      {/* Collapse / Zen Mode button */}
      <button
        onClick={onToggleCollapse}
        className="flex items-center gap-1 px-3 py-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 rounded-t-lg text-[11px] font-semibold text-slate-300 shadow cursor-pointer transition mb-[-1px]"
      >
        {isCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
            <span>Mostrar Mochila (Hotbar)</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            <span>Modo Cinema (Esconder)</span>
          </>
        )}
      </button>

      {/* Backpack slots */}
      {!isCollapsed && (
        <div className="flex items-center gap-2 p-2 bg-slate-900/95 border border-slate-700/80 rounded-xl shadow-2xl max-w-[94vw] overflow-x-auto">
          {tools.map((tool) => {
            const isEquipped = equippedToolId === tool.id;
            return (
              <button
                key={tool.id}
                onClick={() => onSelectTool(isEquipped ? null : tool.id)}
                className={`relative flex flex-col items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 transition-all cursor-pointer ${
                  isEquipped
                    ? 'bg-sky-950/80 border-sky-400 scale-105 shadow-[0_0_15px_rgba(56,189,248,0.4)]'
                    : 'bg-slate-800/90 border-slate-700 hover:border-slate-500 hover:bg-slate-750'
                }`}
                title={`${tool.name} - ${tool.description} (Tecla ${tool.key})`}
              >
                {/* Hotkey Number Badge in corner */}
                <span className="absolute top-1 left-1.5 text-[10px] font-mono font-extrabold text-slate-400">
                  {tool.key}
                </span>

                {/* Tool Icon */}
                <div className="mt-1">{tool.iconComponent}</div>

                {/* Tool Name Label */}
                <span className="text-[10px] font-bold text-slate-200 truncate max-w-[52px] mt-0.5">
                  {tool.name.split(' ')[0]}
                </span>

                {/* Active Indicator Bar */}
                {isEquipped && (
                  <div className="absolute -bottom-1 w-6 h-1 bg-sky-400 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
