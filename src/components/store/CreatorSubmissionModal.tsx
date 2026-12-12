/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SkinRarity, SkinCategory } from '../../types/store';
import { submitCreatorSkin } from '../../services/storeService';
import { soundEngine } from '../../audio/SoundEffects';

interface CreatorSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  creatorName?: string;
  onSubmissionSuccess?: () => void;
}

export const CreatorSubmissionModal: React.FC<CreatorSubmissionModalProps> = ({
  isOpen,
  onClose,
  creatorName = 'Criador Blox',
  onSubmissionSuccess,
}) => {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SkinCategory>('fantasy');
  const [rarity, setRarity] = useState<SkinRarity>('epic');
  const [torsoColor, setTorsoColor] = useState('#3b82f6');
  const [headColor, setHeadColor] = useState('#60a5fa');
  const [limbsColor, setLimbsColor] = useState('#1d4ed8');
  const [accentColor, setAccentColor] = useState('#fbbf24');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const getPriceForRarity = (r: SkinRarity): number => {
    switch (r) {
      case 'common': return 500;
      case 'rare': return 1200;
      case 'epic': return 2500;
      case 'legendary': return 5000;
      case 'mythic': return 9000;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Por favor, informe o nome do seu traje.');
      return;
    }
    if (!description.trim()) {
      setError('Descreva a história ou detalhes visuais da skin.');
      return;
    }

    try {
      submitCreatorSkin({
        skinName: name.trim(),
        creatorName: creatorName || 'Criador da Comunidade',
        creatorUid: 'guest_creator',
        rarity,
        suggestedPrice: getPriceForRarity(rarity),
        description: description.trim(),
        colorTheme: torsoColor,
        category,
      });

      soundEngine.playCoin();
      setSubmitted(true);
      setError(null);
      if (onSubmissionSuccess) onSubmissionSuccess();
    } catch {
      setError('Não foi possível enviar agora. Tente novamente.');
    }
  };

  const handleReset = () => {
    setName('');
    setTagline('');
    setDescription('');
    setSubmitted(false);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-gradient-to-b from-slate-900 via-indigo-950/90 to-slate-950 border-2 border-indigo-500/50 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-indigo-500/30 bg-indigo-950/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/file_0000000086a8820ea8f98eea3c788ae5_0011ea73.png"
              alt="Selo Criador Oficial BLOCK BUILDERS"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-white tracking-wider uppercase font-mono">
                  Envio de Skin para Criadores
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase bg-amber-500/20 text-amber-300 border border-amber-500/50">
                  30% Royalties
                </span>
              </div>
              <p className="text-xs text-indigo-200">
                Crie seu conceito original. Skins aprovadas entram no catálogo oficial com o selo verificado!
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800/80 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center transition-all font-bold"
          >
            ✕
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          {submitted ? (
            <div className="py-12 flex flex-col items-center text-center space-y-4 animate-scaleUp">
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-4xl shadow-[0_0_30px_rgba(16,185,129,0.5)]">
                ✨
              </div>
              <h3 className="text-2xl font-black text-white font-mono uppercase">
                Proposta Enviada com Sucesso!
              </h3>
              <p className="text-sm text-slate-300 max-w-md">
                Seu traje <strong className="text-amber-400">"{name}"</strong> entrou na fila de moderação oficial da comunidade. Assim que aprovado por nossos curadores, ele ficará disponível na aba <span className="text-indigo-300">Criadores</span> e você receberá 30% das BloxCoins de cada venda!
              </p>
              <div className="pt-4 flex gap-3">
                <button
                  onClick={handleReset}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-bold text-sm shadow-lg tracking-wider uppercase"
                >
                  Concluir e Voltar à Loja
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold">
                  ⚠️ {error}
                </div>
              )}

              {/* Basic Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1">
                    Nome da Skin *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Guerreiro de Neon, Mago Estelar..."
                    maxLength={32}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-indigo-500/30 text-white text-sm focus:outline-none focus:border-indigo-400 placeholder-slate-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1">
                    Frase de Efeito (Tagline)
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Ex: O campeão invicto das arenas cósmicas"
                    maxLength={48}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-indigo-500/30 text-white text-sm focus:outline-none focus:border-indigo-400 placeholder-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1">
                  Descrição & Detalhes do Traje *
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva acessórios (capa, chifres, capacete, asas), materiais e estilo visual para a equipe de arte..."
                  rows={3}
                  maxLength={250}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-900/80 border border-indigo-500/30 text-white text-sm focus:outline-none focus:border-indigo-400 placeholder-slate-500 resize-none"
                  required
                />
              </div>

              {/* Category & Rarity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1">
                    Categoria
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SkinCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-indigo-500/30 text-white text-sm focus:outline-none focus:border-indigo-400"
                  >
                    <option value="fantasy">Fantasia / Místico</option>
                    <option value="scifi">Ficção Científica / Cósmico</option>
                    <option value="animals">Animais Divertidos</option>
                    <option value="heroes">Guerreiros & Heróis</option>
                    <option value="funny">Engraçadas & Malucas</option>
                    <option value="seasonal">Sazonal / Comemorativo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1">
                    Raridade & Preço Sugerido
                  </label>
                  <select
                    value={rarity}
                    onChange={(e) => setRarity(e.target.value as SkinRarity)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-indigo-500/30 text-white text-sm focus:outline-none focus:border-indigo-400"
                  >
                    <option value="common">Comum — 500 BloxCoins</option>
                    <option value="rare">Rara — 1.200 BloxCoins</option>
                    <option value="epic">Épica — 2.500 BloxCoins</option>
                    <option value="legendary">Lendária — 5.000 BloxCoins</option>
                    <option value="mythic">Mítica — 9.000 BloxCoins</option>
                  </select>
                </div>
              </div>

              {/* Color Scheme Picker */}
              <div>
                <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-2">
                  Paleta de Cores do Traje
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-2xl bg-slate-900/60 border border-indigo-500/20">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={torsoColor}
                      onChange={(e) => setTorsoColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-xs text-slate-300 font-medium">Tronco</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={headColor}
                      onChange={(e) => setHeadColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-xs text-slate-300 font-medium">Cabeça</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={limbsColor}
                      onChange={(e) => setLimbsColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-xs text-slate-300 font-medium">Membros</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-xs text-slate-300 font-medium">Destaque</span>
                  </div>
                </div>
              </div>

              {/* Disclaimer */}
              <div className="p-3.5 rounded-2xl bg-indigo-950/60 border border-indigo-500/30 flex items-start gap-3">
                <span className="text-amber-400 text-lg">🛡️</span>
                <p className="text-xs text-indigo-200 leading-relaxed">
                  <strong>Diretrizes da Comunidade:</strong> Todo conteúdo passa por validação para assegurar conformidade com os modelos originais do Noob e termos de moderação. Ao enviar, você declara que a criação é original e autoriza o uso no ecossistema BLOCK BUILDERS.
                </p>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/30 flex items-center gap-2"
                >
                  <span>Enviar para Curadoria</span>
                  <span>🚀</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
