import * as THREE from 'three';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import { AvatarConfig, OfficialCharacterId } from '../types/game';
import { createLavaCanvas, createRobloxStudTexture } from '../textures/proceduralTextures';

interface ObbyNpcRunner {
  id: string;
  name: string;
  rig: CharacterRig;
  waypoints: THREE.Vector3[];
  progress: number;
  speed: number;
  jumpHeight: number;
  emote: string | null;
}

export interface ObbyCollider {
  box: THREE.Box3;
  type: 'solid' | 'lava' | 'checkpoint' | 'bounce' | 'finish' | 'glass_fake';
  stageIndex?: number;
  mesh?: THREE.Mesh | THREE.Object3D;
  bouncePower?: number;
}

export interface ObbyTierInfo {
  tier: number;
  name: string;
  badge: string;
  color: string;
  bgHex: number;
}

export class ObbyWorld {
  public group: THREE.Group;
  public colliders: ObbyCollider[] = [];
  public checkpoints: THREE.Vector3[] = [];
  public currentStage: number = 1;
  public readonly totalStages: number = 20;

  private spinningObjects: { mesh: THREE.Object3D; speed: number; axis: 'x' | 'y' | 'z' }[] = [];
  private movingPlatforms: {
    mesh: THREE.Mesh;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    speed: number;
    phase: number;
  }[] = [];
  private lavaUpdate?: (t: number) => void;
  private dynamicHazardArms: THREE.Object3D[] = [];
  public npcRunners: ObbyNpcRunner[] = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ObbyWorld';
    this.buildWorld();
    this.spawnOfficialNpcs();
  }

  public static getTier(stage: number): ObbyTierInfo {
    if (stage <= 5) {
      return { tier: 1, name: 'FÁCIL', badge: 'Tier 1 • Iniciante', color: '#10b981', bgHex: 0x10b981 };
    } else if (stage <= 10) {
      return { tier: 2, name: 'MÉDIO', badge: 'Tier 2 • Desafiador', color: '#0284c7', bgHex: 0x0284c7 };
    } else if (stage <= 15) {
      return { tier: 3, name: 'DIFÍCIL', badge: 'Tier 3 • Expert', color: '#f97316', bgHex: 0xf97316 };
    } else {
      return { tier: 4, name: 'EXTREMO', badge: 'Tier 4 • Mestre dos Blocos', color: '#ef4444', bgHex: 0xef4444 };
    }
  }

  private buildWorld() {
    const { texture: lavaTex, update: lavaUpdate } = createLavaCanvas();
    this.lavaUpdate = lavaUpdate;

    const lavaMat = new THREE.MeshStandardMaterial({
      map: lavaTex,
      emissive: new THREE.Color(0xff2200),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    const neonMat = (color: number) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.7,
        roughness: 0.1,
      });

    // =========================================================================
    // TIER 1: FÁCIL (Stages 1 - 5)
    // =========================================================================

    // --------------------------------------------------
    // STAGE 1: Spawn Pad & Stepping Stones
    // --------------------------------------------------
    this.createCheckpoint(new THREE.Vector3(0, 0, 0), 1, true);

    for (let i = 1; i <= 6; i++) {
      const x = (i % 2 === 0 ? 1 : -1) * 2.2;
      const z = -i * 5;
      const y = i * 0.45;
      this.createBlock(new THREE.Vector3(x, y, z), new THREE.Vector3(3.4, 0.8, 3.4), 0x22c55e, 'solid');
    }

    // Checkpoint 2 (Stage 2 start)
    this.createCheckpoint(new THREE.Vector3(0, 3.2, -36), 2);

    // --------------------------------------------------
    // STAGE 2: Spinning Rainbow Cylinders
    // --------------------------------------------------
    const colors = [0xef4444, 0xf97316, 0xeab308, 0x10b981, 0x06b6d4, 0x8b5cf6];
    for (let i = 0; i < 5; i++) {
      const z = -43 - i * 7.5;
      const cylGeom = new THREE.CylinderGeometry(1.5, 1.5, 7.5, 16);
      cylGeom.rotateZ(Math.PI / 2);
      const cylMesh = new THREE.Mesh(cylGeom, neonMat(colors[i % colors.length]));
      cylMesh.position.set(0, 3.8, z);
      cylMesh.castShadow = true;
      this.group.add(cylMesh);

      this.spinningObjects.push({ mesh: cylMesh, speed: (i % 2 === 0 ? 1 : -1) * 1.5, axis: 'x' });
      this.colliders.push({
        box: new THREE.Box3(
          new THREE.Vector3(-3.75, 2.3, z - 1.5),
          new THREE.Vector3(3.75, 5.3, z + 1.5)
        ),
        type: 'solid',
        mesh: cylMesh,
      });
    }

    // Checkpoint 3 (Stage 3 start)
    this.createCheckpoint(new THREE.Vector3(0, 4.2, -82), 3);

    // --------------------------------------------------
    // STAGE 3: Red Neon Lava Jumps (Killblocks!)
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 4.2, -118), new THREE.Vector3(5.5, 0.8, 66), 0x334155, 'solid');

    for (let i = 0; i < 7; i++) {
      const z = -94 - i * 7.5;
      const laser = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.5, 0.5), lavaMat);
      laser.position.set(0, 5.0, z);
      this.group.add(laser);

      this.colliders.push({
        box: new THREE.Box3(
          new THREE.Vector3(-2.9, 4.75, z - 0.25),
          new THREE.Vector3(2.9, 5.35, z + 0.25)
        ),
        type: 'lava',
        mesh: laser,
      });
    }

    // Checkpoint 4 (Stage 4 start)
    this.createCheckpoint(new THREE.Vector3(0, 4.8, -156), 4);

    // --------------------------------------------------
    // STAGE 4: High Bouncing Trampolines & Moving Platform
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 4.8, -167), new THREE.Vector3(5, 0.8, 5), 0x06b6d4, 'bounce', 32);
    this.createBlock(new THREE.Vector3(0, 16.0, -184), new THREE.Vector3(7, 0.8, 7), 0xa855f7, 'solid');

    const movingGeom = new THREE.BoxGeometry(5.5, 0.8, 5.5);
    const movingMesh = new THREE.Mesh(movingGeom, neonMat(0xf59e0b));
    movingMesh.position.set(0, 16.0, -200);
    movingMesh.castShadow = true;
    this.group.add(movingMesh);

    this.movingPlatforms.push({
      mesh: movingMesh,
      startPos: new THREE.Vector3(-5.5, 16.0, -200),
      endPos: new THREE.Vector3(5.5, 16.0, -200),
      speed: 1.8,
      phase: 0,
    });
    this.colliders.push({
      box: new THREE.Box3().setFromObject(movingMesh),
      type: 'solid',
      mesh: movingMesh,
    });

    // Checkpoint 5 (Stage 5 start)
    this.createCheckpoint(new THREE.Vector3(0, 16.5, -216), 5);

    // --------------------------------------------------
    // STAGE 5: The Tightrope Truss & Windmills
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 16.5, -244), new THREE.Vector3(1.2, 0.8, 50), 0xd97706, 'solid');

    const windmillPivot = new THREE.Group();
    windmillPivot.position.set(0, 18.5, -244);
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.5, 0.5), lavaMat);
    windmillPivot.add(arm1);
    this.group.add(windmillPivot);
    this.dynamicHazardArms.push(arm1);

    windmillPivot.updateMatrixWorld(true);
    arm1.updateMatrixWorld(true);

    this.spinningObjects.push({ mesh: windmillPivot, speed: 1.8, axis: 'z' });
    this.colliders.push({
      box: new THREE.Box3().setFromObject(arm1),
      type: 'lava',
      mesh: arm1,
    });

    // Checkpoint 6 (Stage 6 start)
    this.createCheckpoint(new THREE.Vector3(0, 17.0, -274), 6);

    // =========================================================================
    // TIER 2: MÉDIO (Stages 6 - 10)
    // =========================================================================

    // --------------------------------------------------
    // STAGE 6: Disappearing Glass Bridge (Squid Game style)
    // --------------------------------------------------
    for (let pair = 0; pair < 5; pair++) {
      const z = -283 - pair * 7.5;
      const fakeOnLeft = pair % 2 === 0;
      this.createGlassTile(new THREE.Vector3(-2.2, 17.0, z), fakeOnLeft);
      this.createGlassTile(new THREE.Vector3(2.2, 17.0, z), !fakeOnLeft);
    }

    // Checkpoint 7 (Stage 7 start)
    this.createCheckpoint(new THREE.Vector3(0, 17.5, -322), 7);

    // --------------------------------------------------
    // STAGE 7: Speed Booster Super-Highway & Neon Rings
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 17.5, -356), new THREE.Vector3(6.5, 0.8, 62), 0x0284c7, 'solid');

    [-338, -356, -374].forEach((bz) => {
      this.createBlock(new THREE.Vector3(0, 18.0, bz), new THREE.Vector3(4.5, 0.4, 4.5), 0x38bdf8, 'bounce', 26);
    });

    for (let i = 0; i < 5; i++) {
      const chevron = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.18, 8, 16),
        neonMat(0x38bdf8)
      );
      chevron.position.set(0, 20.0, -336 - i * 10);
      this.group.add(chevron);
    }

    // Checkpoint 8 (Stage 8 start)
    this.createCheckpoint(new THREE.Vector3(0, 18.0, -394), 8);

    // --------------------------------------------------
    // STAGE 8: Floating Asteroids
    // --------------------------------------------------
    const asteroidOffsets = [
      { x: -3.0, y: 19.5, z: -404 },
      { x: 3.2, y: 21.0, z: -414 },
      { x: -2.8, y: 22.5, z: -424 },
      { x: 2.8, y: 24.0, z: -434 },
      { x: -2.5, y: 25.5, z: -444 },
      { x: 0.0, y: 27.0, z: -453 },
    ];

    asteroidOffsets.forEach((ao) => {
      const astMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.1, 1.2, 14),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8, metalness: 0.25 })
      );
      astMesh.position.set(ao.x, ao.y, ao.z);
      astMesh.castShadow = true;
      astMesh.receiveShadow = true;
      this.group.add(astMesh);

      this.colliders.push({
        box: new THREE.Box3(
          new THREE.Vector3(ao.x - 2.4, ao.y - 0.6, ao.z - 2.4),
          new THREE.Vector3(ao.x + 2.4, ao.y + 0.6, ao.z + 2.4)
        ),
        type: 'solid',
        mesh: astMesh,
      });
    });

    // Checkpoint 9 (Stage 9 start)
    this.createCheckpoint(new THREE.Vector3(0, 28.5, -462), 9);

    // --------------------------------------------------
    // STAGE 9: Spiral Staircase Tower
    // --------------------------------------------------
    [-467, -471, -475].forEach((bz, idx) => {
      this.createBlock(new THREE.Vector3(0, 29.0 + idx * 0.5, bz), new THREE.Vector3(3.6, 0.8, 3.6), 0x0284c7, 'solid');
    });

    for (let step = 0; step < 12; step++) {
      const angle = step * 0.52;
      const radius = 6.0;
      const x = Math.sin(angle) * radius;
      const z = -485 - Math.cos(angle) * radius;
      const y = 31.0 + step * 1.4;

      this.createBlock(new THREE.Vector3(x, y, z), new THREE.Vector3(3.2, 0.8, 3.2), 0xfbbf24, 'solid');
    }

    // Checkpoint 10 (Stage 10 start - Mid-Obby Gateway)
    this.createCheckpoint(new THREE.Vector3(0, 48.0, -500), 10);

    // --------------------------------------------------
    // STAGE 10: Double Rotating Laser Beams
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 48.0, -525), new THREE.Vector3(4.5, 0.8, 42), 0x1e293b, 'solid');

    [-515, -535].forEach((lz, idx) => {
      const rotPivot = new THREE.Group();
      rotPivot.position.set(0, 49.5, lz);
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.4, 0.4), lavaMat);
      rotPivot.add(crossBeam);
      this.group.add(rotPivot);
      this.dynamicHazardArms.push(crossBeam);
      this.spinningObjects.push({ mesh: rotPivot, speed: (idx % 2 === 0 ? 1 : -1) * 2.2, axis: 'y' });
      this.colliders.push({
        box: new THREE.Box3().setFromObject(crossBeam),
        type: 'lava',
        mesh: crossBeam,
      });
    });

    // Checkpoint 11 (Stage 11 start - Tier 3 entry)
    this.createCheckpoint(new THREE.Vector3(0, 48.5, -550), 11);

    // =========================================================================
    // TIER 3: DIFÍCIL (Stages 11 - 15)
    // =========================================================================

    // --------------------------------------------------
    // STAGE 11: Lava Rapids Gauntlet (Small Zig-zag Columns)
    // --------------------------------------------------
    for (let i = 0; i < 7; i++) {
      const x = (i % 2 === 0 ? -2.8 : 2.8);
      const z = -560 - i * 6.5;
      const y = 49.0 + i * 0.3;
      this.createBlock(new THREE.Vector3(x, y, z), new THREE.Vector3(2.2, 0.8, 2.2), 0xf97316, 'solid');

      // Small lava river block underneath each jump
      const rapLava = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.3, 3.5), lavaMat);
      rapLava.position.set(0, y - 1.2, z);
      this.group.add(rapLava);
      this.colliders.push({
        box: new THREE.Box3().setFromObject(rapLava),
        type: 'lava',
        mesh: rapLava,
      });
    }

    // Checkpoint 12 (Stage 12 start)
    this.createCheckpoint(new THREE.Vector3(0, 51.5, -610), 12);

    // --------------------------------------------------
    // STAGE 12: Dual Spinning Blade Rollers
    // --------------------------------------------------
    [-620, -635, -650].forEach((rz, idx) => {
      const rollerPivot = new THREE.Group();
      rollerPivot.position.set(0, 53.0, rz);
      const rollerBlade = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.5, 0.5), lavaMat);
      rollerPivot.add(rollerBlade);
      this.group.add(rollerPivot);
      this.dynamicHazardArms.push(rollerBlade);
      this.spinningObjects.push({ mesh: rollerPivot, speed: (idx % 2 === 0 ? 2.5 : -2.5), axis: 'z' });
      this.colliders.push({
        box: new THREE.Box3().setFromObject(rollerBlade),
        type: 'lava',
        mesh: rollerBlade,
      });

      // Small walking beam
      this.createBlock(new THREE.Vector3(0, 51.5, rz), new THREE.Vector3(2.0, 0.6, 9), 0x475569, 'solid');
    });

    // Checkpoint 13 (Stage 13 start)
    this.createCheckpoint(new THREE.Vector3(0, 52.0, -665), 13);

    // --------------------------------------------------
    // STAGE 13: Floating Vertical Elevator Pistons
    // --------------------------------------------------
    for (let i = 0; i < 4; i++) {
      const z = -678 - i * 11;
      const pMesh = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 4.2), neonMat(0x06b6d4));
      pMesh.position.set(i % 2 === 0 ? -1.8 : 1.8, 52.0, z);
      pMesh.castShadow = true;
      this.group.add(pMesh);

      this.movingPlatforms.push({
        mesh: pMesh,
        startPos: new THREE.Vector3(i % 2 === 0 ? -1.8 : 1.8, 50.0, z),
        endPos: new THREE.Vector3(i % 2 === 0 ? -1.8 : 1.8, 58.0, z),
        speed: 1.5 + i * 0.3,
        phase: i * 1.2,
      });
      this.colliders.push({
        box: new THREE.Box3().setFromObject(pMesh),
        type: 'solid',
        mesh: pMesh,
      });
    }

    // Checkpoint 14 (Stage 14 start)
    this.createCheckpoint(new THREE.Vector3(0, 56.5, -725), 14);

    // --------------------------------------------------
    // STAGE 14: Disappearing Glass & Laser Bridge
    // --------------------------------------------------
    for (let pair = 0; pair < 6; pair++) {
      const z = -736 - pair * 7.0;
      const fakeOnLeft = (pair % 3 === 0);
      this.createGlassTile(new THREE.Vector3(-2.2, 56.5, z), fakeOnLeft);
      this.createGlassTile(new THREE.Vector3(2.2, 56.5, z), !fakeOnLeft);

      if (pair % 2 === 1) {
        const killbar = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.4, 0.4), lavaMat);
        killbar.position.set(0, 58.0, z);
        this.group.add(killbar);
        this.colliders.push({
          box: new THREE.Box3().setFromObject(killbar),
          type: 'lava',
          mesh: killbar,
        });
      }
    }

    // Checkpoint 15 (Stage 15 start)
    this.createCheckpoint(new THREE.Vector3(0, 57.0, -785), 15);

    // --------------------------------------------------
    // STAGE 15: Speed Trampoline Super-Jumps
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 57.0, -796), new THREE.Vector3(5, 0.8, 5), 0x06b6d4, 'bounce', 34);
    this.createBlock(new THREE.Vector3(0, 68.0, -818), new THREE.Vector3(5, 0.8, 5), 0x06b6d4, 'bounce', 34);
    this.createBlock(new THREE.Vector3(0, 76.0, -840), new THREE.Vector3(6, 0.8, 6), 0x8b5cf6, 'solid');

    // Checkpoint 16 (Stage 16 start - Tier 4 EXTREMO)
    this.createCheckpoint(new THREE.Vector3(0, 76.5, -855), 16);

    // =========================================================================
    // TIER 4: EXTREMO (Stages 16 - 20)
    // =========================================================================

    // --------------------------------------------------
    // STAGE 16: Micro-Ledge Neon Beams
    // --------------------------------------------------
    for (let i = 0; i < 8; i++) {
      const x = Math.sin(i * 1.1) * 3.5;
      const z = -868 - i * 7.0;
      const y = 77.0 + i * 0.4;
      this.createBlock(new THREE.Vector3(x, y, z), new THREE.Vector3(1.3, 0.6, 1.3), 0xec4899, 'solid');
    }

    // Checkpoint 17 (Stage 17 start)
    this.createCheckpoint(new THREE.Vector3(0, 80.5, -930), 17);

    // --------------------------------------------------
    // STAGE 17: Triple Pendulum Canyon
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 80.5, -965), new THREE.Vector3(2.5, 0.8, 62), 0x1e293b, 'solid');

    [-945, -965, -985].forEach((pz, idx) => {
      const pendPivot = new THREE.Group();
      pendPivot.position.set(0, 86.5, pz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 0.4), new THREE.MeshStandardMaterial({ color: 0x64748b }));
      arm.position.y = -3;
      const hammer = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), lavaMat);
      hammer.position.y = -6;
      pendPivot.add(arm, hammer);
      this.group.add(pendPivot);
      this.dynamicHazardArms.push(hammer);
      this.spinningObjects.push({ mesh: pendPivot, speed: (idx % 2 === 0 ? 2.2 : -2.2), axis: 'z' });
      this.colliders.push({
        box: new THREE.Box3().setFromObject(hammer),
        type: 'lava',
        mesh: hammer,
      });
    });

    // Checkpoint 18 (Stage 18 start)
    this.createCheckpoint(new THREE.Vector3(0, 81.0, -1005), 18);

    // --------------------------------------------------
    // STAGE 18: Shifting Hexagon Stepping Stones
    // --------------------------------------------------
    for (let i = 0; i < 5; i++) {
      const z = -1018 - i * 11.0;
      const hex = new THREE.Mesh(
        new THREE.CylinderGeometry(2.0, 2.0, 0.8, 6),
        neonMat(0xf43f5e)
      );
      hex.position.set(0, 81.0, z);
      this.group.add(hex);

      this.movingPlatforms.push({
        mesh: hex,
        startPos: new THREE.Vector3(-4.5, 81.0, z),
        endPos: new THREE.Vector3(4.5, 81.0, z),
        speed: 2.0 + i * 0.4,
        phase: i * 0.9,
      });
      this.colliders.push({
        box: new THREE.Box3().setFromObject(hex),
        type: 'solid',
        mesh: hex,
      });
    }

    // Checkpoint 19 (Stage 19 start)
    this.createCheckpoint(new THREE.Vector3(0, 81.5, -1080), 19);

    // --------------------------------------------------
    // STAGE 19: The Gauntlet of Fire
    // --------------------------------------------------
    this.createBlock(new THREE.Vector3(0, 81.5, -1125), new THREE.Vector3(4.0, 0.8, 80), 0xd97706, 'solid');

    for (let i = 0; i < 9; i++) {
      const z = -1095 - i * 8.0;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 0.45), lavaMat);
      beam.position.set(0, 82.5, z);
      this.group.add(beam);
      this.colliders.push({
        box: new THREE.Box3().setFromObject(beam),
        type: 'lava',
        mesh: beam,
      });
    }

    // Checkpoint 20 (Final stage entry)
    this.createCheckpoint(new THREE.Vector3(0, 82.0, -1175), 20);

    // --------------------------------------------------
    // STAGE 20: VICTORY ISLAND - CELESTIAL GOLDEN CITADEL
    // --------------------------------------------------
    const victoryPos = new THREE.Vector3(0, 82.0, -1220);

    // Grand Island (Solid + Finish)
    this.createBlock(victoryPos, new THREE.Vector3(36, 2.5, 36), 0x10b981, 'finish');

    // Winner Podium (Gold, Silver, Bronze steps)
    this.createBlock(victoryPos.clone().add(new THREE.Vector3(0, 2.5, 0)), new THREE.Vector3(8, 3.5, 8), 0xfacc15, 'solid');
    this.createBlock(victoryPos.clone().add(new THREE.Vector3(-6, 1.5, 0)), new THREE.Vector3(5, 2.0, 5), 0x94a3b8, 'solid');
    this.createBlock(victoryPos.clone().add(new THREE.Vector3(6, 1.0, 0)), new THREE.Vector3(5, 1.5, 5), 0xb45309, 'solid');

    // Giant Rotating Diamond Trophy
    const trophy = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 0.3, 3.5, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.95, roughness: 0.1 })
    );
    trophy.position.copy(victoryPos).add(new THREE.Vector3(0, 7.5, 0));
    this.group.add(trophy);
    this.spinningObjects.push({ mesh: trophy, speed: 2.0, axis: 'y' });

    // Golden Floating Crown
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.3, 8, 16),
      neonMat(0xfef08a)
    );
    crown.position.copy(victoryPos).add(new THREE.Vector3(0, 11.0, 0));
    crown.rotation.x = Math.PI / 2;
    this.group.add(crown);
    this.spinningObjects.push({ mesh: crown, speed: -1.5, axis: 'y' });

    // Decorative Pillars around Victory Island
    const pillarPositions = [
      [-14, -14],
      [-14, 14],
      [14, -14],
      [14, 14],
    ];
    pillarPositions.forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.4, 14, 16),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.2, metalness: 0.7 })
      );
      pillar.position.set(px, 82.0 + 7, victoryPos.z + pz);
      this.group.add(pillar);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 12, 12),
        neonMat(0x38bdf8)
      );
      beacon.position.set(px, 82.0 + 14.5, victoryPos.z + pz);
      this.group.add(beacon);
    });

    // Giant Sky Lava Floor below entire Obby: falling off hits this and resets
    const voidLava = new THREE.Mesh(
      new THREE.PlaneGeometry(1200, 2200),
      lavaMat
    );
    voidLava.position.set(0, -12, -600);
    voidLava.rotation.x = -Math.PI / 2;
    this.group.add(voidLava);
    this.colliders.push({
      box: new THREE.Box3(new THREE.Vector3(-600, -30, -1600), new THREE.Vector3(600, -8, 400)),
      type: 'lava',
    });

    this.group.updateMatrixWorld(true);
  }

  private createBlock(
    pos: THREE.Vector3,
    size: THREE.Vector3,
    color: number,
    type: ObbyCollider['type'],
    bouncePower?: number
  ): THREE.Mesh {
    const geom = new THREE.BoxGeometry(size.x, size.y, size.z);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.15,
      map: createRobloxStudTexture(),
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    const halfX = size.x / 2;
    const halfY = size.y / 2;
    const halfZ = size.z / 2;

    const box = new THREE.Box3(
      new THREE.Vector3(pos.x - halfX, pos.y - halfY, pos.z - halfZ),
      new THREE.Vector3(pos.x + halfX, pos.y + halfY, pos.z + halfZ)
    );

    this.colliders.push({
      box,
      type,
      mesh,
      bouncePower,
    });

    if (type === 'finish' || type === 'bounce') {
      this.colliders.push({
        box: box.clone(),
        type: 'solid',
        mesh,
      });
    }

    return mesh;
  }

  private createGlassTile(pos: THREE.Vector3, isFake: boolean): THREE.Mesh {
    const geom = new THREE.BoxGeometry(3.2, 0.4, 4);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.6,
      roughness: 0.1,
      metalness: 0.1,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(pos);
    this.group.add(mesh);

    const box = new THREE.Box3(
      new THREE.Vector3(pos.x - 1.6, pos.y - 0.2, pos.z - 2),
      new THREE.Vector3(pos.x + 1.6, pos.y + 0.2, pos.z + 2)
    );

    this.colliders.push({
      box,
      type: isFake ? 'glass_fake' : 'solid',
      mesh,
    });
    return mesh;
  }

  private createCheckpoint(pos: THREE.Vector3, stageNum: number, isInitial = false) {
    this.checkpoints[stageNum - 1] = pos.clone().add(new THREE.Vector3(0, 1.2, 0));

    const tier = ObbyWorld.getTier(stageNum);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: isInitial ? 0x22c55e : tier.bgHex, roughness: 0.5 })
    );
    base.position.copy(pos);
    base.receiveShadow = true;
    this.group.add(base);

    // Glowing Checkpoint Pad
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 0.1, 24),
      new THREE.MeshStandardMaterial({
        color: isInitial ? 0x4ade80 : tier.bgHex,
        emissive: new THREE.Color(isInitial ? 0x4ade80 : tier.bgHex),
        emissiveIntensity: 0.6,
      })
    );
    pad.position.copy(pos).add(new THREE.Vector3(0, 0.25, 0));
    this.group.add(pad);

    // Floating Stage Hologram Badge
    const stageSign = this.createStageNumberSprite(stageNum, tier);
    stageSign.position.copy(pos).add(new THREE.Vector3(0, 3.8, 0));
    this.group.add(stageSign);

    const solidBox = new THREE.Box3(
      new THREE.Vector3(pos.x - 4, pos.y - 0.2, pos.z - 4),
      new THREE.Vector3(pos.x + 4, pos.y + 0.2, pos.z + 4)
    );
    this.colliders.push({
      box: solidBox,
      type: 'solid',
      mesh: base,
    });

    const triggerBox = new THREE.Box3(
      new THREE.Vector3(pos.x - 4.2, pos.y - 0.5, pos.z - 4.2),
      new THREE.Vector3(pos.x + 4.2, pos.y + 6.0, pos.z + 4.2)
    );
    this.colliders.push({
      box: triggerBox,
      type: 'checkpoint',
      stageIndex: stageNum,
      mesh: pad,
    });
  }

  private createStageNumberSprite(num: number, tier: ObbyTierInfo): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 132, 132, 24);
    ctx.fill();

    ctx.strokeStyle = tier.color;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = tier.color;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`FASE`, 80, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px sans-serif';
    ctx.fillText(`${num}`, 80, 110);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: texture });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(3, 3, 1);
    return sprite;
  }

  public update(delta: number, time: number) {
    if (this.lavaUpdate) {
      this.lavaUpdate(time);
    }

    // Spin obstacles
    this.spinningObjects.forEach(({ mesh, speed, axis }) => {
      mesh.rotation[axis] += speed * delta;
    });

    // Move platforms
    this.movingPlatforms.forEach((p) => {
      p.phase += p.speed * delta;
      const t = (Math.sin(p.phase) + 1) / 2;
      p.mesh.position.lerpVectors(p.startPos, p.endPos, t);
    });

    // Update dynamic collider boxes
    this.dynamicHazardArms.forEach((arm) => {
      arm.updateMatrixWorld(true);
    });

    this.colliders.forEach((c) => {
      if (c.mesh) {
        if (this.dynamicHazardArms.includes(c.mesh)) {
          c.box.setFromObject(c.mesh);
        } else if (
          this.spinningObjects.some((s) => s.mesh === c.mesh) ||
          this.movingPlatforms.some((m) => m.mesh === c.mesh)
        ) {
          c.box.setFromObject(c.mesh as THREE.Mesh);
        }
      }
    });

    this.updateOfficialNpcs(delta, time);
  }

  private createNpcNameTag(name: string, accentHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.roundRect(14, 10, 228, 44, 14);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    sprite.scale.set(2.5, 0.62, 1);
    return sprite;
  }

  private createOfficialNpcRig(charId: OfficialCharacterId, name: string, accentHex: string): CharacterRig {
    const cfg: AvatarConfig = {
      name,
      officialCharacterId: charId,
      headColor: '#ffdbac',
      torsoColor: '#141418',
      leftArmColor: '#141418',
      rightArmColor: '#141418',
      leftLegColor: '#111217',
      rightLegColor: '#111217',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      pet: 'none',
      equippedSkinId: null,
    };
    const rig = createCharacter(cfg);
    const tag = this.createNpcNameTag(name, accentHex);
    tag.position.set(0, 4.7, 0);
    rig.root.add(tag);
    this.group.add(rig.root);
    return rig;
  }

  private spawnOfficialNpcs() {
    this.npcRunners = [];

    const stage1Waypoints = [
      new THREE.Vector3(-1.8, 0.2, -1.6),
      new THREE.Vector3(-2.2, 0.85, -5),
      new THREE.Vector3(2.2, 1.3, -10),
      new THREE.Vector3(-2.2, 1.75, -15),
      new THREE.Vector3(2.2, 2.2, -20),
      new THREE.Vector3(-2.2, 2.65, -25),
      new THREE.Vector3(2.2, 3.1, -30),
      new THREE.Vector3(0, 3.4, -35.5),
    ];

    const stage3Waypoints = [
      new THREE.Vector3(-1.4, 4.6, -86),
      new THREE.Vector3(1.4, 4.6, -98),
      new THREE.Vector3(-1.4, 4.6, -110),
      new THREE.Vector3(1.4, 4.6, -124),
      new THREE.Vector3(0, 4.6, -138),
    ];

    // 1. Guide Lara greeting player at Stage 1 spawn pad
    const laraGuideRig = this.createOfficialNpcRig('char3', 'Lara', '#ec4899');
    laraGuideRig.root.position.set(2.9, 0.2, -1.8);
    laraGuideRig.root.rotation.y = -0.35;
    this.npcRunners.push({
      id: 'obby_lara_guide',
      name: 'Lara',
      rig: laraGuideRig,
      waypoints: [new THREE.Vector3(2.9, 0.2, -1.8)],
      progress: 0,
      speed: 0,
      jumpHeight: 0,
      emote: 'wave',
    });

    // 2. Zoe jumping along Stage 1 stepping stones (with animated hover drone!)
    const zoeRig = this.createOfficialNpcRig('char1', 'Zoe', '#2563eb');
    this.npcRunners.push({
      id: 'obby_zoe_runner',
      name: 'Zoe',
      rig: zoeRig,
      waypoints: stage1Waypoints,
      progress: 0.08,
      speed: 0.56,
      jumpHeight: 1.45,
      emote: null,
    });

    // 3. Theo racing further ahead on Stage 1 stepping stones
    const theoRig = this.createOfficialNpcRig('char5', 'Theo', '#22c55e');
    this.npcRunners.push({
      id: 'obby_theo_runner',
      name: 'Theo',
      rig: theoRig,
      waypoints: stage1Waypoints,
      progress: 0.42,
      speed: 0.52,
      jumpHeight: 1.5,
      emote: null,
    });

    // 4. Lucas running Stage 1 with glowing energy cube
    const lucasRig = this.createOfficialNpcRig('char6', 'Lucas', '#f97316');
    this.npcRunners.push({
      id: 'obby_lucas_runner',
      name: 'Lucas',
      rig: lucasRig,
      waypoints: stage1Waypoints,
      progress: 0.74,
      speed: 0.50,
      jumpHeight: 1.42,
      emote: null,
    });

    // 5. Beto cheering on Stage 1 starter overlook
    const betoRig = this.createOfficialNpcRig('char2', 'Beto', '#f59e0b');
    betoRig.root.position.set(-3.1, 0.2, -2.0);
    betoRig.root.rotation.y = 0.42;
    this.npcRunners.push({
      id: 'obby_beto_builder',
      name: 'Beto',
      rig: betoRig,
      waypoints: [new THREE.Vector3(-3.1, 0.2, -2.0)],
      progress: 0,
      speed: 0,
      jumpHeight: 0,
      emote: 'cheer',
    });

    // 6. Kael hopping Stage 3 neon lasers
    const kaelRig = this.createOfficialNpcRig('char7', 'Kael', '#9333ea');
    this.npcRunners.push({
      id: 'obby_kael_runner',
      name: 'Kael',
      rig: kaelRig,
      waypoints: stage3Waypoints,
      progress: 0.1,
      speed: 0.42,
      jumpHeight: 1.35,
      emote: null,
    });

    // 7. Mia hopping Stage 3 neon lasers ahead
    const miaRig = this.createOfficialNpcRig('char4', 'Mia', '#4ca626');
    this.npcRunners.push({
      id: 'obby_mia_runner',
      name: 'Mia',
      rig: miaRig,
      waypoints: stage3Waypoints,
      progress: 0.55,
      speed: 0.46,
      jumpHeight: 1.35,
      emote: null,
    });

    // 8. Champion Lara celebrating on Victory Island Silver Podium
    const victoryLaraRig = this.createOfficialNpcRig('char3', 'Lara ★', '#facc15');
    victoryLaraRig.root.position.set(-6, 84.5, -1220);
    this.npcRunners.push({
      id: 'obby_victory_champion',
      name: 'Lara ★',
      rig: victoryLaraRig,
      waypoints: [new THREE.Vector3(-6, 84.5, -1220)],
      progress: 0,
      speed: 0,
      jumpHeight: 0,
      emote: 'cheer',
    });
  }

  private updateOfficialNpcs(delta: number, time: number) {
    for (const npc of this.npcRunners) {
      if (npc.waypoints.length <= 1 || npc.speed <= 0) {
        npc.rig.updateAnimation(time, false, false, npc.emote, false);
        continue;
      }

      const segCount = npc.waypoints.length - 1;
      npc.progress = (npc.progress + (npc.speed * delta) / segCount) % 1;

      // Ping-pong along waypoints cleanly
      const pingPong = npc.progress <= 0.5 ? npc.progress * 2 : (1 - npc.progress) * 2;
      const scaled = pingPong * segCount;
      const idx = Math.min(segCount - 1, Math.floor(scaled));
      const segT = scaled - idx;

      const forwardDir = npc.progress <= 0.5;
      const fromPt = forwardDir ? npc.waypoints[idx] : npc.waypoints[idx + 1];
      const toPt = forwardDir ? npc.waypoints[idx + 1] : npc.waypoints[idx];
      const localT = forwardDir ? segT : 1 - segT;

      const x = THREE.MathUtils.lerp(fromPt.x, toPt.x, localT);
      const baseY = THREE.MathUtils.lerp(fromPt.y, toPt.y, localT);
      const z = THREE.MathUtils.lerp(fromPt.z, toPt.z, localT);
      const jumpArc = Math.sin(localT * Math.PI) * npc.jumpHeight;

      npc.rig.root.position.set(x, baseY + jumpArc, z);
      const dx = toPt.x - fromPt.x;
      const dz = toPt.z - fromPt.z;
      if (dx * dx + dz * dz > 0.001) {
        npc.rig.root.rotation.y = Math.atan2(dx, dz);
      }

      npc.rig.updateAnimation(time, true, jumpArc > 0.25, null, false);
    }
  }
}
