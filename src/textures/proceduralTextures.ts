import * as THREE from 'three';

// Generate iconic Roblox-style cylindrical stud texture
export function createRobloxStudTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base background
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, size, size);

  // 4 studs per tile
  const studPositions = [
    { x: size * 0.25, y: size * 0.25 },
    { x: size * 0.75, y: size * 0.25 },
    { x: size * 0.25, y: size * 0.75 },
    { x: size * 0.75, y: size * 0.75 },
  ];

  const radius = size * 0.16;

  studPositions.forEach((pos) => {
    // Drop shadow
    ctx.beginPath();
    ctx.arc(pos.x, pos.y + 3, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fill();

    // Outer rim highlight
    const grad = ctx.createLinearGradient(pos.x - radius, pos.y - radius, pos.x + radius, pos.y + radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#e2e8f0');
    grad.addColorStop(1, '#cbd5e1');

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner embossed circle ring
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius * 0.65, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.stroke();

    // Center micro dot
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Generate expressive stylized facial expressions for BLOCKBUILDERS characters (512x512 crisp resolution)
export function createFaceTexture(
  faceType: 'smile' | 'chill' | 'wink' | 'beast' | 'ninja',
  officialCharId?: 'char1' | 'char2' | 'char3' | 'char4' | 'char5' | 'char6' | 'char7'
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const eyePalette =
    officialCharId === 'char1'
      ? { top: '#2b1307', bottom: '#683518', brow: '#2c1810', isFeminine: false, freckles: true }
      : officialCharId === 'char2'
      ? { top: '#291206', bottom: '#5e2e14', brow: '#4d2b15', isFeminine: false, freckles: false }
      : officialCharId === 'char3'
      ? { top: '#2b1206', bottom: '#632e13', brow: '#542c16', isFeminine: true, freckles: false }
      : officialCharId === 'char4'
      ? { top: '#2c1306', bottom: '#6a3316', brow: '#7c3416', isFeminine: true, freckles: true }
      : officialCharId === 'char5'
      ? { top: '#2b1307', bottom: '#5f2d14', brow: '#946218', isFeminine: false, freckles: false }
      : officialCharId === 'char6'
      ? { top: '#2a1206', bottom: '#602e14', brow: '#4f2a14', isFeminine: false, freckles: false }
      : { top: '#241006', bottom: '#542913', brow: '#18141c', isFeminine: false, freckles: false };

  // Soft peach/rosy cheek blush + optional freckles (Zoe & Mia)
  const drawBlush = (lx: number, rx: number, y: number) => {
    ctx.save();
    const gradL = ctx.createRadialGradient(lx, y, 4, lx, y, 42);
    gradL.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
    gradL.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = gradL;
    ctx.beginPath();
    ctx.arc(lx, y, 42, 0, Math.PI * 2);
    ctx.fill();

    const gradR = ctx.createRadialGradient(rx, y, 4, rx, y, 42);
    gradR.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
    gradR.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = gradR;
    ctx.beginPath();
    ctx.arc(rx, y, 42, 0, Math.PI * 2);
    ctx.fill();

    if (eyePalette.freckles) {
      ctx.fillStyle = 'rgba(180, 92, 48, 0.55)';
      [
        [lx - 14, y - 4],
        [lx + 4, y - 9],
        [lx + 18, y + 2],
        [rx - 18, y + 2],
        [rx - 4, y - 9],
        [rx + 14, y - 4],
      ].forEach(([fx, fy]) => {
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
  };

  // Large expressive 3D anime eyes matching reference sheet
  const drawClimbieEye = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    irisColorTop: string,
    irisColorBottom: string,
    lookOffsetX = 0,
    lookOffsetY = 0,
    feminineLashes = false
  ) => {
    ctx.save();
    // Eye sclera
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1e1b2e';
    ctx.stroke();

    ctx.clip();

    // Subtle top sclera shadow
    const scleraShadow = ctx.createLinearGradient(cx, cy - h, cx, cy - h * 0.25);
    scleraShadow.addColorStop(0, 'rgba(148, 163, 184, 0.35)');
    scleraShadow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = scleraShadow;
    ctx.fillRect(cx - w, cy - h, w * 2, h);

    // Rich gradient iris
    const irisR = h * 0.84;
    const irisX = cx + lookOffsetX;
    const irisY = cy + lookOffsetY + 4;

    const irisGrad = ctx.createLinearGradient(irisX, irisY - irisR, irisX, irisY + irisR);
    irisGrad.addColorStop(0, irisColorTop);
    irisGrad.addColorStop(0.65, irisColorBottom);
    irisGrad.addColorStop(1, '#b46528');

    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Dark deep pupil
    ctx.beginPath();
    ctx.arc(irisX, irisY + 1, irisR * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = '#09090b';
    ctx.fill();

    // Glowing lower crescent reflection
    ctx.beginPath();
    ctx.arc(irisX, irisY + irisR * 0.25, irisR * 0.62, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();

    // Primary & secondary anime catchlights
    ctx.beginPath();
    ctx.arc(irisX - irisR * 0.34, irisY - irisR * 0.34, irisR * 0.30, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(irisX + irisR * 0.32, irisY + irisR * 0.28, irisR * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();

    ctx.restore();

    // Thick animated upper lash curve
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy - h * 0.72, w * 1.06, h * 0.38, 0, 1.02 * Math.PI, 1.98 * Math.PI);
    ctx.lineWidth = feminineLashes ? 13 : 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    if (feminineLashes) {
      const dir = cx < size * 0.5 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + dir * w * 0.92, cy - h * 0.42);
      ctx.lineTo(cx + dir * (w * 1.24), cy - h * 0.64);
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
    }
    ctx.restore();
  };

  // Expressive eyebrows
  const drawEyebrow = (startX: number, startY: number, ctrlX: number, ctrlY: number, endX: number, endY: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.lineWidth = eyePalette.isFeminine ? 7 : 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = eyePalette.brow;
    ctx.stroke();
    ctx.restore();
  };

  // Soft shaded anime nose dot/shadow
  const drawNose = () => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.60, 6, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(135, 62, 35, 0.45)';
    ctx.stroke();
    ctx.restore();
  };

  if (faceType === 'smile' || faceType === 'chill') {
    drawBlush(size * 0.23, size * 0.77, size * 0.60);
    drawClimbieEye(
      size * 0.33,
      size * 0.46,
      40,
      48,
      eyePalette.top,
      eyePalette.bottom,
      0,
      0,
      eyePalette.isFeminine
    );
    drawClimbieEye(
      size * 0.67,
      size * 0.46,
      40,
      48,
      eyePalette.top,
      eyePalette.bottom,
      0,
      0,
      eyePalette.isFeminine
    );

    drawEyebrow(size * 0.21, size * 0.31, size * 0.33, size * 0.26, size * 0.44, size * 0.31);
    drawEyebrow(size * 0.79, size * 0.31, size * 0.67, size * 0.26, size * 0.56, size * 0.31);

    drawNose();

    // Bright confident open smile (matching all 7 official BLOCKBUILDERS portraits)
    ctx.save();
    if (faceType === 'smile') {
      ctx.beginPath();
      ctx.moveTo(size * 0.34, size * 0.70);
      ctx.quadraticCurveTo(size * 0.5, size * 0.87, size * 0.66, size * 0.70);
      ctx.quadraticCurveTo(size * 0.5, size * 0.725, size * 0.34, size * 0.70);
      ctx.closePath();
      ctx.fillStyle = '#5e171f';
      ctx.fill();

      ctx.save();
      ctx.clip();
      // Upper crisp white teeth
      ctx.beginPath();
      ctx.moveTo(size * 0.35, size * 0.70);
      ctx.quadraticCurveTo(size * 0.5, size * 0.76, size * 0.65, size * 0.70);
      ctx.lineTo(size * 0.65, size * 0.745);
      ctx.quadraticCurveTo(size * 0.5, size * 0.765, size * 0.35, size * 0.745);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Coral-pink tongue
      ctx.beginPath();
      ctx.ellipse(size * 0.5, size * 0.805, 42, 22, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f46d75';
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(size * 0.34, size * 0.70);
      ctx.quadraticCurveTo(size * 0.5, size * 0.87, size * 0.66, size * 0.70);
      ctx.quadraticCurveTo(size * 0.5, size * 0.725, size * 0.34, size * 0.70);
      ctx.lineWidth = 5.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#2c130d';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(size * 0.38, size * 0.73);
      ctx.quadraticCurveTo(size * 0.5, size * 0.80, size * 0.62, size * 0.73);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c12';
      ctx.stroke();
    }
    ctx.restore();
  } else if (faceType === 'wink') {
    drawBlush(size * 0.23, size * 0.77, size * 0.60);
    drawClimbieEye(size * 0.33, size * 0.46, 40, 48, eyePalette.top, eyePalette.bottom, 0, 0, true);

    // Cheerful curved anime winking eye (matches Luna in reference image!)
    ctx.save();
    ctx.beginPath();
    ctx.arc(size * 0.67, size * 0.50, 32, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(size * 0.76, size * 0.48);
    ctx.lineTo(size * 0.83, size * 0.43);
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.restore();

    drawEyebrow(size * 0.21, size * 0.31, size * 0.33, size * 0.26, size * 0.44, size * 0.31);
    drawEyebrow(size * 0.79, size * 0.33, size * 0.67, size * 0.29, size * 0.56, size * 0.33);

    drawNose();

    // Cheerful open smile
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(size * 0.39, size * 0.71);
    ctx.quadraticCurveTo(size * 0.5, size * 0.84, size * 0.61, size * 0.71);
    ctx.quadraticCurveTo(size * 0.5, size * 0.73, size * 0.39, size * 0.71);
    ctx.fillStyle = '#be123c';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1e1b2e';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(size * 0.52, size * 0.77, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#f472b6';
    ctx.fill();
    ctx.restore();
  } else if (faceType === 'beast') {
    // Fierce determined anime expression
    drawClimbieEye(size * 0.33, size * 0.46, 40, 48, '#581c87', '#c084fc', 0, 0);
    drawClimbieEye(size * 0.67, size * 0.46, 40, 48, '#581c87', '#c084fc', 0, 0);

    drawEyebrow(size * 0.21, size * 0.26, size * 0.33, size * 0.31, size * 0.44, size * 0.35);
    drawEyebrow(size * 0.79, size * 0.26, size * 0.67, size * 0.31, size * 0.56, size * 0.35);

    drawNose();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(size * 0.38, size * 0.73);
    ctx.quadraticCurveTo(size * 0.52, size * 0.78, size * 0.64, size * 0.69);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#09090b';
    ctx.stroke();
    ctx.restore();
  } else if (faceType === 'ninja') {
    // Streetwear Ninja mask + piercing cyan anime eyes
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.56);
    ctx.quadraticCurveTo(size * 0.5, size * 0.50, size, size * 0.56);
    ctx.lineTo(size, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, size * 0.56);
    ctx.quadraticCurveTo(size * 0.5, size * 0.50, size, size * 0.56);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#06b6d4';
    ctx.stroke();
    ctx.restore();

    drawClimbieEye(size * 0.33, size * 0.41, 38, 44, '#0891b2', '#22d3ee', 0, 0);
    drawClimbieEye(size * 0.67, size * 0.41, 38, 44, '#0891b2', '#22d3ee', 0, 0);

    drawEyebrow(size * 0.21, size * 0.25, size * 0.33, size * 0.29, size * 0.44, size * 0.31);
    drawEyebrow(size * 0.79, size * 0.25, size * 0.67, size * 0.29, size * 0.56, size * 0.31);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Hazard Yellow & Black warning stripe texture for Obby Killblocks / Edges
export function createHazardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#facc15'; // Bright yellow
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#18181b'; // Dark black
  ctx.beginPath();
  for (let i = -128; i < 256; i += 32) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i + 16 + 128, 128);
    ctx.lineTo(i + 128, 128);
    ctx.closePath();
  }
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Animated Lava Texture canvas
export function createLavaCanvas(): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; update: (time: number) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;

  const update = (time: number) => {
    const grad = ctx.createRadialGradient(
      64 + Math.sin(time * 2) * 20,
      64 + Math.cos(time * 2) * 20,
      10,
      64,
      64,
      70
    );
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.3, '#f97316');
    grad.addColorStop(0.7, '#dc2626');
    grad.addColorStop(1, '#7f1d1d');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Glowing magma cracks
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 64 + Math.sin(time * 3) * 15);
    ctx.quadraticCurveTo(64, 40 + Math.cos(time * 4) * 20, 118, 70);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(64, 10);
    ctx.quadraticCurveTo(80 + Math.sin(time * 2) * 15, 64, 50, 118);
    ctx.stroke();

    texture.needsUpdate = true;
  };

  return { canvas, texture, update };
}
