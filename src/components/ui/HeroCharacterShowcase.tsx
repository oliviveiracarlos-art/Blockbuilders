/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Trophy,
  Gamepad2,
  CheckCircle,
  Star,
  Edit3,
  ChevronRight,
  RotateCw,
} from 'lucide-react';
import { AvatarConfig } from '../../types/game';
import { OFFICIAL_CHARACTERS, OfficialCharacter } from '../../data/officialCharacters';

interface HeroCharacterShowcaseProps {
  avatarConfig: AvatarConfig;
  playerName?: string;
  playerLevel?: number;
  coins?: number;
  stars?: number;
  gamesPlayed?: number;
  achievementsCount?: number;
  selectedCharacterId?: string;
  onSelectCharacter?: (char: OfficialCharacter) => void;
  onOpenProfileModal: () => void;
  onOpenShop: () => void;
}

export const HeroCharacterShowcase: React.FC<HeroCharacterShowcaseProps> = ({
  avatarConfig,
  playerName = 'PlayerBR',
  playerLevel = 35,
  coins = 2850,
  stars = 12450,
  gamesPlayed = 120,
  achievementsCount = 25,
  selectedCharacterId = 'char1',
  onSelectCharacter,
  onOpenProfileModal,
  onOpenShop,
}) => {
  const [showBackView, setShowBackView] = useState(false);

  const activeOfficialId = avatarConfig.officialCharacterId || selectedCharacterId || 'char1';
  const activeChar =
    OFFICIAL_CHARACTERS.find((c) => c.id === activeOfficialId) || OFFICIAL_CHARACTERS[0];

  return (
    <div
      className="relative w-full h-full rounded-[24px] p-3.5 sm:p-4 flex flex-col justify-between overflow-hidden select-none border-[2.5px] border-white/90 shadow-[0_14px_34px_rgba(3,22,70,0.5),inset_0_2px_6px_rgba(255,255,255,0.95)]"
      style={{
        background:
          'linear-gradient(180deg, rgba(235, 247, 255, 0.92) 0%, rgba(202, 232, 255, 0.88) 55%, rgba(182, 221, 255, 0.9) 100%)',
        backdropFilter: 'blur(14px)',
      }}
    >
      {/* Subtle top-left glass reflection */}
      <div className="absolute -top-10 -left-10 w-44 h-44 bg-white/40 rounded-full blur-2xl pointer-events-none" />

      {/* Main Split: Standing Official Character (Left) + Player Stats (Right) */}
      <div className="relative z-10 flex-1 flex items-stretch gap-2 min-h-[205px] sm:min-h-[250px]">
        {/* LEFT: Full-body Official Climbie Character Artwork */}
        <div className="relative w-[44%] sm:w-[46%] flex flex-col items-center justify-end pb-7">
          {/* Floor Shadow beneath sneakers */}
          <div className="w-[75%] h-3 rounded-full bg-[#0c2659]/30 blur-[3px] absolute bottom-7 pointer-events-none" />

          <img
            src={showBackView ? activeChar.backImage : activeChar.frontImage}
            alt={activeChar.name}
            onClick={() => setShowBackView((prev) => !prev)}
            title={`${activeChar.shortName} • Clique para ver ${showBackView ? 'Frente' : 'Costas'}`}
            className="relative z-10 max-h-[190px] sm:max-h-[275px] w-auto object-contain cursor-pointer drop-shadow-[0_8px_14px_rgba(12,35,85,0.28)] transition-transform duration-300 hover:scale-[1.03]"
          />

          {/* Top-left View Flip Button (Frente / Costas) */}
          <div className="absolute top-0 left-0 flex items-center gap-1 z-20">
            <button
              onClick={() => setShowBackView((prev) => !prev)}
              title={showBackView ? 'Ver Frente do Modelo' : 'Ver Costas do Modelo'}
              className="px-1.5 h-6 rounded-full bg-white/85 hover:bg-white text-[#12377a] border border-[#82c6ff] flex items-center gap-1 shadow-sm cursor-pointer transition active:scale-90 text-[9px] font-black"
            >
              <RotateCw className="w-2.5 h-2.5" />
              <span>{showBackView ? 'Costas' : 'Frente'}</span>
            </button>
          </div>

          {/* Bottom 7-Model Official Avatar Quick Selector Strip */}
          {onSelectCharacter && (
            <div className="absolute bottom-0 inset-x-0 flex items-center justify-center flex-wrap gap-1 z-20">
              {OFFICIAL_CHARACTERS.map((char) => {
                const isSelected = char.id === activeChar.id;
                return (
                  <button
                    key={char.id}
                    onClick={() => onSelectCharacter(char)}
                    title={`${char.shortName} — ${char.outfitSummary}`}
                    className={`w-6 h-6 rounded-full overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? 'scale-110 shadow-md ring-2 ring-[#126ae0]/60'
                        : 'border-white/80 opacity-75 hover:opacity-100 hover:scale-105'
                    }`}
                    style={{
                      borderColor: isSelected ? char.accentColor : undefined,
                    }}
                  >
                    <img
                      src={char.avatarImage}
                      alt={char.shortName}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Player Info, XP Bar, Currencies & Achievements */}
        <div className="w-[56%] sm:w-[54%] flex flex-col justify-between py-1 pl-1 min-w-0">
          {/* Name & Level + XP */}
          <div>
            <h3 className="text-[16px] sm:text-[21px] font-black text-[#0a214d] tracking-tight leading-tight truncate">
              {playerName}
            </h3>
            <div className="flex items-center justify-between gap-1 leading-tight">
              <span className="text-[12px] sm:text-[13px] font-extrabold text-[#193b75]">
                Nível {playerLevel}
              </span>
              <span
                className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full text-white shadow-sm truncate"
                style={{ backgroundColor: activeChar.accentColor }}
              >
                {activeChar.shortName}
              </span>
            </div>

            {/* Progress Bar + 72% */}
            <div className="mt-1.5 flex items-center gap-1.5">
              <div className="flex-1 h-2.5 bg-[#9ec5eb] rounded-full overflow-hidden border border-white/70 shadow-inner">
                <div
                  className="h-full bg-gradient-to-r from-[#2ec4ff] to-[#1272eb] rounded-full"
                  style={{ width: '72%' }}
                />
              </div>
              <span className="text-[11px] font-extrabold text-[#122e61]">72%</span>
            </div>
          </div>

          {/* 5 Stats Rows matching Reference Image 1 */}
          <div className="flex flex-col gap-1.5 my-2">
            {/* Coins */}
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-gradient-to-b from-[#ffe259] to-[#eab308] border border-[#b45309]/40 flex items-center justify-center text-[10px] font-black text-[#78350f] shadow-sm shrink-0">
                $
              </div>
              <span className="text-[14px] font-black text-[#0a214d] font-sans tracking-tight">
                {coins.toLocaleString('pt-BR')}
              </span>
            </div>

            {/* Stars */}
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-[#9333ea] fill-[#a855f7] drop-shadow-sm shrink-0" />
              <span className="text-[14px] font-black text-[#0a214d] tracking-tight">
                {stars.toLocaleString('pt-BR')}
              </span>
            </div>

            {/* Games */}
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-[#2c4f8a] fill-[#2c4f8a]/20 shrink-0" />
              <span className="text-[12.5px] font-bold text-[#102957]">
                <strong className="font-black">{gamesPlayed}</strong> Jogos
              </span>
            </div>

            {/* Achievements */}
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#d97706] fill-[#f59e0b] shrink-0" />
              <span className="text-[12.5px] font-bold text-[#102957]">
                <strong className="font-black">{achievementsCount}</strong> Conquistas
              </span>
            </div>

            {/* Verified Creator */}
            <div className="flex items-center gap-2 pt-0.5">
              <CheckCircle className="w-5 h-5 text-white fill-[#1d8cf8] shrink-0" />
              <span className="text-[12px] font-bold text-[#102957] leading-tight">
                Criador Verificado
              </span>
            </div>
          </div>

          {/* Glossy Royal Blue Edit Profile Button */}
          <button
            onClick={onOpenShop}
            className="w-full py-2 px-3 rounded-full bg-gradient-to-b from-[#218bff] via-[#126ae0] to-[#0846a8] hover:from-[#389bff] hover:to-[#0d54c4] border-[1.5px] border-[#8ce0ff] text-white font-extrabold text-[12px] shadow-[0_4px_12px_rgba(10,65,168,0.45),inset_0_1px_1px_rgba(255,255,255,0.65)] flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-95"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Editar Perfil</span>
          </button>
        </div>
      </div>

      {/* Bottom Link Bar: Ver Perfil Completo > */}
      <button
        onClick={onOpenProfileModal}
        className="relative z-10 w-full mt-2 py-2 rounded-2xl bg-white/55 hover:bg-white/80 border border-white/80 text-[#0c2759] font-extrabold text-[13px] transition-all flex items-center justify-center gap-1 cursor-pointer shadow-sm active:scale-[0.99]"
      >
        <span>Ver Perfil Completo</span>
        <ChevronRight className="w-4 h-4 stroke-[2.5]" />
      </button>
    </div>
  );
};
