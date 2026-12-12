/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Hammer, ShieldCheck, Sparkles, X } from 'lucide-react';
import { OFFICIAL_BRAND_ASSETS, OfficialCreatorSeal } from './OfficialBrandAssets';

interface CommunityCreatorBadgeProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  interactive?: boolean;
  className?: string;
  creatorName?: string;
  verified?: boolean;
}

export const CommunityCreatorBadge: React.FC<CommunityCreatorBadgeProps> = ({
  size = 'md',
  showLabel = false,
  interactive = true,
  className = '',
  creatorName = 'BLOCKBUILDERS Studios',
  verified = false,
}) => {
  const [showModal, setShowModal] = useState(false);

  // Never display the official seal for unverified creators/users
  if (!verified) return null;

  return (
    <>
      <div
        onClick={(e) => {
          if (interactive) {
            e.stopPropagation();
            setShowModal(true);
          }
        }}
        className={`inline-flex items-center gap-1.5 shrink-0 ${
          interactive
            ? 'cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-150'
            : ''
        } ${className}`}
        title={`Criador Oficial BLOCKBUILDERS — ${creatorName}`}
      >
        <OfficialCreatorSeal verified={true} size={size} />

        {showLabel && (
          <span className="text-[11px] font-black tracking-wide text-amber-300 uppercase whitespace-nowrap">
            Criador Oficial
          </span>
        )}
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border-2 border-amber-500/80 rounded-3xl shadow-2xl overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header with Official Verbatim Seal */}
            <div className="relative p-6 bg-gradient-to-b from-amber-950/50 via-slate-900 to-slate-900 border-b border-slate-800 text-center">
              <button
                onClick={() => setShowModal(false)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full cursor-pointer transition"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-28 h-28 mx-auto mb-3 select-none flex items-center justify-center">
                <img
                  src={OFFICIAL_BRAND_ASSETS.creatorSeal}
                  alt="Selo Criador Oficial BLOCK BUILDERS"
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              </div>

              <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-black uppercase tracking-wider mb-1">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>Selo Criador Oficial BLOCKBUILDERS</span>
              </div>

              <h3 className="text-xl font-black text-white">{creatorName}</h3>
              <p className="text-xs text-slate-400 mt-1">
                Certificação oficial concedida exclusivamente aos criadores e estúdios reconhecidos pela plataforma BLOCKBUILDERS.
              </p>
            </div>

            <div className="p-6 space-y-3 text-xs">
              <div className="flex items-start gap-3 p-3 bg-slate-800/80 rounded-2xl border border-slate-700/60">
                <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white text-sm">Reconhecimento Oficial</div>
                  <div className="text-slate-400 leading-relaxed">
                    Jogos publicados por criadores oficiais exibem o selo dourado nos cards, páginas do jogo, perfis e no Studio.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-slate-800/80 rounded-2xl border border-slate-700/60">
                <Hammer className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white text-sm">BLOCKBUILDERS Studio</div>
                  <div className="text-slate-400 leading-relaxed">
                    Construção 3D de mundos, arquitetura inteligente e cenários interativos verificados pela comunidade.
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowModal(false)}
                className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl font-black text-xs uppercase tracking-wider shadow-lg transition active:scale-95 cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
