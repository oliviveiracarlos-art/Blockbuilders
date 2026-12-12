import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Crosshair, Camera, DoorOpen, Droplet } from 'lucide-react';

interface TouchControlsProps {
  onJoystickMove: (vec: { x: number; y: number }) => void;
  onJumpPress: () => void;
  onActionPress: () => void;
  onActionStart?: () => void;
  onActionEnd?: () => void;
  onToggleCamera?: () => void;
  onInteractPress?: () => void;
  interactLabel?: string | null;
  actionMode?: 'spray' | 'attack';
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onJoystickMove,
  onJumpPress,
  onActionPress,
  onActionStart,
  onActionEnd,
  onToggleCamera,
  onInteractPress,
  interactLabel,
  actionMode = 'attack',
}) => {
  const joystickRef = useRef<HTMLDivElement>(null);
  const activeTouchIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const checkTouchDevice = () => {
      const hasCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
      const hasTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 1024;
      setShowControls(Boolean(hasCoarse || hasTouch || isNarrow));
    };

    checkTouchDevice();
    window.addEventListener('resize', checkTouchDevice);
    return () => window.removeEventListener('resize', checkTouchDevice);
  }, []);

  if (!showControls) return null;

  const updateJoystickFromTouch = (touch: React.Touch) => {
    if (!joystickRef.current) return;
    const rect = joystickRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = touch.clientX - centerX;
    const dy = touch.clientY - centerY;

    const visualRadius = Math.max(24, rect.width / 2 - 10);
    const inputRadius = rect.width * 0.58;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    const visualDist = Math.min(dist, visualRadius);
    const knobX = Math.cos(angle) * visualDist;
    const knobY = Math.sin(angle) * visualDist;
    setKnobPos({ x: knobX, y: knobY });

    // Apply deadzone and smooth non-linear sensitivity curve
    const rawMag = Math.min(1, dist / inputRadius);
    const deadzone = 0.14;
    if (rawMag <= deadzone) {
      onJoystickMove({ x: 0, y: 0 });
      return;
    }

    const scaledMag = (rawMag - deadzone) / (1 - deadzone);
    const curvedMag = Math.pow(scaledMag, 1.45);
    onJoystickMove({
      x: Math.cos(angle) * curvedMag,
      y: Math.sin(angle) * curvedMag,
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (activeTouchIdRef.current === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      activeTouchIdRef.current = t.identifier;
      updateJoystickFromTouch(t);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (activeTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
        updateJoystickFromTouch(e.changedTouches[i]);
        break;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (activeTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
        activeTouchIdRef.current = null;
        setKnobPos({ x: 0, y: 0 });
        onJoystickMove({ x: 0, y: 0 });
        break;
      }
    }
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-30 select-none">
      {/* Virtual Joystick (Bottom Left - works in portrait AND landscape) */}
      <div
        ref={joystickRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-slate-950/55 border-2 border-white/25 pointer-events-auto flex items-center justify-center backdrop-blur-xs touch-none"
      >
        <div
          className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-sky-500/85 border-2 border-white shadow-lg pointer-events-none transition-transform duration-75"
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        />
      </div>

      {/* Action & Jump Buttons (Bottom Right) */}
      <div className="absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] flex items-end gap-2.5 sm:gap-3 pointer-events-auto">
        {interactLabel && onInteractPress && (
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onInteractPress();
            }}
            onClick={onInteractPress}
            className="h-12 px-3 rounded-2xl bg-amber-500/95 active:bg-amber-400 border-2 border-white shadow-xl flex items-center gap-1.5 text-slate-950 font-black text-xs cursor-pointer active:scale-95 touch-none"
            title={interactLabel}
          >
            <DoorOpen className="w-4 h-4" />
            <span>{interactLabel}</span>
          </button>
        )}

        {onToggleCamera && (
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onToggleCamera();
            }}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-900/80 active:bg-slate-700 border-2 border-white/30 shadow-xl flex items-center justify-center text-white cursor-pointer active:scale-95 touch-none"
            title="Alternar Câmera"
          >
            <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-sky-300" />
          </button>
        )}

        {/* Primary Action / Hold-to-Spray Button */}
        <button
          onTouchStart={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (onActionStart) onActionStart();
            else onActionPress();
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onActionEnd?.();
          }}
          onTouchCancel={(e) => {
            e.stopPropagation();
            onActionEnd?.();
          }}
          className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full border-2 border-white/85 shadow-xl flex items-center justify-center text-white cursor-pointer active:scale-95 touch-none ${
            actionMode === 'spray'
              ? 'bg-orange-500/90 active:bg-orange-400'
              : 'bg-rose-600/90 active:bg-rose-500'
          }`}
          title={actionMode === 'spray' ? 'Segurar para Pintar' : 'Ação'}
        >
          {actionMode === 'spray' ? (
            <Droplet className="w-6 h-6" />
          ) : (
            <Crosshair className="w-6 h-6" />
          )}
        </button>

        {/* Jump Button */}
        <button
          onTouchStart={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onJumpPress();
          }}
          className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-sky-600/90 active:bg-sky-500 border-2 border-white shadow-xl flex items-center justify-center text-white font-black text-sm cursor-pointer active:scale-95 touch-none"
          title="Pular"
        >
          <ArrowUp className="w-7 h-7 stroke-[3]" />
        </button>
      </div>
    </div>
  );
};
