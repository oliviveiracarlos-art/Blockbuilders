import React, { useEffect, useRef } from 'react';
import { GameMode } from '../../types/game';

interface GameModeAnimatedPreviewProps {
  modeId?: GameMode | 'store';
  mode?: GameMode | 'store' | string;
  className?: string;
}

export const GameModeAnimatedPreview: React.FC<GameModeAnimatedPreviewProps> = ({
  modeId,
  mode,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetMode = (modeId || mode || 'obby') as GameMode | 'store';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let t = 0;

    const drawAnimeMiniChar = (
      cx: number,
      feetY: number,
      shirtColor: string,
      hairColor: string,
      legPhase: number,
      armPhase: number,
      facing: 1 | -1 = 1,
      skinColor = '#fcd5b5'
    ) => {
      ctx.save();
      ctx.translate(cx, feetY);
      ctx.scale(facing, 1);

      const legSwing = Math.sin(legPhase) * 3.5;
      // Back & front articulated legs with rounded sneakers
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -9);
      ctx.lineTo(-2 - legSwing, -1);
      ctx.moveTo(2, -9);
      ctx.lineTo(2 + legSwing, -1);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(-2 - legSwing, -1, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.ellipse(2 + legSwing, -1, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered torso jacket/hoodie
      ctx.fillStyle = shirtColor;
      ctx.beginPath();
      ctx.roundRect(-4.5, -18, 9, 10, 3.5);
      ctx.fill();

      // Swinging arm
      ctx.strokeStyle = shirtColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(Math.sin(armPhase) * 4.5, -10);
      ctx.stroke();

      // Rounded anime head
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.arc(0, -23, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Expressive anime eyes
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(2.2, -22.5, 1.1, 0, Math.PI * 2);
      ctx.arc(-0.5, -22.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Spiky/curved anime hair silhouette
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.arc(0, -24.5, 5.5, Math.PI * 0.9, Math.PI * 2.15);
      ctx.lineTo(5.5, -23);
      ctx.lineTo(2, -25.5);
      ctx.lineTo(-1, -24);
      ctx.lineTo(-4.5, -22);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const render = () => {
      t += 0.02;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (targetMode === 'obby') {
        // --- MEGA OBBY PARKOUR PREVIEW ---
        // Dark cavern backdrop with lava gradient at bottom
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#090d16');
        grad.addColorStop(0.7, '#111827');
        grad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Animated bubbling lava layer
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 10) {
          const y = h - 16 + Math.sin(t * 3 + x * 0.05) * 4;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // Floating blocks in perspective
        const blocks = [
          { x: 30, y: 110, w: 42, h: 14, color: '#38bdf8' },
          { x: 80, y: 90, w: 38, h: 14, color: '#facc15' },
          { x: 130, y: 72 + Math.sin(t * 2) * 8, w: 44, h: 14, color: '#4ade80' }, // Moving platform
          { x: 185, y: 56, w: 40, h: 14, color: '#f43f5e' },
          { x: 235, y: 40, w: 50, h: 14, color: '#a855f7' },
        ];

        blocks.forEach((b) => {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, b.w, b.h, 3);
          ctx.fill();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          ctx.fillRect(b.x, b.y + b.h - 4, b.w, 4);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
          ctx.fillRect(b.x, b.y, b.w, 3);
        });

        // Rotating hazard spinner between blocks 2 and 3
        const spinnerX = 110;
        const spinnerY = 55;
        ctx.save();
        ctx.translate(spinnerX, spinnerY);
        ctx.rotate(t * 2.5);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-18, -3, 36, 6);
        ctx.fillRect(-3, -18, 6, 36);
        ctx.restore();

        // Animated Sculpted Runner hopping
        const jumpPhase = (t * 2.2) % (Math.PI * 2);
        const runnerBlock = blocks[Math.floor((t * 0.7) % 4)];
        const runnerX = runnerBlock.x + runnerBlock.w / 2;
        const runnerY = runnerBlock.y - Math.abs(Math.sin(jumpPhase)) * 14;
        drawAnimeMiniChar(runnerX, runnerY, '#1e293b', '#1e1b2e', t * 9, t * 9, 1);
      } else if (targetMode === 'party') {
        // --- RUSH RUN PREVIEW ---
        // Energetic pink/purple race course
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#1e1b4b');
        grad.addColorStop(1, '#831843');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Fast moving conveyor track
        const trackY = 95;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, trackY, w, 24);

        // Scrolling chevron stripes on conveyor
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3;
        const offset = (t * 60) % 20;
        for (let x = -20 + offset; x < w + 20; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, trackY + 4);
          ctx.lineTo(x + 8, trackY + 12);
          ctx.lineTo(x, trackY + 20);
          ctx.stroke();
        }

        // Swinging giant pendulum hammer
        const pendulumX = 140;
        const pendulumArm = 55;
        const angle = Math.sin(t * 3.2) * 0.75;
        const hammerX = pendulumX + Math.sin(angle) * pendulumArm;
        const hammerY = 15 + Math.cos(angle) * pendulumArm;

        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(pendulumX, 15);
        ctx.lineTo(hammerX, hammerY);
        ctx.stroke();

        ctx.fillStyle = '#e11d48';
        ctx.fillRect(hammerX - 10, hammerY - 8, 20, 16);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(hammerX - 4, hammerY - 4, 8, 8);

        // Multiple sculpted racers running
        const racers = [
          { x: ((t * 85) % (w + 40)) - 20, shirt: '#1e293b', hair: '#1e1b2e' },
          { x: (((t * 85) + 60) % (w + 40)) - 20, shirt: '#e2e8f0', hair: '#5a3222' },
          { x: (((t * 85) + 120) % (w + 40)) - 20, shirt: '#7e22ce', hair: '#ff70a6' },
        ];

        racers.forEach((r) => {
          const runBounce = Math.abs(Math.sin(t * 10 + r.x * 0.1)) * 3;
          drawAnimeMiniChar(r.x, trackY - runBounce, r.shirt, r.hair, t * 14 + r.x, t * 14 + r.x, 1);
        });

        // Finish line arch on the right
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w - 24, trackY - 40, 4, 40);
        ctx.fillRect(w - 6, trackY - 40, 4, 40);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(w - 24, trackY - 40, 22, 8);
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 6px sans-serif';
        ctx.fillText('FINISH', w - 23, trackY - 34);
      } else if (targetMode === 'tycoon') {
        // --- BLOX TYCOON PREVIEW ---
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#064e3b');
        grad.addColorStop(1, '#022c22');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Conveyor belt
        const beltY = 100;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(20, beltY, w - 40, 16);
        ctx.fillStyle = '#334155';
        const beltOff = (t * 40) % 16;
        for (let x = 20 + beltOff; x < w - 40; x += 16) {
          ctx.fillRect(x, beltY, 4, 16);
        }

        // Automated Dropper Machine
        ctx.fillStyle = '#047857';
        ctx.fillRect(35, 30, 36, 40);
        ctx.fillStyle = '#10b981';
        ctx.fillRect(40, 70, 26, 12);

        // Dispensing glowing voxel block
        const dropProgress = (t * 1.8) % 1;
        const dropY = 70 + dropProgress * 22;
        ctx.fillStyle = '#facc15';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 8;
        ctx.fillRect(48, dropY, 10, 10);
        ctx.shadowBlur = 0;

        // Blocks on conveyor moving right
        const onBelt = [
          { x: 75 + ((t * 40) % 140) },
          { x: 125 + ((t * 40) % 140) },
        ];
        onBelt.forEach((b) => {
          if (b.x < w - 50) {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(b.x, beltY - 8, 8, 8);
          }
        });

        // Cash Collector pad on the right
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(w - 55, beltY - 4, 25, 20);

        // Floating money symbols
        const moneyY = (h - 20) - ((t * 30) % 60);
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('+$100', w - 50, moneyY);
      } else if (targetMode === 'arena') {
        // --- BATTLE ARENA COMBAT PREVIEW ---
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#451a03');
        grad.addColorStop(1, '#1c1917');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Arena circular floor
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(w / 2, 110, 95, 30, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#292524';
        ctx.fill();
        ctx.stroke();

        // Two fighters clashing
        const p1X = w / 2 - 35;
        const p2X = w / 2 + 35;
        const fightY = 90;

        // Fighter 1 (Kael style) & Fighter 2 (Theo style)
        drawAnimeMiniChar(p1X, fightY + 10, '#1e293b', '#1e1b2e', t * 5, t * 8, 1);
        drawAnimeMiniChar(p2X, fightY + 10, '#e2e8f0', '#5a3222', t * 5 + 1, t * 8 + 1, -1);

        // Swords swinging toward center
        const slashAngle = Math.sin(t * 8) * 0.8;
        ctx.save();
        ctx.translate(p1X + 4, fightY - 10);
        ctx.rotate(0.5 + slashAngle);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, -2, 22, 4);
        ctx.restore();

        ctx.save();
        ctx.translate(p2X - 4, fightY - 10);
        ctx.rotate(-0.5 - slashAngle);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-22, -2, 22, 4);
        ctx.restore();

        // Spark explosion in center when swords meet
        if (Math.abs(slashAngle) < 0.25) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(w / 2, fightY - 10, 8, 0, Math.PI * 2);
          ctx.fill();

          for (let i = 0; i < 6; i++) {
            const sparkAng = (i / 6) * Math.PI * 2 + t * 5;
            ctx.fillStyle = '#f97316';
            ctx.fillRect(w / 2 + Math.cos(sparkAng) * 12, fightY - 10 + Math.sin(sparkAng) * 12, 3, 3);
          }
        }
      } else if (targetMode === 'sandbox') {
        // --- BLOCKBUILDER STUDIO PREVIEW ---
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#3b0764');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // 3D Isometric Grid Floor
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.4;
        for (let i = 0; i < w; i += 20) {
          ctx.beginPath();
          ctx.moveTo(i, 80);
          ctx.lineTo(i - 40, h);
          ctx.stroke();
        }
        for (let j = 80; j < h; j += 14) {
          ctx.beginPath();
          ctx.moveTo(0, j);
          ctx.lineTo(w, j);
          ctx.stroke();
        }
        ctx.globalAlpha = 1.0;

        // Parametric Castle Wall being placed/resized
        const wallX = w / 2 - 40;
        const wallY = 65;
        const wallH = 35 + Math.sin(t * 2) * 8;

        ctx.fillStyle = '#64748b';
        ctx.fillRect(wallX, wallY - wallH, 80, wallH);
        ctx.fillStyle = '#475569';
        // Battlements
        for (let bx = wallX; bx < wallX + 80; bx += 20) {
          ctx.fillRect(bx, wallY - wallH - 8, 12, 8);
        }

        // Active 3D Transform Gizmo (Red X, Green Y, Blue Z)
        const gizmoX = w / 2;
        const gizmoY = wallY - wallH / 2;

        ctx.lineWidth = 2.5;
        // Red X axis
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(gizmoX, gizmoY);
        ctx.lineTo(gizmoX + 28, gizmoY);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(gizmoX + 28, gizmoY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Green Y axis
        ctx.strokeStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(gizmoX, gizmoY);
        ctx.lineTo(gizmoX, gizmoY - 28);
        ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(gizmoX, gizmoY - 28, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Blue Z axis
        ctx.strokeStyle = '#3b82f6';
        ctx.beginPath();
        ctx.moveTo(gizmoX, gizmoY);
        ctx.lineTo(gizmoX - 18, gizmoY + 16);
        ctx.stroke();
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(gizmoX - 18, gizmoY + 16, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Floating AI Sparkles
        ctx.fillStyle = '#c084fc';
        const sparkY = 30 + Math.sin(t * 3) * 5;
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('✨ IA Gerando...', w / 2 - 32, sparkY);
      } else if (targetMode === 'store') {
        // --- BUILDER STORE MARKETPLACE PREVIEW ---
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#581c87');
        grad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Circular pedestal
        ctx.fillStyle = '#312e81';
        ctx.beginPath();
        ctx.ellipse(w / 2, 115, 60, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rotating showcase character
        const charAngle = t * 1.5;
        const charX = w / 2 + Math.sin(charAngle) * 8;
        const charY = 82;

        // Cycling skins
        const skinPalette = Math.floor(t * 0.8) % 3;
        const torsoColors = ['#f43f5e', '#10b981', '#38bdf8'];
        const currentTorso = torsoColors[skinPalette];

        // Sculpted showcase character rotating smoothly
        const charScale = 1.45;
        ctx.save();
        ctx.translate(charX, charY + 18);
        ctx.scale(charScale, charScale);
        const hairPalette = ['#1e1b2e', '#3b1566', '#ff70a6'][skinPalette];
        drawAnimeMiniChar(0, 0, currentTorso, hairPalette, t * 2, t * 4, 1);
        ctx.restore();

        // Golden Sword on back/hand
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect(charX + 12, charY - 24, 3.5, 24, 1.5);
        ctx.roundRect(charX + 9, charY - 6, 9, 3, 1.5);
        ctx.fill();

        // Shimmering stars around
        for (let i = 0; i < 4; i++) {
          const starPhase = t * 3 + i * 1.5;
          const sx = w / 2 + Math.cos(starPhase) * (40 + i * 5);
          const sy = 60 + Math.sin(starPhase) * 25;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(sx, sy, 2 + Math.sin(starPhase * 2), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (targetMode === 'splash') {
        // --- SPLASH ARENA (PAINT BATTLE) PREVIEW ---
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#0c1a2c');
        grad.addColorStop(0.6, '#172554');
        grad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Ground Floor with Urban Checker Grid
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 85, w, 55);

        // Painted Territory Patches (Team Orange vs Team Cyan)
        // Team Orange Paint Splats
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(65, 110, 50, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(35, 102, 12, 0, Math.PI * 2);
        ctx.arc(95, 118, 14, 0, Math.PI * 2);
        ctx.fill();

        // Team Cyan Paint Splats
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.ellipse(215, 110, 52, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(175, 118, 13, 0, Math.PI * 2);
        ctx.arc(245, 104, 15, 0, Math.PI * 2);
        ctx.fill();

        // Elevated Urban Platform in center
        ctx.fillStyle = '#334155';
        ctx.fillRect(w / 2 - 40, 72, 80, 18);
        ctx.fillStyle = '#475569';
        ctx.fillRect(w / 2 - 42, 70, 84, 4);

        // Splats on top platform
        ctx.fillStyle = '#f97316';
        ctx.fillRect(w / 2 - 38, 70, 36, 4);
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(w / 2 - 2, 70, 40, 4);

        // Racer/Shooter 1: Team Orange (Left)
        const p1X = 55;
        const p1Y = 92;
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(p1X - 10, p1Y - 21, 5.5, 13, 2.5);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.roundRect(p1X - 9, p1Y - 17, 3.5, 8, 1.5);
        ctx.fill();
        drawAnimeMiniChar(p1X, p1Y, '#ea580c', '#1e1b2e', t * 5, 0.3, 1);
        // Paint Hose Nozzle
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(p1X + 5, p1Y - 14, 12, 3.5, 1.5);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(p1X + 18, p1Y - 12.2, 3, 0, Math.PI * 2);
        ctx.fill();

        // Racer/Shooter 2: Team Cyan (Right)
        const p2X = 225;
        const p2Y = 92;
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(p2X + 4.5, p2Y - 21, 5.5, 13, 2.5);
        ctx.fill();
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.roundRect(p2X + 5.5, p2Y - 17, 3.5, 8, 1.5);
        ctx.fill();
        drawAnimeMiniChar(p2X, p2Y, '#0891b2', '#ff70a6', t * 5 + 1.5, 0.3, -1);
        // Paint Hose Nozzle
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(p2X - 17, p2Y - 14, 12, 3.5, 1.5);
        ctx.fill();
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.arc(p2X - 18, p2Y - 12.2, 3, 0, Math.PI * 2);
        ctx.fill();

        // Animated Paint Projectiles crossing paths
        const bulletPhase = (t * 3.5) % 1;
        // Orange projectile traveling right
        const b1X = p1X + 20 + bulletPhase * 80;
        const b1Y = p1Y - 10 - Math.sin(bulletPhase * Math.PI) * 16;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(b1X, b1Y, 4, 0, Math.PI * 2);
        ctx.fill();
        // Cyan projectile traveling left
        const b2X = p2X - 20 - bulletPhase * 80;
        const b2Y = p2Y - 10 - Math.sin(bulletPhase * Math.PI) * 16;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(b2X, b2Y, 4, 0, Math.PI * 2);
        ctx.fill();

        // Territory Progress Pill Header
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.roundRect(w / 2 - 50, 10, 100, 16, 8);
        ctx.fill();
        // Orange bar
        ctx.fillStyle = '#f97316';
        ctx.fillRect(w / 2 - 46, 15, 44, 6);
        // Cyan bar
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(w / 2 + 2, 15, 44, 6);
      } else if (targetMode === 'zombie') {
        // Night Forest Sky & Moon
        const nightGrad = ctx.createLinearGradient(0, 0, 0, h);
        nightGrad.addColorStop(0, '#020617');
        nightGrad.addColorStop(0.65, '#0f172a');
        nightGrad.addColorStop(1, '#142419');
        ctx.fillStyle = nightGrad;
        ctx.fillRect(0, 0, w, h);

        // Full Moon
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(w - 42, 28, 13, 0, Math.PI * 2);
        ctx.fill();

        // Dark Pine Trees silhouette
        const trees = [22, 54, 156, 200, 248];
        trees.forEach((tx, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? '#0f2e1d' : '#143824';
          ctx.beginPath();
          ctx.moveTo(tx, 34);
          ctx.lineTo(tx - 18, 108);
          ctx.lineTo(tx + 18, 108);
          ctx.closePath();
          ctx.fill();
        });

        // Forest floor
        ctx.fillStyle = '#14261a';
        ctx.fillRect(0, 106, w, 34);

        // Hideout Cabin (Left-Center)
        ctx.fillStyle = '#5c3a1e';
        ctx.fillRect(72, 68, 56, 40);
        ctx.fillStyle = '#262936';
        ctx.beginPath();
        ctx.moveTo(64, 68);
        ctx.lineTo(100, 44);
        ctx.lineTo(136, 68);
        ctx.closePath();
        ctx.fill();
        // Cabin Door & Warm Lantern
        ctx.fillStyle = '#8c5527';
        ctx.fillRect(92, 82, 16, 26);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(79, 80, 9, 9);

        // Animated Sculpted Zombie Shambling in Forest (Right)
        const zx = 178 + Math.sin(t * 1.4) * 14;
        const zy = 108;
        drawAnimeMiniChar(zx, zy, '#1e293b', '#14532d', t * 4, 0, -1, '#4d7c0f');
        // Glowing red zombie eye accent + outstretched arm
        ctx.strokeStyle = '#4d7c0f';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(zx - 3, zy - 15);
        ctx.lineTo(zx - 13, zy - 15);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(zx - 2, zy - 22.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [targetMode]);

  return (
    <canvas
      ref={canvasRef}
      width={280}
      height={140}
      className={`w-full h-full object-cover rounded-xl ${className}`}
    />
  );
};
