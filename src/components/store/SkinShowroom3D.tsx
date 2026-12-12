/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createCharacter, CharacterRig } from '../character/CharacterMesh';
import {
  createCharacterWithExternalFallback,
  getEnabledExternalCharacterSpec,
} from '../character/externalCharacters';
import { applySkinCostume } from '../character/CostumeBuilder';
import { AvatarConfig } from '../../types/game';
import {
  RotateCcw,
  Play,
  Pause,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Maximize2,
  RefreshCw,
} from 'lucide-react';

interface SkinShowroom3DProps {
  skinId: string | null;
  className?: string;
  avatarConfig?: AvatarConfig;
  externalModelUrl?: string | null;
}

export const SkinShowroom3D: React.FC<SkinShowroom3DProps> = ({
  skinId,
  className = '',
  avatarConfig,
  externalModelUrl = null,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const pedestalRef = useRef<THREE.Group | null>(null);

  // Showroom controls state
  const [isAutoRotating, setIsAutoRotating] = useState(true);
  const [activeAnimation, setActiveAnimation] = useState<'idle' | 'run' | 'jump' | 'dance' | 'cheer' | 'sit'>('idle');

  // Interactive camera drag angles
  const yawRef = useRef<number>(0);
  const pitchRef = useRef<number>(0.18);
  const distanceRef = useRef<number>(8.4);
  const isDraggingRef = useRef<boolean>(false);
  const lastMousePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const resumeAutoRotateTimeout = useRef<NodeJS.Timeout | null>(null);

  // Build showroom Three.js scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 500;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    cameraRef.current = camera;

    // 3. Renderer with antialiasing and tonemapping
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    // 4. Studio Showroom Lighting
    // Ambient soft fill
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    // Key Light (warm gold/white highlight)
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 12, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Rim / Backlight for dramatic glowing contours
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.5);
    rimLight.position.set(-6, 8, -8);
    scene.add(rimLight);

    // Soft Front Fill
    const fillLight = new THREE.DirectionalLight(0xa855f7, 1.0);
    fillLight.position.set(0, -2, 6);
    scene.add(fillLight);

    // 5. Revolving Pedestal
    const pedestal = new THREE.Group();
    pedestalRef.current = pedestal;
    scene.add(pedestal);

    // Main Cylindrical Platform
    const platformGeom = new THREE.CylinderGeometry(2.4, 2.6, 0.45, 36);
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.8,
    });
    const platform = new THREE.Mesh(platformGeom, platformMat);
    platform.position.y = -0.225;
    platform.receiveShadow = true;
    pedestal.add(platform);

    // Glowing Neon Ring around Pedestal Edge
    const ringGeom = new THREE.TorusGeometry(2.45, 0.08, 12, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });
    const ring = new THREE.Mesh(ringGeom, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    pedestal.add(ring);

    // Secondary Inner Gold Ring
    const innerRingGeom = new THREE.TorusGeometry(1.6, 0.04, 12, 36);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const innerRing = new THREE.Mesh(innerRingGeom, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.01;
    pedestal.add(innerRing);

    // Ground Shadow Catcher plane
    const shadowPlaneGeom = new THREE.PlaneGeometry(12, 12);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.35 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeom, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.46;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // 6. Spawn Character on Pedestal
    const baseConfig: AvatarConfig = avatarConfig || {
      name: 'Showroom Character',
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
    };

    const rig = createCharacter(baseConfig);
    rigRef.current = rig;
    pedestal.add(rig.root);

    // Position character so feet rest on top of pedestal
    rig.root.position.set(0, 0, 0);

    // Apply initial skin (or clean official base if skinId is null)
    applySkinCostume(rig, skinId);

    // 7. Render Loop
    let animId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      // Auto-rotation when not manually dragging
      if (isAutoRotating && !isDraggingRef.current) {
        yawRef.current += delta * 0.75;
      }

      // Camera position calculations from spherical coordinates
      const pitch = THREE.MathUtils.clamp(pitchRef.current, -0.2, 0.75);
      const yaw = yawRef.current;
      const dist = distanceRef.current;

      const targetLookAt = new THREE.Vector3(0, 2.0, 0);
      const camX = Math.sin(yaw) * Math.cos(pitch) * dist;
      const camY = targetLookAt.y + Math.sin(pitch) * dist;
      const camZ = Math.cos(yaw) * Math.cos(pitch) * dist;

      camera.position.set(camX, camY, camZ);
      camera.lookAt(targetLookAt);

      // Character animations
      if (rigRef.current) {
        const anim = activeAnimation;
        if (anim === 'idle') {
          rigRef.current.updateAnimation(time, false, false, null, false);
        } else if (anim === 'run') {
          rigRef.current.updateAnimation(time, true, false, null, false);
        } else if (anim === 'jump') {
          rigRef.current.updateAnimation(time, false, true, null, false);
        } else if (anim === 'dance') {
          rigRef.current.updateAnimation(time, false, false, 'dance', false);
        } else if (anim === 'cheer') {
          rigRef.current.updateAnimation(time, false, false, 'cheer', false);
        } else if (anim === 'sit') {
          rigRef.current.updateAnimation(time, false, false, 'sit', false);
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    // 8. Handle Resize
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      rigRef.current?.dispose?.();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Swap to external GLB model when explicitly passed via prop or enabled in externalCharacters registry
  useEffect(() => {
    const pedestal = pedestalRef.current;
    if (!pedestal || !rigRef.current) return;

    const enabledSpec = getEnabledExternalCharacterSpec(avatarConfig?.officialCharacterId);
    const source = externalModelUrl || enabledSpec;
    if (!source) {
      if (rigRef.current.isExternalModel) {
        const oldRig = rigRef.current;
        pedestal.remove(oldRig.root);
        oldRig.dispose?.();
        const fallbackConfig: AvatarConfig = avatarConfig
          ? { ...avatarConfig, equippedSkinId: skinId }
          : {
              name: 'Showroom Character',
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
              equippedSkinId: skinId,
            };
        const nextRig = createCharacter(fallbackConfig);
        rigRef.current = nextRig;
        pedestal.add(nextRig.root);
      }
      return;
    }

    let cancelled = false;
    const cfg: AvatarConfig = {
      ...(avatarConfig || {
        name: 'Showroom Character',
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
      }),
      equippedSkinId: skinId,
    };

    void createCharacterWithExternalFallback(cfg, source).then((res) => {
      if (cancelled) {
        res.rig.dispose?.();
        return;
      }
      if (!res.usedExternal) {
        res.rig.dispose?.();
        return;
      }
      const oldRig = rigRef.current;
      if (oldRig) {
        pedestal.remove(oldRig.root);
        oldRig.dispose?.();
      }
      rigRef.current = res.rig;
      pedestal.add(res.rig.root);
    });

    return () => {
      cancelled = true;
    };
  }, [externalModelUrl, avatarConfig?.officialCharacterId]);

  // Update character rig & skin costume whenever avatarConfig or skinId changes
  useEffect(() => {
    if (rigRef.current) {
      if (avatarConfig) {
        rigRef.current.updateConfig({
          ...avatarConfig,
          equippedSkinId: skinId,
        });
      } else {
        applySkinCostume(rigRef.current, skinId);
      }
    }
  }, [skinId, avatarConfig]);

  // Pointer Drag Handlers (Mouse & Touch horizontal/vertical orbit)
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    lastMousePos.current = { x: e.clientX, y: e.clientY };
    if (resumeAutoRotateTimeout.current) {
      clearTimeout(resumeAutoRotateTimeout.current);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastMousePos.current.x;
    const dy = e.clientY - lastMousePos.current.y;
    lastMousePos.current = { x: e.clientX, y: e.clientY };

    // Update yaw and pitch
    yawRef.current -= dx * 0.012;
    pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + dy * 0.008, -0.2, 0.75);
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    // Resume auto-rotation after 2.5s of inactivity if enabled
    if (resumeAutoRotateTimeout.current) {
      clearTimeout(resumeAutoRotateTimeout.current);
    }
    resumeAutoRotateTimeout.current = setTimeout(() => {
      setIsAutoRotating(true);
    }, 2500);
  };

  // Wheel Zoom handler
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    distanceRef.current = THREE.MathUtils.clamp(distanceRef.current + e.deltaY * 0.008, 5.5, 14.0);
  };

  const handleZoom = (direction: 'in' | 'out') => {
    const delta = direction === 'in' ? -1.5 : 1.5;
    distanceRef.current = THREE.MathUtils.clamp(distanceRef.current + delta, 5.5, 14.0);
  };

  const handleResetCamera = () => {
    yawRef.current = 0;
    pitchRef.current = 0.18;
    distanceRef.current = 8.4;
    setIsAutoRotating(true);
  };

  return (
    <div
      className={`relative w-full h-full select-none overflow-hidden rounded-2xl bg-gradient-to-b from-slate-950 via-[#0b1329] to-[#070c18] border border-cyan-500/20 shadow-2xl flex flex-col ${className}`}
    >
      {/* 3D WebGL Canvas Container */}
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none relative"
      />

      {/* Top Floating Badge & Status */}
      <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none z-10">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/85 backdrop-blur-md border border-cyan-400/40 text-cyan-300 text-xs font-black shadow-lg">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          <span>Showroom 3D Real</span>
        </div>
      </div>

      {/* Top Right Quick Camera Controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
        <button
          onClick={() => setIsAutoRotating(!isAutoRotating)}
          title={isAutoRotating ? 'Pausar rotação automática' : 'Ativar rotação 360°'}
          className={`p-2 rounded-xl backdrop-blur-md border transition cursor-pointer shadow-lg active:scale-95 ${
            isAutoRotating
              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 hover:bg-cyan-500/30'
              : 'bg-slate-900/85 border-slate-700 text-slate-400 hover:text-white'
          }`}
        >
          {isAutoRotating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>

        <button
          onClick={() => handleZoom('in')}
          title="Aproximar (Zoom +)"
          className="p-2 rounded-xl bg-slate-900/85 backdrop-blur-md border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition cursor-pointer shadow-lg active:scale-95"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <button
          onClick={() => handleZoom('out')}
          title="Afastar (Zoom -)"
          className="p-2 rounded-xl bg-slate-900/85 backdrop-blur-md border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition cursor-pointer shadow-lg active:scale-95"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <button
          onClick={handleResetCamera}
          title="Redefinir Câmera Showroom"
          className="p-2 rounded-xl bg-slate-900/85 backdrop-blur-md border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition cursor-pointer shadow-lg active:scale-95"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Animation Mode Selector Dock */}
      <div className="absolute bottom-3 inset-x-3 flex items-center justify-between p-1.5 rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-slate-800/90 shadow-2xl z-10">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pl-2 hidden sm:inline-block">
          Animação:
        </span>

        <div className="flex items-center flex-wrap gap-1 w-full sm:w-auto justify-center">
          <button
            onClick={() => setActiveAnimation('idle')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer active:scale-95 ${
              activeAnimation === 'idle'
                ? 'bg-cyan-500 text-slate-950 font-black shadow-[0_0_12px_rgba(6,182,212,0.5)]'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            Parado
          </button>

          <button
            onClick={() => setActiveAnimation('run')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer active:scale-95 ${
              activeAnimation === 'run'
                ? 'bg-cyan-500 text-slate-950 font-black shadow-[0_0_12px_rgba(6,182,212,0.5)]'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            Correr
          </button>

          <button
            onClick={() => setActiveAnimation('jump')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer active:scale-95 ${
              activeAnimation === 'jump'
                ? 'bg-cyan-500 text-slate-950 font-black shadow-[0_0_12px_rgba(6,182,212,0.5)]'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            Pular
          </button>

          <button
            onClick={() => setActiveAnimation('dance')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer active:scale-95 flex items-center gap-1 ${
              activeAnimation === 'dance'
                ? 'bg-amber-400 text-slate-950 font-black shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Dançar</span>
          </button>

          <button
            onClick={() => setActiveAnimation('cheer')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer active:scale-95 ${
              activeAnimation === 'cheer'
                ? 'bg-fuchsia-400 text-slate-950 font-black shadow-[0_0_12px_rgba(232,121,249,0.5)]'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            Comemorar
          </button>

          <button
            onClick={() => setActiveAnimation('sit')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer active:scale-95 ${
              activeAnimation === 'sit'
                ? 'bg-emerald-400 text-slate-950 font-black shadow-[0_0_12px_rgba(52,211,153,0.5)]'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            Sentar
          </button>
        </div>
      </div>
    </div>
  );
};
