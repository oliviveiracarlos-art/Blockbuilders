import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import { AvatarConfig, OfficialCharacterId, ZombieMatchState } from '../types/game';

export interface ZombieCollider {
  box: THREE.Box3;
  active: boolean;
  type: 'solid';
}

interface CabinData {
  id: string;
  name: string;
  center: THREE.Vector3;
  rotationY: number;
  interiorBounds: THREE.Box3;
  doorWorldPos: THREE.Vector3;
  doorPivot: THREE.Group;
  doorMesh: THREE.Mesh;
  doorCollider: ZombieCollider;
  isOpen: boolean;
  targetAngle: number;
  currentAngle: number;
  lanternLight: THREE.PointLight;
}

interface ZombieEntity {
  id: string;
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  position: THREE.Vector3;
  wanderTarget: THREE.Vector3;
  speed: number;
  isChasing: boolean;
  groanTimer: number;
  phase: number;
}

interface SurvivorNpc {
  id: string;
  name: string;
  rig: CharacterRig;
  homePos: THREE.Vector3;
  position: THREE.Vector3;
  targetPos: THREE.Vector3;
  phase: number;
}

export class ZombieWorld {
  public group: THREE.Group;
  public colliders: ZombieCollider[] = [];
  public cabins: CabinData[] = [];
  public zombies: ZombieEntity[] = [];
  public survivorNpcs: SurvivorNpc[] = [];

  public readonly forestRadius: number = 55;
  public readonly matchDuration: number = 180.0; // 3 min night (00:00 -> 06:00)

  public matchStatus: 'countdown' | 'in_progress' | 'survived' | 'defeated' = 'countdown';
  public countdown: number = 3.0;
  public timeRemaining: number = 180.0;
  public playerHealth: number = 100;
  public readonly maxHealth: number = 100;
  public rewardCoins: number = 0;

  private damageCooldown: number = 0;
  private firefliesPoints!: THREE.Points;
  private campfireLight!: THREE.PointLight;

  public onMatchStateChange?: (state: ZombieMatchState) => void;
  public onChatMessage?: (sender: string, text: string, type: 'system' | 'vip' | 'player') => void;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ZombieWorld';
    this.buildForestGround();
    this.buildCampfireClearing();
    this.buildCabins();
    this.buildForestTreesAndRocks();
    this.buildFireflies();
    this.spawnZombies();
    this.spawnSurvivorNpcs();
  }

  private createForestGroundTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#142419';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 1 + Math.random() * 3.5;
      ctx.fillStyle = Math.random() > 0.45 ? 'rgba(34, 65, 39, 0.55)' : 'rgba(18, 28, 20, 0.6)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
    return tex;
  }

  private buildForestGround() {
    const tex = this.createForestGroundTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.95,
        metalness: 0.02,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Subtle solid ground slab underneath
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(140, 2, 140),
      new THREE.MeshStandardMaterial({ color: 0x0f1a12 })
    );
    slab.position.set(0, -1.02, 0);
    this.group.add(slab);
    this.colliders.push({
      box: new THREE.Box3().setFromObject(slab),
      active: true,
      type: 'solid',
    });
  }

  private buildCampfireClearing() {
    // Dirt clearing ring
    const ring = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 24),
      new THREE.MeshStandardMaterial({ color: 0x2c241b, roughness: 0.95 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.03, 0);
    this.group.add(ring);

    // Campfire logs & embers at (0, 0, -2.5)
    const fireGroup = new THREE.Group();
    fireGroup.position.set(0, 0, -2.5);
    const logMat = new THREE.MeshStandardMaterial({ color: 0x4a2e19, roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.8, 8), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 4;
      log.position.y = 0.16;
      fireGroup.add(log);
    }

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.0, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    flame.position.y = 0.55;
    fireGroup.add(flame);

    this.campfireLight = new THREE.PointLight(0xfb923c, 3.0, 18);
    this.campfireLight.position.set(0, 1.5, 0);
    fireGroup.add(this.campfireLight);
    this.group.add(fireGroup);
  }

  // ---------------------------------------------------------------------------
  // FEW SCATTERED HIDEOUT CABINS WITH OPERABLE DOORS
  // ---------------------------------------------------------------------------
  private buildCabins() {
    const specs = [
      { id: 'cabin_north', name: 'Cabana do Pinheiro', x: -20, z: -24, rotY: 0 },
      { id: 'cabin_east', name: 'Cabana da Coruja', x: 26, z: -12, rotY: -Math.PI / 2 },
      { id: 'cabin_south', name: 'Cabana do Lago', x: 18, z: 26, rotY: Math.PI },
      { id: 'cabin_west', name: 'Cabana da Neblina', x: -25, z: 20, rotY: Math.PI / 2 },
    ];

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3f2612, roughness: 0.88 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x52341b, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.75 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x8c5527, roughness: 0.7 });

    specs.forEach((spec) => {
      const cabinGroup = new THREE.Group();
      cabinGroup.position.set(spec.x, 0, spec.z);
      cabinGroup.rotation.y = spec.rotY;
      this.group.add(cabinGroup);

      const W = 7.4;
      const D = 6.6;
      const H = 4.0;
      const thick = 0.4;

      // Wooden Floor
      const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, D), floorMat);
      floor.position.set(0, 0.15, 0);
      floor.receiveShadow = true;
      cabinGroup.add(floor);

      // Helper to register rotated collider accurately in world space
      const addWallMesh = (
        sx: number,
        sy: number,
        sz: number,
        lx: number,
        ly: number,
        lz: number,
        mat: THREE.Material,
        withCollider = true
      ) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
        m.position.set(lx, ly, lz);
        m.castShadow = true;
        m.receiveShadow = true;
        cabinGroup.add(m);
        cabinGroup.updateMatrixWorld(true);
        if (withCollider) {
          this.colliders.push({
            box: new THREE.Box3().setFromObject(m),
            active: true,
            type: 'solid',
          });
        }
        return m;
      };

      // Back, Left, Right walls
      addWallMesh(W, H, thick, 0, H / 2 + 0.15, -D / 2 + thick / 2, woodMat);
      addWallMesh(thick, H, D, -W / 2 + thick / 2, H / 2 + 0.15, 0, woodMat);
      addWallMesh(thick, H, D, W / 2 - thick / 2, H / 2 + 0.15, 0, woodMat);

      // Front wall split around a 2.2m doorway
      const sideFrontW = (W - 2.2) / 2;
      addWallMesh(sideFrontW, H, thick, -W / 2 + sideFrontW / 2, H / 2 + 0.15, D / 2 - thick / 2, woodMat);
      addWallMesh(sideFrontW, H, thick, W / 2 - sideFrontW / 2, H / 2 + 0.15, D / 2 - thick / 2, woodMat);
      // Lintel above door
      addWallMesh(2.2, 1.0, thick, 0, H - 0.35, D / 2 - thick / 2, darkWoodMat, false);

      // Pitched Roof (visual, non-blocking)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.2, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(0, H + 1.2, 0);
      cabinGroup.add(roof);

      // Glowing Interior Lantern + Light Beacon
      const lanternBulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.5, 0.4),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      lanternBulb.position.set(0, H - 0.5, 0);
      cabinGroup.add(lanternBulb);

      const lanternLight = new THREE.PointLight(0xfbbf24, 2.4, 16);
      lanternLight.position.set(0, H - 0.8, 0);
      cabinGroup.add(lanternLight);

      // Porch Lantern above door to spot cabins in the dark woods
      const porchBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      porchBulb.position.set(0, H - 0.3, D / 2 + 0.35);
      cabinGroup.add(porchBulb);

      // Operable Hinged Door
      const doorPivot = new THREE.Group();
      doorPivot.position.set(-1.1, 0.3, D / 2 - thick / 2);
      cabinGroup.add(doorPivot);

      const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.8, 0.25), doorMat);
      doorMesh.position.set(1.075, 1.4, 0);
      doorMesh.castShadow = true;
      doorPivot.add(doorMesh);

      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 })
      );
      handle.position.set(1.85, 1.35, 0.16);
      doorPivot.add(handle);

      cabinGroup.updateMatrixWorld(true);

      const doorCollider: ZombieCollider = {
        box: new THREE.Box3().setFromObject(doorMesh),
        active: true,
        type: 'solid',
      };
      this.colliders.push(doorCollider);

      // Interior safety bounds in world space
      const innerHalfW = W / 2 - 0.55;
      const innerHalfD = D / 2 - 0.55;
      const pMin = new THREE.Vector3(-innerHalfW, 0, -innerHalfD).applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rotY).add(cabinGroup.position);
      const pMax = new THREE.Vector3(innerHalfW, H, innerHalfD).applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rotY).add(cabinGroup.position);
      const interiorBounds = new THREE.Box3().setFromPoints([pMin, pMax]);

      const doorWorldPos = new THREE.Vector3(0, 1.2, D / 2)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rotY)
        .add(cabinGroup.position);

      this.cabins.push({
        id: spec.id,
        name: spec.name,
        center: cabinGroup.position.clone(),
        rotationY: spec.rotY,
        interiorBounds,
        doorWorldPos,
        doorPivot,
        doorMesh,
        doorCollider,
        isOpen: false,
        targetAngle: 0,
        currentAngle: 0,
        lanternLight,
      });
    });
  }

  // ---------------------------------------------------------------------------
  // NIGHT FOREST TREES & ROCKS
  // ---------------------------------------------------------------------------
  private buildForestTreesAndRocks() {
    const treePositions: { x: number; z: number; scale: number }[] = [];

    // 1. Dense Outer Forest Boundary Wall (blocks horizon edge cleanly)
    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2;
      const r = this.forestRadius + 2 + (i % 3) * 2.5;
      treePositions.push({
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        scale: 1.25 + (i % 4) * 0.15,
      });
    }

    // 2. Interior Scattered Forest Trees (avoid clearing and cabins)
    let attempts = 0;
    while (treePositions.length < 130 && attempts < 400) {
      attempts++;
      const angle = Math.random() * Math.PI * 2;
      const radius = 10 + Math.random() * (this.forestRadius - 12);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      // Skip center spawn clearing
      if (Math.hypot(x, z) < 9.5) continue;

      // Skip cabins footprints & front doorway approach
      const nearCabin = this.cabins.some((c) => c.center.distanceTo(new THREE.Vector3(x, 0, z)) < 8.5);
      if (nearCabin) continue;

      // Keep minimum spacing between interior trees
      const tooClose = treePositions.some((t) => Math.hypot(t.x - x, t.z - z) < 4.5);
      if (tooClose) continue;

      treePositions.push({ x, z, scale: 0.85 + Math.random() * 0.55 });
    }

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.95 });
    const pineMat1 = new THREE.MeshStandardMaterial({ color: 0x0f2e1d, roughness: 0.9 });
    const pineMat2 = new THREE.MeshStandardMaterial({ color: 0x163d26, roughness: 0.9 });

    const trunkMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.42, 0.58, 4.2, 7),
      trunkMat,
      treePositions.length
    );
    const coneBottomMesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(2.5, 4.4, 7),
      pineMat1,
      treePositions.length
    );
    const coneTopMesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.85, 3.6, 7),
      pineMat2,
      treePositions.length
    );

    const dummy = new THREE.Object3D();
    treePositions.forEach((tp, idx) => {
      dummy.position.set(tp.x, 2.1 * tp.scale, tp.z);
      dummy.scale.set(tp.scale, tp.scale, tp.scale);
      dummy.rotation.y = (idx * 1.1) % Math.PI;
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, 4.6 * tp.scale, tp.z);
      dummy.updateMatrix();
      coneBottomMesh.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, 6.9 * tp.scale, tp.z);
      dummy.updateMatrix();
      coneTopMesh.setMatrixAt(idx, dummy.matrix);

      // Register trunk collider for interior trees
      if (Math.hypot(tp.x, tp.z) <= this.forestRadius + 1) {
        const r = 0.55 * tp.scale;
        this.colliders.push({
          box: new THREE.Box3(
            new THREE.Vector3(tp.x - r, 0, tp.z - r),
            new THREE.Vector3(tp.x + r, 4.0 * tp.scale, tp.z + r)
          ),
          active: true,
          type: 'solid',
        });
      }
    });

    trunkMesh.instanceMatrix.needsUpdate = true;
    coneBottomMesh.instanceMatrix.needsUpdate = true;
    coneTopMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.computeBoundingSphere();
    coneBottomMesh.computeBoundingSphere();
    coneTopMesh.computeBoundingSphere();
    this.group.add(trunkMesh, coneBottomMesh, coneTopMesh);

    // Dark Forest Rocks
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.3;
      const dist = 14 + (i % 5) * 7.5;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      if (this.cabins.some((c) => c.center.distanceTo(new THREE.Vector3(rx, 0, rz)) < 8)) continue;

      const s = 0.9 + (i % 3) * 0.45;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
      rock.position.set(rx, s * 0.45, rz);
      rock.rotation.set(i, i * 0.7, 0);
      this.group.add(rock);
      this.colliders.push({
        box: new THREE.Box3().setFromObject(rock),
        active: true,
        type: 'solid',
      });
    }
  }

  private buildFireflies() {
    const count = 120;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = 0.8 + Math.random() * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa3e635,
      size: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    this.firefliesPoints = new THREE.Points(geo, mat);
    this.group.add(this.firefliesPoints);
  }

  // ---------------------------------------------------------------------------
  // ZOMBIE HORDE SPAWNER
  // ---------------------------------------------------------------------------
  private spawnZombies() {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 22 + (i % 4) * 7;
      const pos = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      this.createZombie(`zombie_${i}`, pos, i);
    }
  }

  private createZombie(id: string, spawnPos: THREE.Vector3, idx: number) {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.72 });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: idx % 2 === 0 ? 0x1e293b : 0x312e81,
      roughness: 0.85,
    });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.88 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.78 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.8 });

    // Sculpted Tapered Legs (pivoted at hip for smooth walking)
    const buildZombieLeg = (x: number) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(x, 1.32, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.88, 6, 12), pantsMat);
      thigh.position.y = -0.58;
      thigh.castShadow = true;
      legPivot.add(thigh);
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.22, 6, 10), shoeMat);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -1.16, 0.08);
      shoe.castShadow = true;
      legPivot.add(shoe);
      g.add(legPivot);
      return legPivot;
    };

    const leftLeg = buildZombieLeg(-0.24);
    const rightLeg = buildZombieLeg(0.24);

    // Sculpted Torso (capsule silhouette)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.62, 8, 16), shirtMat);
    torso.scale.set(1.06, 1.0, 0.68);
    torso.position.set(0, 1.88, 0);
    torso.castShadow = true;
    g.add(torso);

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.26, 12), skinMat);
    neck.position.set(0, 2.46, 0);
    g.add(neck);

    // Sculpted Rounded Zombie Head (slightly tilted forward/side)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.94, 0.04);
    headGroup.rotation.z = idx % 2 === 0 ? 0.08 : -0.08;
    headGroup.rotation.x = 0.12;
    g.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), skinMat);
    head.scale.set(1.0, 1.04, 0.96);
    head.castShadow = true;
    headGroup.add(head);

    // Messy Hair Tufts
    for (let h = 0; h < 5; h++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 8), hairMat);
      const ang = -0.7 + h * 0.35;
      tuft.position.set(Math.sin(ang) * 0.24, 0.42, -0.05 + Math.cos(ang) * 0.08);
      tuft.rotation.z = -ang * 0.6;
      tuft.rotation.x = -0.25;
      headGroup.add(tuft);
    }

    // Glowing Round Zombie Eyes + Angled Brow
    [-0.17, 0.17].forEach((ex, i) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), eyeMat);
      eye.position.set(ex, 0.04, 0.41);
      headGroup.add(eye);

      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.14, 4, 6), browMat);
      brow.rotation.z = i === 0 ? Math.PI / 2 - 0.32 : Math.PI / 2 + 0.32;
      brow.position.set(ex, 0.14, 0.42);
      headGroup.add(brow);
    });

    // Outstretched Sculpted Zombie Arms (pivoted at shoulder)
    const buildZombieArm = (x: number) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(x, 2.24, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), shirtMat);
      armPivot.add(shoulder);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.38, 6, 10), shirtMat);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(0, 0, 0.24);
      armPivot.add(sleeve);
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 6, 10), skinMat);
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, -0.02, 0.64);
      forearm.castShadow = true;
      armPivot.add(forearm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
      hand.position.set(0, -0.03, 0.94);
      armPivot.add(hand);
      g.add(armPivot);
      return armPivot;
    };

    const leftArm = buildZombieArm(-0.54);
    const rightArm = buildZombieArm(0.54);

    g.position.copy(spawnPos);
    this.group.add(g);

    this.zombies.push({
      id,
      group: g,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      position: spawnPos.clone(),
      wanderTarget: spawnPos.clone(),
      speed: 5.4 + (idx % 4) * 0.45,
      isChasing: false,
      groanTimer: 2 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
    });
  }

  public getPlayerSpawnPoint(): THREE.Vector3 {
    return new THREE.Vector3(0, 1.0, 2.5);
  }

  // ---------------------------------------------------------------------------
  // CABIN DOOR INTERACTION & SAFE SHELTER CHECKS
  // ---------------------------------------------------------------------------
  public getClosestDoorInfo(playerPos: THREE.Vector3): { cabin: CabinData; dist: number } | null {
    let best: { cabin: CabinData; dist: number } | null = null;
    for (const cabin of this.cabins) {
      const dist = cabin.doorWorldPos.distanceTo(playerPos);
      if (dist <= 4.5 && (!best || dist < best.dist)) {
        best = { cabin, dist };
      }
    }
    return best;
  }

  public toggleClosestDoor(playerPos: THREE.Vector3): boolean {
    const closest = this.getClosestDoorInfo(playerPos);
    if (!closest) return false;

    const { cabin } = closest;
    cabin.isOpen = !cabin.isOpen;
    cabin.targetAngle = cabin.isOpen ? -Math.PI * 0.55 : 0;
    cabin.doorCollider.active = !cabin.isOpen;
    soundEngine.playDoorToggle(cabin.isOpen);

    if (!cabin.isOpen && cabin.interiorBounds.containsPoint(playerPos)) {
      this.onChatMessage?.('ZOMBIE ZONE', `🚪 Você fechou a porta da ${cabin.name}. Fique seguro até amanhecer!`, 'system');
    }
    this.broadcastState();
    return true;
  }

  public getPlayerCabin(playerPos: THREE.Vector3): CabinData | null {
    for (const cabin of this.cabins) {
      if (cabin.interiorBounds.containsPoint(playerPos)) {
        return cabin;
      }
    }
    return null;
  }

  public markDefeated() {
    if (this.matchStatus === 'defeated' || this.matchStatus === 'survived') return;
    this.matchStatus = 'defeated';
    this.playerHealth = 0;
    soundEngine.playOof();
    this.broadcastState();
  }

  // ---------------------------------------------------------------------------
  // MAIN UPDATE LOOP
  // ---------------------------------------------------------------------------
  public update(delta: number, time: number, playerPos: THREE.Vector3, onDamagePlayer?: (amount: number) => void) {
    if (this.damageCooldown > 0) {
      this.damageCooldown = Math.max(0, this.damageCooldown - delta);
    }

    // Flicker campfire & cabin lanterns gently
    if (this.campfireLight) {
      this.campfireLight.intensity = 2.6 + Math.sin(time * 9) * 0.45;
    }

    // Smoothly animate cabin doors
    this.cabins.forEach((cabin) => {
      if (Math.abs(cabin.currentAngle - cabin.targetAngle) > 0.01) {
        cabin.currentAngle = THREE.MathUtils.lerp(cabin.currentAngle, cabin.targetAngle, Math.min(1, delta * 10));
        cabin.doorPivot.rotation.y = cabin.currentAngle;
        cabin.doorPivot.updateMatrixWorld(true);
        if (!cabin.isOpen) {
          cabin.doorCollider.box.setFromObject(cabin.doorMesh);
        }
      }
    });

    // Animate fireflies gently
    if (this.firefliesPoints) {
      this.firefliesPoints.rotation.y = time * 0.03;
    }

    if (this.matchStatus === 'countdown') {
      this.countdown -= delta;
      this.updateSurvivors(delta, time, false);
      if (this.countdown <= 0) {
        this.matchStatus = 'in_progress';
        this.countdown = 0;
        soundEngine.playZombieGroan();
        this.onChatMessage?.(
          'ZOMBIE ZONE',
          '🌕 A noite caiu! Sobreviva até 06:00 AM ou esconda-se dentro de uma cabana fechando a porta!',
          'vip'
        );
      }
      this.broadcastState();
      return;
    }

    if (this.matchStatus === 'survived' || this.matchStatus === 'defeated') {
      this.updateSurvivors(delta, time, false, this.matchStatus === 'survived' ? 'cheer' : null);
      return;
    }

    this.updateSurvivors(delta, time, true);

    // Advance night clock toward Dawn (00:00 -> 06:00)
    this.timeRemaining -= delta;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.matchStatus = 'survived';
      this.rewardCoins = 50;
      soundEngine.playDawnChime();
      this.zombies.forEach((z) => {
        z.group.visible = false;
      });
      this.onChatMessage?.('ZOMBIE ZONE', '☀️ AMANHECEU! Você sobreviveu à noite na floresta! (+50 BloxCoins)', 'vip');
      this.broadcastState();
      return;
    }

    const playerCabin = this.getPlayerCabin(playerPos);
    const playerProtectedByClosedDoor = Boolean(playerCabin && !playerCabin.isOpen);

    // Update Zombie Horde AI
    for (const z of this.zombies) {
      const distToPlayer = z.position.distanceTo(playerPos);
      const canHunt = !playerProtectedByClosedDoor && distToPlayer < 32;
      z.isChasing = canHunt;

      let moveGoal = z.wanderTarget;
      let moveSpeed = z.speed * 0.52;

      if (canHunt) {
        moveGoal = playerPos;
        moveSpeed = z.speed;
      } else {
        // If player is inside a closed cabin nearby, some zombies linger menacingly outside without entering
        if (playerProtectedByClosedDoor && playerCabin && distToPlayer < 22) {
          const outsideVec = z.position.clone().sub(playerCabin.center);
          outsideVec.y = 0;
          if (outsideVec.lengthSq() < 0.1) outsideVec.set(1, 0, 1);
          outsideVec.normalize().multiplyScalar(5.8);
          moveGoal = playerCabin.center.clone().add(outsideVec);
          moveSpeed = z.speed * 0.72;
        } else if (z.position.distanceTo(z.wanderTarget) < 2.2 || Math.random() < 0.015) {
          const a = Math.random() * Math.PI * 2;
          const r = 10 + Math.random() * (this.forestRadius - 14);
          z.wanderTarget.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        }
      }

      const dir = new THREE.Vector3().subVectors(moveGoal, z.position);
      dir.y = 0;
      const dist = dir.length();

      if (dist > 0.35) {
        dir.normalize();
        const nextX = z.position.x + dir.x * moveSpeed * delta;
        const nextZ = z.position.z + dir.z * moveSpeed * delta;

        // Keep zombies out of closed cabins
        const insideAnyCabin = this.cabins.some(
          (c) => !c.isOpen && Math.abs(nextX - c.center.x) < 4.3 && Math.abs(nextZ - c.center.z) < 4.1
        );

        if (!insideAnyCabin) {
          z.position.x = THREE.MathUtils.clamp(nextX, -this.forestRadius + 2, this.forestRadius - 2);
          z.position.z = THREE.MathUtils.clamp(nextZ, -this.forestRadius + 2, this.forestRadius - 2);
        }

        z.group.rotation.y = Math.atan2(dir.x, dir.z);
      }

      z.group.position.copy(z.position);

      // Shambling animation
      const animSpeed = z.isChasing ? 8.5 : 4.2;
      const sway = Math.sin(time * animSpeed + z.phase);
      z.leftLeg.rotation.x = sway * 0.48;
      z.rightLeg.rotation.x = -sway * 0.48;
      z.leftArm.rotation.x = -0.15 + sway * 0.12;
      z.rightArm.rotation.x = -0.15 - sway * 0.12;

      // Occasional zombie groan when nearby
      z.groanTimer -= delta;
      if (z.groanTimer <= 0) {
        z.groanTimer = 4 + Math.random() * 8;
        if (distToPlayer < 22) {
          soundEngine.playZombieGroan();
        }
      }

      // Zombie melee bite check (only if not sealed inside closed cabin)
      if (!playerProtectedByClosedDoor && distToPlayer < 1.65 && Math.abs(playerPos.y - z.position.y) < 2.2) {
        if (this.damageCooldown <= 0) {
          this.damageCooldown = 0.9;
          this.playerHealth = Math.max(0, this.playerHealth - 20);
          onDamagePlayer?.(20);
          soundEngine.playZombieGroan();
          if (this.playerHealth <= 0) {
            this.markDefeated();
            return;
          }
        }
      }
    }

    this.broadcastState(playerPos);
  }

  public getMatchState(playerPos?: THREE.Vector3): ZombieMatchState {
    const progressToDawn = THREE.MathUtils.clamp(1 - this.timeRemaining / this.matchDuration, 0, 1);
    const totalMinutes = Math.floor(progressToDawn * 360); // 00:00 -> 06:00 (360 mins)
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const clockLabel = `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;

    const pos = playerPos || new THREE.Vector3();
    const currentCabin = playerPos ? this.getPlayerCabin(pos) : null;
    const closestDoor = playerPos ? this.getClosestDoorInfo(pos) : null;

    return {
      status: this.matchStatus,
      countdown: Math.max(0, Math.ceil(this.countdown)),
      timeRemaining: Math.max(0, this.timeRemaining),
      matchDuration: this.matchDuration,
      progressToDawn,
      clockLabel,
      activeZombiesCount: this.zombies.length,
      zombiesChasingCount: this.zombies.filter((z) => z.isChasing).length,
      isInsideCabin: Boolean(currentCabin),
      isDoorClosed: Boolean(currentCabin && !currentCabin.isOpen),
      nearbyDoorName: closestDoor ? closestDoor.cabin.name : null,
      nearbyDoorIsOpen: closestDoor ? closestDoor.cabin.isOpen : false,
      cabinsCount: this.cabins.length,
      playerHealth: this.playerHealth,
      maxHealth: this.maxHealth,
      rewardCoins: this.rewardCoins,
    };
  }

  public restartMatch() {
    this.matchStatus = 'countdown';
    this.countdown = 3.0;
    this.timeRemaining = this.matchDuration;
    this.playerHealth = 100;
    this.rewardCoins = 0;
    this.damageCooldown = 0;

    // Close all doors initially
    this.cabins.forEach((c) => {
      c.isOpen = false;
      c.targetAngle = 0;
      c.currentAngle = 0;
      c.doorPivot.rotation.y = 0;
      c.doorPivot.updateMatrixWorld(true);
      c.doorCollider.active = true;
      c.doorCollider.box.setFromObject(c.doorMesh);
    });

    // Respawn zombies back at perimeter
    const count = this.zombies.length;
    this.zombies.forEach((z, i) => {
      const angle = (i / count) * Math.PI * 2;
      const radius = 22 + (i % 4) * 7;
      z.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      z.wanderTarget.copy(z.position);
      z.group.position.copy(z.position);
      z.group.visible = true;
      z.isChasing = false;
    });

    // Reset survivor companions around the campfire clearing
    this.survivorNpcs.forEach((s) => {
      s.position.copy(s.homePos);
      s.targetPos.copy(s.homePos);
      s.rig.root.position.copy(s.homePos);
      s.rig.root.rotation.y = Math.atan2(-s.homePos.x, -2.5 - s.homePos.z);
    });

    this.broadcastState();
  }

  private spawnSurvivorNpcs() {
    const specs: { id: OfficialCharacterId; name: string; accent: string; pos: [number, number, number] }[] = [
      { id: 'char1', name: 'Zoe', accent: '#2563eb', pos: [-3.2, 0, -1.6] },
      { id: 'char2', name: 'Beto', accent: '#f97316', pos: [3.2, 0, -1.6] },
      { id: 'char3', name: 'Lara', accent: '#ec4899', pos: [-2.4, 0, -5.0] },
      { id: 'char4', name: 'Mia', accent: '#4ca626', pos: [2.4, 0, -5.0] },
      { id: 'char5', name: 'Theo', accent: '#22c55e', pos: [-4.6, 0, -3.5] },
      { id: 'char6', name: 'Lucas', accent: '#ea580c', pos: [4.6, 0, -3.5] },
      { id: 'char7', name: 'Kael', accent: '#9333ea', pos: [0.0, 0, -6.2] },
    ];

    specs.forEach((s, idx) => {
      const cfg: AvatarConfig = {
        name: s.name,
        officialCharacterId: s.id,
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
      rig.setFlashlight(true);

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.roundRect(14, 10, 228, 44, 14);
      ctx.fill();
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.name, 128, 32);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
      tag.scale.set(2.4, 0.6, 1);
      tag.position.set(0, 4.7, 0);
      rig.root.add(tag);

      const homePos = new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]);
      rig.root.position.copy(homePos);
      rig.root.rotation.y = Math.atan2(-homePos.x, -2.5 - homePos.z);
      this.group.add(rig.root);

      this.survivorNpcs.push({
        id: `survivor_${s.id}`,
        name: s.name,
        rig,
        homePos,
        position: homePos.clone(),
        targetPos: homePos.clone(),
        phase: idx * 1.4,
      });
    });
  }

  private updateSurvivors(delta: number, time: number, activePatrol: boolean, forceEmote: string | null = null) {
    for (const s of this.survivorNpcs) {
      if (!activePatrol) {
        s.rig.updateAnimation(time + s.phase * 0.2, false, false, forceEmote, false);
        continue;
      }

      // Check closest zombie to decide whether to evade or patrol clearing
      let nearestZombie: ZombieEntity | null = null;
      let nearestDist = 9.0;
      for (const z of this.zombies) {
        const d = s.position.distanceTo(z.position);
        if (d < nearestDist) {
          nearestDist = d;
          nearestZombie = z;
        }
      }

      if (nearestZombie) {
        const away = new THREE.Vector3().subVectors(s.position, nearestZombie.position);
        away.y = 0;
        if (away.lengthSq() < 0.01) away.set(1, 0, 1);
        away.normalize().multiplyScalar(8);
        s.targetPos.copy(s.position).add(away);
        s.targetPos.x = THREE.MathUtils.clamp(s.targetPos.x, -16, 16);
        s.targetPos.z = THREE.MathUtils.clamp(s.targetPos.z, -16, 16);
      } else if (s.position.distanceTo(s.targetPos) < 1.0 || Math.random() < 0.012) {
        const a = time * 0.35 + s.phase;
        s.targetPos.set(
          s.homePos.x + Math.cos(a) * 3.2,
          0,
          s.homePos.z + Math.sin(a) * 3.2
        );
      }

      const moveDir = new THREE.Vector3().subVectors(s.targetPos, s.position);
      moveDir.y = 0;
      const dist = moveDir.length();
      const isMoving = dist > 0.35;

      if (isMoving) {
        moveDir.normalize();
        const speed = nearestZombie ? 7.8 : 3.2;
        s.position.x = THREE.MathUtils.clamp(s.position.x + moveDir.x * speed * delta, -this.forestRadius + 6, this.forestRadius - 6);
        s.position.z = THREE.MathUtils.clamp(s.position.z + moveDir.z * speed * delta, -this.forestRadius + 6, this.forestRadius - 6);
        s.rig.root.rotation.y = Math.atan2(moveDir.x, moveDir.z);
      }

      s.rig.root.position.copy(s.position);
      s.rig.updateAnimation(time + s.phase * 0.15, isMoving, false, null, false);
    }
  }

  private broadcastState(playerPos?: THREE.Vector3) {
    this.onMatchStateChange?.(this.getMatchState(playerPos));
  }
}
