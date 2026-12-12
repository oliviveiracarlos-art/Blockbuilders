import React from 'react';
import { Smile, Sparkles, X } from 'lucide-react';

interface EmoteWheelProps {
  isOpen: boolean;
  onClose: () => void;
  activeEmote: string | null;
  onSelectEmote: (emoteName: string) => void;
}

export const EmoteWheel: React.FC<EmoteWheelProps> = ({
  isOpen,
  onClose,
  activeEmote,
  onSelectEmote,
}) => {
  if (!isOpen) return null;

  const emotes = [
    { id: 'dance', label: 'Dança Épica (/e dance)', icon: '💃', desc: 'Passinhos sincronizados no ritmo' },
    { id: 'wave', label: 'Acenar (/e wave)', icon: '👋', desc: 'Cumprimente outros jogadores' },
    { id: 'cheer', label: 'Comemorar (/e cheer)', icon: '🙌', desc: 'Comemore uma vitória de fase' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 select-none">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 text-white">
        <div className="flex items-center justify-between pb-3 border-b border-slate-700 mb-3">
          <div className="flex items-center gap-1.5 font-bold text-sm">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Roda de Animações & Emotes</span>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded cursor-pointer">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="space-y-2">
          {emotes.map((e) => {
            const isActive = activeEmote === e.id;
            return (
              <button
                key={e.id}
                onClick={() => {
                  onSelectEmote(e.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-800 border-slate-700 hover:border-slate-500 hover:bg-slate-750'
                }`}
              >
                <span className="text-2xl p-1 bg-slate-900 rounded-lg">{e.icon}</span>
                <div>
                  <div className="font-bold text-xs">{e.label}</div>
                  <div className="text-[11px] text-slate-400">{e.desc}</div>
                </div>
              </button>
            );
          })}

          {activeEmote && (
            <button
              onClick={() => {
                onSelectEmote(activeEmote); // toggles off
                onClose();
              }}
              className="w-full py-2 bg-red-600/80 hover:bg-red-500 rounded-lg text-xs font-bold cursor-pointer transition mt-2"
            >
              Parar Emote Atual
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
