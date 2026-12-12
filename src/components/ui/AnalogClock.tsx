import React, { useEffect, useState } from 'react';

interface AnalogClockProps {
  size?: number; // diameter in px
  className?: string;
}

export const AnalogClock: React.FC<AnalogClockProps> = ({ size = 72, className = '' }) => {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    let animId: number;
    const update = () => {
      setTime(new Date());
      animId = requestAnimationFrame(update);
    };
    animId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animId);
  }, []);

  const hours = time.getHours();
  const minutes = time.getMinutes();
  const seconds = time.getSeconds();
  const millis = time.getMilliseconds();

  // Continuous smooth angles
  const secondAngle = ((seconds + millis / 1000) / 60) * 360;
  const minuteAngle = ((minutes + seconds / 60) / 60) * 360;
  const hourAngle = (((hours % 12) + minutes / 60) / 12) * 360;

  const center = size / 2;
  const radius = size / 2 - 3;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      title={`Horário local: ${time.toLocaleTimeString()}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          {/* Beveled Rim Gradient */}
          <radialGradient id="clockBevel" cx="50%" cy="50%" r="50%">
            <stop offset="85%" stopColor="#1e293b" />
            <stop offset="96%" stopColor="#475569" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>

          {/* Clock Face Gradient */}
          <radialGradient id="clockFace" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="70%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>

          {/* Red/Orange Accent for second hand */}
          <linearGradient id="secondHandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>

        {/* Outer Bezel Shadow */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="url(#clockFace)"
          stroke="url(#clockBevel)"
          strokeWidth="2.5"
          className="drop-shadow-lg"
        />

        {/* Subtle Inner Ring */}
        <circle
          cx={center}
          cy={center}
          r={radius * 0.85}
          fill="none"
          stroke="#334155"
          strokeWidth="0.75"
          strokeDasharray="2, 4"
          opacity="0.6"
        />

        {/* 12 Hour Ticks */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const isCardinal = deg % 90 === 0;
          const tickLen = isCardinal ? radius * 0.18 : radius * 0.1;
          const r1 = radius * 0.78;
          const r2 = r1 + tickLen;
          const rad = ((deg - 90) * Math.PI) / 180;
          const x1 = center + r1 * Math.cos(rad);
          const y1 = center + r1 * Math.sin(rad);
          const x2 = center + r2 * Math.cos(rad);
          const y2 = center + r2 * Math.sin(rad);

          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isCardinal ? '#f8fafc' : '#64748b'}
              strokeWidth={isCardinal ? 2 : 1}
              strokeLinecap="round"
            />
          );
        })}

        {/* Hour Hand */}
        <line
          x1={center}
          y1={center}
          x2={center + radius * 0.5 * Math.sin((hourAngle * Math.PI) / 180)}
          y2={center - radius * 0.5 * Math.cos((hourAngle * Math.PI) / 180)}
          stroke="#f1f5f9"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="drop-shadow"
        />

        {/* Minute Hand */}
        <line
          x1={center}
          y1={center}
          x2={center + radius * 0.72 * Math.sin((minuteAngle * Math.PI) / 180)}
          y2={center - radius * 0.72 * Math.cos((minuteAngle * Math.PI) / 180)}
          stroke="#94a3b8"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="drop-shadow"
        />

        {/* Second Hand (Smooth continuous rotation) */}
        <line
          x1={center - radius * 0.18 * Math.sin((secondAngle * Math.PI) / 180)}
          y1={center + radius * 0.18 * Math.cos((secondAngle * Math.PI) / 180)}
          x2={center + radius * 0.82 * Math.sin((secondAngle * Math.PI) / 180)}
          y2={center - radius * 0.82 * Math.cos((secondAngle * Math.PI) / 180)}
          stroke="url(#secondHandGrad)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Center Cap / Pin */}
        <circle cx={center} cy={center} r={3} fill="#f97316" stroke="#ffffff" strokeWidth="1" />
      </svg>
    </div>
  );
};
