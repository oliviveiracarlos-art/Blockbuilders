/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { OFFICIAL_BRAND_ASSETS } from './OfficialBrandAssets';

interface BlockBuilders3DCalendarProps {
  className?: string;
  size?: number; // artwork width/height in px (square 1:1 natural proportion)
  compact?: boolean;
}

const WEEKDAYS_PT_BR = [
  'DOMINGO',
  'SEGUNDA-FEIRA',
  'TERÇA-FEIRA',
  'QUARTA-FEIRA',
  'QUINTA-FEIRA',
  'SEXTA-FEIRA',
  'SÁBADO',
];

const MONTHS_PT_BR = [
  'JANEIRO',
  'FEVEREIRO',
  'MARÇO',
  'ABRIL',
  'MAIO',
  'JUNHO',
  'JULHO',
  'AGOSTO',
  'SETEMBRO',
  'OUTUBRO',
  'NOVEMBRO',
  'DEZEMBRO',
];

export const BlockBuilders3DCalendar: React.FC<BlockBuilders3DCalendarProps> = ({
  className = '',
  size = 180,
  compact = false,
}) => {
  const [currentDate, setCurrentDate] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentDate(new Date());
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const weekdayName = WEEKDAYS_PT_BR[currentDate.getDay()];
  const dayNumber = currentDate.getDate();
  const monthName = MONTHS_PT_BR[currentDate.getMonth()];
  const dayStr = dayNumber.toString().padStart(2, '0');
  const yearNum = currentDate.getFullYear();

  return (
    <div
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
      title={`Calendário Oficial BLOCKBUILDERS — Hoje (Horário Local): ${weekdayName}, ${dayStr} de ${monthName} de ${yearNum}`}
    >
      {/* Official Attached BLOCKBUILDERS Calendar Artwork — 100% preserved without distortion, filters or covering overlays */}
      <div
        className="relative flex items-center justify-center rounded-2xl bg-slate-950/95 p-1.5 border border-sky-400/25 shadow-lg overflow-hidden"
        style={{ width: size, height: size }}
      >
        <img
          src={OFFICIAL_BRAND_ASSETS.calendar}
          alt="Calendário Oficial BLOCKBUILDERS"
          className="w-full h-full object-contain select-none pointer-events-none"
          draggable={false}
        />
      </div>

      {/* Clean Synchronized Real-Time Local Date Layer (Non-Destructive) */}
      <div
        className={`mt-2 w-full rounded-xl bg-slate-950/95 border border-sky-400/40 shadow-md text-center ${
          compact ? 'px-2 py-1' : 'px-3 py-1.5'
        }`}
        style={{ maxWidth: Math.max(size, 132) }}
      >
        <div
          className={`font-extrabold text-sky-300 uppercase tracking-wide truncate ${
            compact ? 'text-[9px]' : 'text-[10px]'
          }`}
        >
          {weekdayName}
        </div>
        <div
          className={`font-black text-amber-300 tabular-nums tracking-tight ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {dayStr} DE {monthName} · {yearNum}
        </div>
      </div>
    </div>
  );
};
