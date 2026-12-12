/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { OFFICIAL_BRAND_ASSETS } from './OfficialBrandAssets';

interface BlockBuilders3DClockProps {
  className?: string;
  size?: number; // artwork box size in px (proportional 1312x1199 aspect preserved via object-contain)
  compact?: boolean;
}

export const BlockBuilders3DClock: React.FC<BlockBuilders3DClockProps> = ({
  className = '',
  size = 180,
  compact = false,
}) => {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const timeString24h = time.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const tzLabel = (() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return tz ? tz.split('/').pop()?.replace(/_/g, ' ') || 'Local' : 'Local';
    } catch {
      return 'Local';
    }
  })();

  return (
    <div
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
      title={`Relógio Oficial BLOCKBUILDERS — Horário Local: ${timeString24h} (${tzLabel})`}
    >
      {/* Official Attached BLOCKBUILDERS Clock Artwork — 100% preserved without distortion, filters or covering SVG hands */}
      <div
        className="relative flex items-center justify-center rounded-2xl bg-slate-950/95 p-1.5 border border-sky-400/25 shadow-lg overflow-hidden"
        style={{ width: size, height: Math.round(size * (1199 / 1312)) }}
      >
        <img
          src={OFFICIAL_BRAND_ASSETS.clock}
          alt="Relógio Oficial BLOCKBUILDERS"
          className="w-full h-full object-contain select-none pointer-events-none"
          draggable={false}
        />
      </div>

      {/* Clean Synchronized Real-Time Local Clock Layer (Non-Destructive) */}
      <div
        className={`mt-2 w-full rounded-xl bg-slate-950/95 border border-sky-400/40 shadow-md text-center ${
          compact ? 'px-2 py-1' : 'px-3 py-1.5'
        }`}
        style={{ maxWidth: Math.max(size, 132) }}
      >
        <div
          className={`font-black text-white tabular-nums tracking-wider ${
            compact ? 'text-xs' : 'text-sm'
          }`}
        >
          {timeString24h}
        </div>
        <div
          className={`font-bold text-cyan-300 uppercase tracking-wide truncate ${
            compact ? 'text-[8.5px]' : 'text-[10px]'
          }`}
        >
          Fuso: {tzLabel}
        </div>
      </div>
    </div>
  );
};
