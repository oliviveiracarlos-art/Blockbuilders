import React, { useState } from 'react';
import { X, Sparkles, Check, Palette, Shirt, Smile, Shield, Cat } from 'lucide-react';
import { AvatarConfig } from '../../types/game';
import { OFFICIAL_CHARACTERS, applyOfficialCharacterToConfig } from '../../data/officialCharacters';

interface AvatarShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AvatarConfig;
  onSaveConfig: (newConfig: AvatarConfig) => void;
}

export const AvatarShopModal: React.FC<AvatarShopModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
}) => {
  const [current, setCurrent] = useState<AvatarConfig>({ ...config });
  const [activeTab, setActiveTab] = useState<'presets' | 'colors' | 'hats' | 'faces' | 'accessories' | 'pets'>('presets');

  if (!isOpen) return null;

  const handleUpdate = (partial: Partial<AvatarConfig>) => {
    const updated = { ...current, ...partial };
    setCurrent(updated);
    onSaveConfig(updated);
  };

  const colorPalette = [
    '#facc15', // Classic Yellow
    '#0284c7', // Classic Roblox Blue
    '#16a34a', // Classic Roblox Green
    '#dc2626', // Red
    '#18181b', // Black / Dark
    '#f8fafc', // White
    '#9333ea', // Purple
    '#ea580c', // Orange
    '#06b6d4', // Cyan
    '#fed7aa', // Peach Skin Tone
    '#78350f', // Brown
    '#e2e8f0', // Silver / Light Grey
  ];

  const presets: { name: string; desc: string; cfg: Partial<AvatarConfig>; icon: string }[] = [
    {
      name: 'Classic Noob',
      desc: 'O avatar clássico amarelo, azul e verde do Roblox!',
      icon: '🟡',
      cfg: {
        headColor: '#facc15',
        torsoColor: '#0284c7',
        leftArmColor: '#facc15',
        rightArmColor: '#facc15',
        leftLegColor: '#16a34a',
        rightLegColor: '#16a34a',
        hat: 'none',
        face: 'smile',
        accessory: 'none',
        pet: 'none',
      },
    },
    {
      name: 'Cyber Dominus',
      desc: 'Capuz do vazio, olhos roxos brilhantes e asas demoníacas',
      icon: '👾',
      cfg: {
        headColor: '#09090b',
        torsoColor: '#18181b',
        leftArmColor: '#18181b',
        rightArmColor: '#18181b',
        leftLegColor: '#18181b',
        rightLegColor: '#18181b',
        hat: 'dominus',
        face: 'beast',
        accessory: 'wings_demon',
        pet: 'robot',
      },
    },
    {
      name: 'Valkyrie Champion',
      desc: 'Elmo lendário com asas de anjo e pet dragão',
      icon: '👑',
      cfg: {
        headColor: '#fed7aa',
        torsoColor: '#7c3aed',
        leftArmColor: '#7c3aed',
        rightArmColor: '#7c3aed',
        leftLegColor: '#0f172a',
        rightLegColor: '#0f172a',
        hat: 'valkyrie',
        face: 'chill',
        accessory: 'wings_angel',
        pet: 'dragon',
      },
    },
    {
      name: 'Samurai Ninja',
      desc: 'Capacete Kabuto, Katana nas costas e olhos de ninja',
      icon: '🥷',
      cfg: {
        headColor: '#fed7aa',
        torsoColor: '#dc2626',
        leftArmColor: '#18181b',
        rightArmColor: '#18181b',
        leftLegColor: '#18181b',
        rightLegColor: '#18181b',
        hat: 'samurai',
        face: 'ninja',
        accessory: 'sword_back',
        pet: 'doge',
      },
    },
  ];

  const hats: { id: AvatarConfig['hat']; label: string; desc: string }[] = [
    { id: 'none', label: 'Sem Chapéu', desc: 'Cabeça clássica limpa com stud' },
    { id: 'fedora', label: 'Classic Fedora', desc: 'O estiloso chapéu fedora com fita dourada' },
    { id: 'dominus', label: 'Dominus Void', desc: 'O capuz mais raro e temido com olhos brilhantes' },
    { id: 'valkyrie', label: 'Valkyrie Helm', desc: 'Elmo mitológico com asas douradas' },
    { id: 'tophat', label: 'Sparkle Top Hat', desc: 'Cartola de luxo com detalhes em azul safira' },
    { id: 'cap', label: 'Boné Vermelho', desc: 'Boné esportivo clássico' },
    { id: 'antlers', label: 'Galhadas de Gelo', desc: 'Chifres azuis brilhantes de cristal' },
    { id: 'samurai', label: 'Kabuto Samurai', desc: 'Elmo com brasão crescente de ouro' },
  ];

  const faces: { id: AvatarConfig['face']; label: string; icon: string }[] = [
    { id: 'smile', label: 'Classic Smile', icon: '🙂' },
    { id: 'chill', label: 'Epic Chill', icon: '😎' },
    { id: 'wink', label: 'Silly Wink', icon: '😜' },
    { id: 'beast', label: 'Beast Grin', icon: '😈' },
    { id: 'ninja', label: 'Ninja Eyes', icon: '🥷' },
  ];

  const accessories: { id: AvatarConfig['accessory']; label: string; icon: string }[] = [
    { id: 'none', label: 'Nenhum', icon: '🚫' },
    { id: 'sword_back', label: 'Katana nas Costas', icon: '🗡️' },
    { id: 'wings_angel', label: 'Asas de Anjo', icon: '🪽' },
    { id: 'wings_demon', label: 'Asas de Demônio', icon: '🦇' },
  ];

  const pets: { id: AvatarConfig['pet']; label: string; icon: string }[] = [
    { id: 'none', label: 'Sem Pet', icon: '🚫' },
    { id: 'doge', label: 'Mini Doge', icon: '🐕' },
    { id: 'dragon', label: 'Mini Dragão', icon: '🐉' },
    { id: 'robot', label: 'Cyber Bot', icon: '🤖' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 select-none">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <h2 className="text-base font-extrabold tracking-wide">
              Estúdio de Avatar & Customização
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center px-4 pt-2 border-b border-slate-800 bg-slate-850 overflow-x-auto gap-1 text-xs">
          {[
            { id: 'presets', label: 'Presets', icon: <Sparkles className="w-3.5 h-3.5" /> },
            { id: 'colors', label: 'Cores do Corpo', icon: <Palette className="w-3.5 h-3.5" /> },
            { id: 'hats', label: 'Chapéus & Capuzes', icon: <Shirt className="w-3.5 h-3.5" /> },
            { id: 'faces', label: 'Rostos', icon: <Smile className="w-3.5 h-3.5" /> },
            { id: 'accessories', label: 'Costas', icon: <Shield className="w-3.5 h-3.5" /> },
            { id: 'pets', label: 'Pets', icon: <Cat className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-1.5 px-3 py-2 border-b-2 font-bold cursor-pointer transition shrink-0 ${
                activeTab === tab.id
                  ? 'border-purple-500 text-purple-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* TAB 1: PRESETS + 7 PERSONAGENS OFICIAIS */}
          {activeTab === 'presets' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-sky-300 mb-2">
                  Personagens Oficiais BLOCKBUILDERS (7 Modelos)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {OFFICIAL_CHARACTERS.map((char) => {
                    const isSelected = current.officialCharacterId === char.id && !current.equippedSkinId;
                    return (
                      <button
                        key={char.id}
                        onClick={() => {
                          const next = applyOfficialCharacterToConfig(current, char.id);
                          setCurrent(next);
                          onSaveConfig(next);
                        }}
                        className={`p-2.5 rounded-xl border text-center transition cursor-pointer flex flex-col items-center ${
                          isSelected
                            ? 'bg-sky-950/70 border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                            : 'bg-slate-800 border-slate-700 hover:border-sky-400/60'
                        }`}
                      >
                        <img
                          src={char.frontImage}
                          alt={char.shortName}
                          className="h-20 w-auto object-contain mb-1.5"
                        />
                        <div className="font-extrabold text-xs text-white leading-tight">
                          {char.shortName}
                        </div>
                        <div className="text-[10px] text-slate-400 line-clamp-1">
                          {char.roleTitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="text-xs font-black uppercase tracking-wider text-purple-300 pt-1">
                Estilos & Combinações Extras
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {presets.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleUpdate(preset.cfg)}
                    className="flex items-start gap-3 p-3.5 bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-purple-500 rounded-xl text-left transition cursor-pointer group"
                  >
                    <span className="text-3xl p-2 bg-slate-900 rounded-lg group-hover:scale-110 transition">
                      {preset.icon}
                    </span>
                    <div>
                      <div className="font-extrabold text-sm text-slate-100 group-hover:text-purple-300">
                        {preset.name}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                        {preset.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: COLORS */}
          {activeTab === 'colors' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-400">
                Pinte cada membro do corpo individualmente no clássico estilo bloco do Roblox:
              </div>

              {[
                { label: 'Cabeça', key: 'headColor' as const },
                { label: 'Tronco / Camisa', key: 'torsoColor' as const },
                { label: 'Braço Esquerdo', key: 'leftArmColor' as const },
                { label: 'Braço Direito', key: 'rightArmColor' as const },
                { label: 'Perna Esquerda', key: 'leftLegColor' as const },
                { label: 'Perna Direita', key: 'rightLegColor' as const },
              ].map((limb) => (
                <div key={limb.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-slate-800/60 rounded-xl">
                  <span className="text-xs font-bold text-slate-300 w-32">{limb.label}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {colorPalette.map((col) => (
                      <button
                        key={col}
                        onClick={() => handleUpdate({ [limb.key]: col })}
                        className={`w-6 h-6 rounded-md border-2 transition cursor-pointer ${
                          current[limb.key] === col
                            ? 'border-white scale-110 shadow-[0_0_8px_white]'
                            : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: HATS */}
          {activeTab === 'hats' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {hats.map((hat) => (
                <button
                  key={hat.id}
                  onClick={() => handleUpdate({ hat: hat.id })}
                  className={`flex items-center justify-between p-3 rounded-xl border text-left transition cursor-pointer ${
                    current.hat === hat.id
                      ? 'bg-purple-950/60 border-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                      : 'bg-slate-800 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm text-slate-200">{hat.label}</div>
                    <div className="text-xs text-slate-400">{hat.desc}</div>
                  </div>
                  {current.hat === hat.id && <Check className="w-5 h-5 text-purple-400" />}
                </button>
              ))}
            </div>
          )}

          {/* TAB 4: FACES */}
          {activeTab === 'faces' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {faces.map((f) => (
                <button
                  key={f.id}
                  onClick={() => handleUpdate({ face: f.id })}
                  className={`flex flex-col items-center p-3 rounded-xl border text-center transition cursor-pointer ${
                    current.face === f.id
                      ? 'bg-purple-950/60 border-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                      : 'bg-slate-800 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span className="text-3xl mb-1">{f.icon}</span>
                  <span className="text-xs font-bold text-slate-200">{f.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* TAB 5: ACCESSORIES */}
          {activeTab === 'accessories' && (
            <div className="grid grid-cols-2 gap-3">
              {accessories.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => handleUpdate({ accessory: acc.id })}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    current.accessory === acc.id
                      ? 'bg-purple-950/60 border-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                      : 'bg-slate-800 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span className="text-2xl">{acc.icon}</span>
                  <span className="text-xs font-bold text-slate-200">{acc.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* TAB 6: PETS */}
          {activeTab === 'pets' && (
            <div className="grid grid-cols-2 gap-3">
              {pets.map((pet) => (
                <button
                  key={pet.id}
                  onClick={() => handleUpdate({ pet: pet.id })}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    current.pet === pet.id
                      ? 'bg-purple-950/60 border-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                      : 'bg-slate-800 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span className="text-2xl">{pet.icon}</span>
                  <span className="text-xs font-bold text-slate-200">{pet.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 bg-slate-800/90 border-t border-slate-700">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow cursor-pointer transition active:scale-95"
          >
            Pronto! Jogar com Avatar
          </button>
        </div>
      </div>
    </div>
  );
};
