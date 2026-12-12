import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import {
  DriveableVehicle,
  HingeConstraint,
  SpringCatapultMachine,
  SpringConstraint,
} from '../physics/ConstraintPhysics';
import { AvatarConfig, OfficialCharacterId, SandboxBlock } from '../types/game';
import { CarVariant, StudioObject, StudioProject, StudioTerrainData } from '../types/studio';
import { ParametricGeometryBuilder } from '../engine/studio/ParametricGeometryBuilder';
import { buildTerrainGroup, getTerrainHeightAt } from '../engine/studio/StudioTerrainBuilder';
import { createRobloxStudTexture } from '../textures/proceduralTextures';

interface SandboxExplorerNpc {
  id: string;
  name: string;
  rig: CharacterRig;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
}

export interface OperableStudioDoor {
  id: string;
  name: string;
  group: THREE.Group;
  pivot: THREE.Group;
  isGarage: boolean;
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
  leafMeshes: THREE.Mesh[];
  leafColliders: { box: THREE.Box3; type: 'solid' | 'bounce' | 'lava'; mesh: THREE.Mesh; disabled?: boolean }[];
  promptSprite: THREE.Sprite;
  worldCenter: THREE.Vector3;
}

export interface StudioScriptedEntry {
  obj: StudioObject;
  group: THREE.Group;
  baseY: number;
  lastTouchTime: number;
}

export interface SandboxScriptEvents {
  onDamagePlayer?: (amount: number) => void;
  onHealPlayer?: (amount: number) => void;
  onBouncePlayer?: (power: number) => void;
  onTeleportPlayer?: (pos: THREE.Vector3) => void;
  onScriptMessage?: (msg: string) => void;
}

export class SandboxWorld {
  public group: THREE.Group;
  public blocks: SandboxBlock[] = [];
  public blockMeshes: Map<string, THREE.Mesh> = new Map();
  public colliders: { box: THREE.Box3; type: 'solid' | 'bounce' | 'lava'; mesh: THREE.Mesh; disabled?: boolean }[] = [];
  public baseplate: THREE.Mesh;
  private previewMesh: THREE.Mesh;

  // Studio Project Runtime State
  public studioRoot: THREE.Group;
  public studioTerrainData?: StudioTerrainData;
  public studioTerrainGroup?: THREE.Group;
  public studioLights: THREE.PointLight[] = [];
  public operableDoors: OperableStudioDoor[] = [];
  public scriptedObjects: StudioScriptedEntry[] = [];
  public recommendedSpawn: THREE.Vector3 | null = null;
  public scriptEvents?: SandboxScriptEvents;

  // Physics Constraints & Interactive Machines
  public springs: SpringConstraint[] = [];
  public hinges: HingeConstraint[] = [];
  public vehicles: DriveableVehicle[] = [];
  public catapults: SpringCatapultMachine[] = [];
  public swingingDoors: { frame: THREE.Mesh; door: THREE.Mesh; hinge: HingeConstraint }[] = [];
  public activeDrivenVehicle: DriveableVehicle | null = null;

  // Multi-step constraint placement state
  public constraintFirstBlockId: string | null = null;

  // Official Dreamtopia companion explorers
  private npcGroup: THREE.Group;
  public npcExplorers: SandboxExplorerNpc[] = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'SandboxWorld';
    this.npcGroup = new THREE.Group();
    this.npcGroup.name = 'SandboxOfficialNpcs';
    this.group.add(this.npcGroup);

    const studTex = createRobloxStudTexture();

    const baseGeom = new THREE.BoxGeometry(160, 2, 160);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      map: studTex,
      roughness: 0.6,
    });
    this.baseplate = new THREE.Mesh(baseGeom, baseMat);
    this.baseplate.position.y = -1;
    this.baseplate.receiveShadow = true;
    this.group.add(this.baseplate);

    this.studioRoot = new THREE.Group();
    this.studioRoot.name = 'SandboxStudioObjects';
    this.group.add(this.studioRoot);

    this.colliders.push({
      box: new THREE.Box3().setFromObject(this.baseplate),
      type: 'solid',
      mesh: this.baseplate,
    });

    const prevGeom = new THREE.BoxGeometry(2, 2, 2);
    const prevMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.8,
    });
    this.previewMesh = new THREE.Mesh(prevGeom, prevMat);
    this.previewMesh.visible = false;
    this.group.add(this.previewMesh);

    this.loadPreset('machines');
  }

  public getGroundHeightAt(x: number, z: number): number {
    if (this.studioTerrainData && this.studioTerrainData.enabled) {
      return getTerrainHeightAt(this.studioTerrainData, x, z);
    }
    return 0;
  }

  public setPreview(pos: THREE.Vector3 | null, valid = true) {
    if (!pos) {
      this.previewMesh.visible = false;
      return;
    }
    this.previewMesh.visible = true;
    this.previewMesh.position.copy(pos);
    (this.previewMesh.material as THREE.MeshBasicMaterial).color.set(valid ? 0x38bdf8 : 0xef4444);
  }

  public placeBlock(
    gridX: number,
    gridY: number,
    gridZ: number,
    color: string,
    matType: SandboxBlock['materialType']
  ): boolean {
    const id = `${gridX}_${gridY}_${gridZ}`;
    if (this.blockMeshes.has(id)) return false;

    const block: SandboxBlock = {
      id,
      x: gridX,
      y: gridY,
      z: gridZ,
      color,
      materialType: matType,
    };
    this.blocks.push(block);

    const geom = new THREE.BoxGeometry(2, 2, 2);
    let mat: THREE.Material;

    if (matType === 'neon') {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.8,
        roughness: 0.1,
      });
    } else if (matType === 'glass') {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.48,
        roughness: 0.1,
      });
    } else if (matType === 'lava') {
      mat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xff3b30,
        emissiveIntensity: 0.9,
      });
    } else if (matType === 'bouncy') {
      mat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.5,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness: 0.4,
        map: createRobloxStudTexture(),
      });
    }

    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(gridX, gridY, gridZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.blockMeshes.set(id, mesh);

    this.colliders.push({
      box: new THREE.Box3().setFromObject(mesh),
      type: matType === 'lava' ? 'lava' : matType === 'bouncy' ? 'bounce' : 'solid',
      mesh,
    });

    soundEngine.playPlaceBlock();
    return true;
  }

  public removeBlock(mesh: THREE.Mesh): boolean {
    let foundId: string | null = null;
    for (const [id, m] of this.blockMeshes.entries()) {
      if (m === mesh) {
        foundId = id;
        break;
      }
    }
    if (!foundId) return false;

    this.group.remove(mesh);
    mesh.geometry.dispose();
    this.blockMeshes.delete(foundId);
    this.blocks = this.blocks.filter((b) => b.id !== foundId);
    this.colliders = this.colliders.filter((c) => c.mesh !== mesh);

    this.springs = this.springs.filter((s) => {
      if (s.meshA === mesh || s.meshB === mesh) {
        s.dispose();
        return false;
      }
      return true;
    });
    this.hinges = this.hinges.filter((h) => {
      if (h.meshA === mesh || h.meshB === mesh) {
        h.dispose();
        return false;
      }
      return true;
    });

    soundEngine.playPlaceBlock();
    return true;
  }

  // -------------------------------------------------------------------------
  // CONSTRAINT MANAGEMENT
  // -------------------------------------------------------------------------
  public addSpringBetweenBlocks(blockAId: string, blockBId: string): boolean {
    const meshA = this.blockMeshes.get(blockAId);
    const meshB = this.blockMeshes.get(blockBId);
    if (!meshA || !meshB || meshA === meshB) return false;

    const dist = meshA.position.distanceTo(meshB.position);
    const spring = new SpringConstraint(`spring_${Date.now()}`, this.group, meshA, meshB, {
      restLength: dist,
      stiffness: 140.0,
      damping: 9.0,
      color: 0x38bdf8,
    });
    this.springs.push(spring);
    soundEngine.playSpeedCoil();
    return true;
  }

  public addHingeBetweenBlocks(
    blockAId: string,
    blockBId: string,
    axis: 'x' | 'y' | 'z' = 'y',
    mode: 'free' | 'motor' = 'free'
  ): boolean {
    const meshA = this.blockMeshes.get(blockAId);
    const meshB = this.blockMeshes.get(blockBId);
    if (!meshA || !meshB || meshA === meshB) return false;

    const midPivot = new THREE.Vector3().lerpVectors(meshA.position, meshB.position, 0.5);
    const hinge = new HingeConstraint(`hinge_${Date.now()}`, this.group, meshA, meshB, {
      pivot: midPivot,
      axis,
      mode,
      motorSpeed: mode === 'motor' ? 6.0 : 0,
      minAngle: -Math.PI * 0.75,
      maxAngle: Math.PI * 0.75,
      color: 0xf59e0b,
    });
    this.hinges.push(hinge);
    soundEngine.playPlaceBlock();
    return true;
  }

  // -------------------------------------------------------------------------
  // WORKING MACHINES & VEHICLES SPAWNING
  // -------------------------------------------------------------------------
  public spawnWorkingVehicle(
    pos: THREE.Vector3,
    variant: CarVariant = 'buggy',
    colorHex?: string,
    rotationY: number = 0
  ): DriveableVehicle {
    const veh = new DriveableVehicle(`veh_${Date.now()}_${Math.floor(Math.random() * 1000)}`, pos, variant, colorHex, rotationY);
    this.group.add(veh.group);
    this.vehicles.push(veh);
    soundEngine.playCoin();
    return veh;
  }

  public spawnCatapult(pos: THREE.Vector3): SpringCatapultMachine {
    const cat = new SpringCatapultMachine(`cat_${Date.now()}`, pos);
    this.group.add(cat.group);
    this.catapults.push(cat);
    this.colliders.push({
      box: new THREE.Box3().setFromObject(cat.baseFrame),
      type: 'solid',
      mesh: cat.baseFrame,
    });
    soundEngine.playPlaceBlock();
    return cat;
  }

  public spawnSwingingDoor(pos: THREE.Vector3) {
    const doorGroup = new THREE.Group();
    doorGroup.position.copy(pos);

    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), postMat);
    postL.position.set(-2.2, 3, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), postMat);
    postR.position.set(2.2, 3, 0);
    const postTop = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.6, 0.6), postMat);
    postTop.position.set(0, 6, 0);
    doorGroup.add(postL, postR, postTop);

    const doorGeom = new THREE.BoxGeometry(1.9, 4.0, 0.2);
    doorGeom.translate(0.95, 0, 0);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    const door = new THREE.Mesh(doorGeom, doorMat);
    door.position.set(-2.0, 3, 0);
    doorGroup.add(door);

    this.group.add(doorGroup);

    const hinge = new HingeConstraint(`door_hinge_${Date.now()}`, doorGroup, postL, door, {
      pivot: new THREE.Vector3(-2.0, 3, 0),
      axis: 'y',
      mode: 'free',
      minAngle: -Math.PI * 0.45,
      maxAngle: Math.PI * 0.45,
      color: 0xfacc15,
    });
    this.hinges.push(hinge);
    this.swingingDoors.push({ frame: postL, door, hinge });
    soundEngine.playPlaceBlock();
  }

  public spawnRotorSpinner(pos: THREE.Vector3) {
    const rotorBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1.2, 4.0, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 })
    );
    rotorBase.position.copy(pos);
    rotorBase.position.y += 2.0;
    this.group.add(rotorBase);

    const rotorBlade = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 0.15, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.5 })
    );
    rotorBlade.position.copy(pos);
    rotorBlade.position.y += 4.2;
    this.group.add(rotorBlade);

    const motor = new HingeConstraint(`rotor_motor_${Date.now()}`, this.group, rotorBase, rotorBlade, {
      pivot: new THREE.Vector3(pos.x, pos.y + 4.2, pos.z),
      axis: 'y',
      mode: 'motor',
      motorSpeed: 8.0,
      color: 0x38bdf8,
    });
    this.hinges.push(motor);
    soundEngine.playSpeedCoil();
  }

  public getClosestVehicle(playerPos: THREE.Vector3, maxDist = 5.5): DriveableVehicle | null {
    let closest: DriveableVehicle | null = null;
    let minDist = maxDist;

    for (const v of this.vehicles) {
      const d = v.position.distanceTo(playerPos);
      if (d < minDist) {
        minDist = d;
        closest = v;
      }
    }
    return closest;
  }

  public getClosestDoor(playerPos: THREE.Vector3, maxDist = 5.0): OperableStudioDoor | null {
    let closest: OperableStudioDoor | null = null;
    let minDist = maxDist;

    for (const door of this.operableDoors) {
      const d = door.worldCenter.distanceTo(playerPos);
      if (d < minDist) {
        minDist = d;
        closest = door;
      }
    }
    return closest;
  }

  public toggleClosestDoor(playerPos: THREE.Vector3, maxDist = 5.0): OperableStudioDoor | null {
    const door = this.getClosestDoor(playerPos, maxDist);
    if (!door) return null;

    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? (door.isGarage ? -Math.PI * 0.48 : Math.PI * 0.48) : 0;

    // Update leaf colliders immediately so player can walk right through when opened
    for (const col of door.leafColliders) {
      col.disabled = door.isOpen;
      if (!door.isOpen) {
        door.group.updateMatrixWorld(true);
        col.box.setFromObject(col.mesh);
      }
    }

    soundEngine.playPlaceBlock();
    return door;
  }

  private createDoorPromptSprite(text: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 48, 12);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(2.8, 0.7, 1);
    return sprite;
  }

  public clearAll() {
    this.blockMeshes.forEach((mesh) => {
      this.group.remove(mesh);
      mesh.geometry.dispose();
    });
    this.blockMeshes.clear();
    this.blocks = [];

    this.studioRoot.traverse((c) => {
      if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
    });
    this.studioRoot.clear();

    if (this.studioTerrainGroup) {
      this.studioTerrainGroup.traverse((c) => {
        if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
      });
      this.group.remove(this.studioTerrainGroup);
      this.studioTerrainGroup = undefined;
    }
    this.studioTerrainData = undefined;
    this.baseplate.visible = true;

    this.studioLights.forEach((l) => this.group.remove(l));
    this.studioLights = [];
    this.operableDoors = [];
    this.scriptedObjects = [];
    this.recommendedSpawn = null;

    this.springs.forEach((s) => s.dispose());
    this.springs = [];
    this.hinges.forEach((h) => h.dispose());
    this.hinges = [];
    this.swingingDoors = [];
    this.vehicles.forEach((v) => {
      v.dispose();
      this.group.remove(v.group);
    });
    this.vehicles = [];
    this.catapults.forEach((c) => {
      c.dispose();
      this.group.remove(c.group);
    });
    this.catapults = [];
    this.activeDrivenVehicle = null;

    this.npcGroup.clear();
    this.npcExplorers = [];

    this.colliders = [
      {
        box: new THREE.Box3().setFromObject(this.baseplate),
        type: 'solid',
        mesh: this.baseplate,
      },
    ];
  }

  public loadPreset(preset: 'machines' | 'castle' | 'parkour') {
    this.clearAll();

    if (preset === 'machines') {
      this.spawnWorkingVehicle(new THREE.Vector3(0, 0, -8), 'buggy');
      this.spawnCatapult(new THREE.Vector3(-14, 0, 10));
      this.spawnSwingingDoor(new THREE.Vector3(12, 0, 8));
      this.spawnRotorSpinner(new THREE.Vector3(14, 0, -12));

      for (let i = 0; i < 5; i++) {
        this.placeBlock(0, 1 + i * 1.5, 12 + i * 3, '#0284c7', 'stud');
      }
      this.placeBlock(0, 8.5, 27, '#facc15', 'bouncy');
    } else if (preset === 'castle') {
      const towerCoords = [
        [-8, -8],
        [8, -8],
        [-8, 8],
        [8, 8],
      ];
      towerCoords.forEach(([tx, tz]) => {
        for (let y = 1; y <= 9; y += 2) {
          this.placeBlock(tx, y, tz, '#64748b', 'stud');
        }
        this.placeBlock(tx, 11, tz, '#94a3b8', 'neon');
      });

      for (let x = -6; x <= 6; x += 2) {
        this.placeBlock(x, 1, -8, '#475569', 'stud');
        this.placeBlock(x, 3, -8, '#475569', 'stud');
      }
      this.spawnWorkingVehicle(new THREE.Vector3(0, 0, 0), 'sedan');
    } else if (preset === 'parkour') {
      const rainbow = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6'];
      for (let i = 0; i < 12; i++) {
        const angle = i * 0.5;
        const x = Math.round((Math.cos(angle) * 10) / 2) * 2;
        const z = Math.round((Math.sin(angle) * 10) / 2) * 2;
        const y = 1 + i * 2;
        this.placeBlock(x, y, z, rainbow[i % rainbow.length], i % 3 === 0 ? 'bouncy' : 'neon');
      }
      this.spawnWorkingVehicle(new THREE.Vector3(0, 0, -12), 'sport');
    }

    this.spawnExplorerNpcs(new THREE.Vector3(0, 0, -4));
  }

  public update(
    delta: number,
    time: number,
    playerPos: THREE.Vector3,
    vehicleInputs?: { forward: number; steer: number; brake: boolean }
  ) {
    if (this.previewMesh.visible) {
      this.previewMesh.rotation.y = time * 0.5;
    }

    this.springs.forEach((s) => s.update(delta));
    this.hinges.forEach((h) => h.update(delta));

    // Animate operable Studio doors smoothly
    for (const door of this.operableDoors) {
      door.currentAngle = THREE.MathUtils.damp(door.currentAngle, door.targetAngle, 10, delta);
      if (door.isGarage) {
        door.pivot.rotation.x = door.currentAngle;
      } else {
        door.pivot.rotation.y = door.currentAngle;
      }

      const dist = door.worldCenter.distanceTo(playerPos);
      door.promptSprite.visible = dist < 5.5;
    }

    // Update Drivable Vehicles
    this.vehicles.forEach((v) => {
      if (v === this.activeDrivenVehicle && vehicleInputs) {
        v.update(delta, vehicleInputs);
      } else {
        v.update(delta, { forward: 0, steer: 0, brake: true });
      }

      const groundY = this.getGroundHeightAt(v.position.x, v.position.z);
      v.position.y = groundY;
      v.group.position.y = groundY;

      if (!v.isDriven) {
        const distToPlayer = v.position.distanceTo(playerPos);
        v.promptSprite.visible = distToPlayer < 6.5;
        v.promptSprite.material.opacity = distToPlayer < 6.5 ? 1.0 : 0.0;
      }
    });

    // Update Catapults
    this.catapults.forEach((cat) => {
      cat.update(delta);
      const dist = cat.group.position.clone().add(cat.triggerPad.position).distanceTo(playerPos);
      if (dist < 2.0 && cat.isPrimed) {
        cat.isPrimed = false;
        cat.launch();
        setTimeout(() => {
          cat.isPrimed = true;
        }, 3000);
      }
    });

    // Swinging saloon doors
    this.swingingDoors.forEach((sd) => {
      const doorWorldPos = new THREE.Vector3();
      sd.door.getWorldPosition(doorWorldPos);
      if (doorWorldPos.distanceTo(playerPos) < 2.2) {
        sd.hinge.applyImpulse(4.5 * delta * 60);
      }
    });

    // Execute Studio Behavior Scripts safely
    this.executeBehaviorScripts(delta, time, playerPos);

    // Animate official explorer NPCs
    this.updateExplorerNpcs(time, playerPos);
  }

  private executeBehaviorScripts(delta: number, time: number, playerPos: THREE.Vector3) {
    if (this.scriptedObjects.length === 0) return;

    const now = performance.now();

    for (const entry of this.scriptedObjects) {
      const script = entry.obj.script;
      if (!script || entry.obj.scriptEnabled === false) continue;

      const lines = script.split(/\r?\n/);
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('//')) continue;

        if (line.startsWith('onTick:')) {
          const action = line.slice('onTick:'.length).trim();
          const rotMatch = action.match(/rotateY\(\s*([+-]?\d*\.?\d+)\s*\)/i);
          if (rotMatch) {
            entry.group.rotation.y += parseFloat(rotMatch[1]) * delta;
          }
          const floatMatch = action.match(/floatY\(\s*([+-]?\d*\.?\d+)\s*(?:,\s*([+-]?\d*\.?\d+))?\s*\)/i);
          if (floatMatch) {
            const amp = parseFloat(floatMatch[1]) || 1.0;
            const speed = parseFloat(floatMatch[2] || '1.5') || 1.5;
            entry.group.position.y = entry.baseY + Math.sin(time * speed) * amp;
          }
          if (/pulseGlow/i.test(action)) {
            const intensity = 0.55 + Math.sin(time * 4) * 0.4;
            entry.group.traverse((c) => {
              const m = (c as THREE.Mesh).material;
              if (m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity > 0) {
                m.emissiveIntensity = intensity;
              }
            });
          }
        } else if (line.startsWith('onTouch:')) {
          const box = new THREE.Box3().setFromObject(entry.group);
          box.expandByScalar(0.8);
          if (box.containsPoint(playerPos) && now - entry.lastTouchTime > 700) {
            entry.lastTouchTime = now;
            const action = line.slice('onTouch:'.length).trim();

            const bounceMatch = action.match(/bounce\(\s*([+-]?\d*\.?\d+)\s*\)/i);
            if (bounceMatch) {
              this.scriptEvents?.onBouncePlayer?.(parseFloat(bounceMatch[1]) || 26);
            }
            const dmgMatch = action.match(/damage\(\s*([+-]?\d*\.?\d+)\s*\)/i);
            if (dmgMatch) {
              this.scriptEvents?.onDamagePlayer?.(parseFloat(dmgMatch[1]) || 20);
            }
            const healMatch = action.match(/heal\(\s*([+-]?\d*\.?\d+)\s*\)/i);
            if (healMatch) {
              this.scriptEvents?.onHealPlayer?.(parseFloat(healMatch[1]) || 25);
            }
            const tpMatch = action.match(/teleport\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*\)/i);
            if (tpMatch) {
              this.scriptEvents?.onTeleportPlayer?.(
                new THREE.Vector3(parseFloat(tpMatch[1]), parseFloat(tpMatch[2]), parseFloat(tpMatch[3]))
              );
            }
            const msgMatch = action.match(/message\(\s*["'](.+?)["']\s*\)/i);
            if (msgMatch) {
              this.scriptEvents?.onScriptMessage?.(msgMatch[1]);
            }
          }
        }
      }
    }
  }

  // Load and instantiate full Studio Project (Terrain + Navigable Buildings + Operable Doors + Vehicles + Scripts)
  public loadStudioProject(project: StudioProject): THREE.Vector3 {
    this.clearAll();

    // 1. Sculpted Terrain if enabled
    if (project.terrainData && project.terrainData.enabled) {
      const parsedTerrain = JSON.parse(JSON.stringify(project.terrainData)) as StudioTerrainData;
      this.studioTerrainData = parsedTerrain;
      this.studioTerrainGroup = buildTerrainGroup(parsedTerrain);
      this.group.add(this.studioTerrainGroup);
      this.baseplate.visible = false;
      this.colliders = []; // Terrain uses smooth getGroundHeightAt height sampling
    }

    // 2. Build all Studio Objects
    for (const obj of project.objects) {
      if (obj.visible === false) continue;

      const pos = Array.isArray(obj.position) && obj.position.length === 3 ? obj.position : [0, 0, 0];
      const rot = Array.isArray(obj.rotation) && obj.rotation.length === 3 ? obj.rotation : [0, 0, 0];
      const scl = Array.isArray(obj.scale) && obj.scale.length === 3 ? obj.scale : [1, 1, 1];

      // Functional Drivable Vehicle
      if (obj.type === 'vehicle') {
        const variant = ((obj.params as any)?.variant as CarVariant) || 'sedan';
        const groundY = this.getGroundHeightAt(pos[0], pos[2]);
        this.spawnWorkingVehicle(
          new THREE.Vector3(pos[0], Math.max(pos[1], groundY), pos[2]),
          variant,
          obj.color,
          rot[1] || 0
        );
        continue;
      }

      // Spawn Point marker
      if (obj.type === 'spawn') {
        this.recommendedSpawn = new THREE.Vector3(pos[0], pos[1] + 0.5, pos[2]);
        continue;
      }

      const group = ParametricGeometryBuilder.buildObjectGroup(
        obj.type,
        obj.params || {},
        obj.material || 'stone',
        obj.color || '#94a3b8'
      );
      group.position.set(pos[0], pos[1], pos[2]);
      group.rotation.set(rot[0], rot[1], rot[2]);
      group.scale.set(scl[0], scl[1], scl[2]);
      this.studioRoot.add(group);
      group.updateMatrixWorld(true);

      // PointLight for Studio 'light' objects
      if (obj.type === 'light') {
        const pLight = new THREE.PointLight(
          new THREE.Color(obj.color || '#fef08a'),
          2.2,
          Number((obj.params as any)?.range) || 22
        );
        pLight.position.set(pos[0], pos[1] + 0.6, pos[2]);
        this.group.add(pLight);
        this.studioLights.push(pLight);
      }

      // Operable Doors: register frame posts as solid & leaf meshes as toggleable colliders
      if (obj.type === 'door' && group.userData.isOperableDoor && group.userData.doorPivot) {
        const pivot = group.userData.doorPivot as THREE.Group;
        const isGarage = Boolean(group.userData.isGarageDoor);
        const isOpen = Boolean(group.userData.isOpen);
        const leafMeshes: THREE.Mesh[] = [];
        const leafColliders: OperableStudioDoor['leafColliders'] = [];

        group.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.userData.isDoorLeaf) {
            leafMeshes.push(mesh);
            const col = {
              box: new THREE.Box3().setFromObject(mesh),
              type: 'solid' as const,
              mesh,
              disabled: isOpen,
            };
            this.colliders.push(col);
            leafColliders.push(col);
          } else if (mesh.userData.isCollider !== false) {
            this.colliders.push({
              box: new THREE.Box3().setFromObject(mesh),
              type: 'solid',
              mesh,
            });
          }
        });

        const promptSprite = this.createDoorPromptSprite('[E] ABRIR / FECHAR');
        const center = new THREE.Vector3(pos[0], pos[1] + 2.5, pos[2]);
        promptSprite.position.set(center.x, center.y + 1.4, center.z);
        this.studioRoot.add(promptSprite);

        this.operableDoors.push({
          id: obj.id,
          name: obj.name,
          group,
          pivot,
          isGarage,
          isOpen,
          currentAngle: isOpen ? (isGarage ? -Math.PI * 0.48 : Math.PI * 0.48) : 0,
          targetAngle: isOpen ? (isGarage ? -Math.PI * 0.48 : Math.PI * 0.48) : 0,
          leafMeshes,
          leafColliders,
          promptSprite,
          worldCenter: center,
        });
      } else {
        // Per-mesh world collider registration (preserves walkable doorways & multi-room interiors!)
        const colType =
          obj.material === 'lava' ? 'lava' : obj.material === 'neon' && obj.script?.includes('bounce') ? 'bounce' : 'solid';

        group.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.userData.isCollider === false) return;
          const meshBox = new THREE.Box3().setFromObject(mesh);
          if (!meshBox.isEmpty()) {
            this.colliders.push({
              box: meshBox,
              type: colType,
              mesh,
            });
          }
        });
      }

      if (obj.script && obj.scriptEnabled !== false) {
        this.scriptedObjects.push({
          obj,
          group,
          baseY: pos[1],
          lastTouchTime: 0,
        });
      }
    }

    // 3. Determine clean starting spawn point outside walls
    if (!this.recommendedSpawn) {
      if (project.spawnPoint && Array.isArray(project.spawnPoint)) {
        this.recommendedSpawn = new THREE.Vector3(...project.spawnPoint);
      } else {
        const y0 = this.getGroundHeightAt(0, 18);
        this.recommendedSpawn = new THREE.Vector3(0, y0 + 0.6, 18);
      }
    }

    // Spawn friendly official Dreamtopia companions slightly forward of Studio playtest spawn
    this.spawnExplorerNpcs(
      new THREE.Vector3(this.recommendedSpawn.x, 0, this.recommendedSpawn.z - 6)
    );

    return this.recommendedSpawn;
  }

  private spawnExplorerNpcs(anchor: THREE.Vector3) {
    this.npcGroup.clear();
    this.npcExplorers = [];

    const specs: { id: OfficialCharacterId; name: string; accent: string; ox: number; oz: number; r: number; spd: number }[] = [
      { id: 'char1', name: 'Zoe', accent: '#2563eb', ox: -5.5, oz: -2, r: 2.2, spd: 0.85 },
      { id: 'char2', name: 'Beto', accent: '#f97316', ox: 5.5, oz: -2, r: 2.0, spd: 0.78 },
      { id: 'char3', name: 'Lara', accent: '#ec4899', ox: -4.5, oz: 4.5, r: 1.8, spd: 0.72 },
      { id: 'char4', name: 'Mia', accent: '#4ca626', ox: 4.5, oz: 4.5, r: 1.6, spd: 0.68 },
      { id: 'char5', name: 'Theo', accent: '#22c55e', ox: -8.0, oz: 1.2, r: 2.1, spd: 0.76 },
      { id: 'char6', name: 'Lucas', accent: '#ea580c', ox: 8.0, oz: 1.2, r: 2.1, spd: 0.82 },
      { id: 'char7', name: 'Kael', accent: '#9333ea', ox: 0.0, oz: -6.0, r: 0, spd: 0 },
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

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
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

      const cx = anchor.x + s.ox;
      const cz = anchor.z + s.oz;
      const cy = this.getGroundHeightAt(cx, cz);
      rig.root.position.set(cx, cy, cz);
      this.npcGroup.add(rig.root);

      this.npcExplorers.push({
        id: `sandbox_${s.id}`,
        name: s.name,
        rig,
        center: new THREE.Vector3(cx, cy, cz),
        radius: s.r,
        speed: s.spd,
        phase: idx * 1.5,
      });
    });
  }

  private updateExplorerNpcs(time: number, playerPos: THREE.Vector3) {
    for (const npc of this.npcExplorers) {
      if (npc.radius > 0 && npc.speed > 0) {
        const ang = time * npc.speed + npc.phase;
        const x = npc.center.x + Math.cos(ang) * npc.radius;
        const z = npc.center.z + Math.sin(ang) * npc.radius;
        const y = this.getGroundHeightAt(x, z);
        npc.rig.root.position.set(x, y, z);

        const vx = -Math.sin(ang);
        const vz = Math.cos(ang);
        npc.rig.root.rotation.y = Math.atan2(vx, vz);

        const nearPlayer = npc.rig.root.position.distanceTo(playerPos) < 5.5;
        npc.rig.updateAnimation(time, true, false, nearPlayer ? 'wave' : null, false);
      } else {
        const y = this.getGroundHeightAt(npc.center.x, npc.center.z);
        npc.rig.root.position.set(npc.center.x, y, npc.center.z);
        const dx = playerPos.x - npc.center.x;
        const dz = playerPos.z - npc.center.z;
        npc.rig.root.rotation.y = Math.atan2(dx, dz);
        const nearPlayer = npc.rig.root.position.distanceTo(playerPos) < 6.0;
        npc.rig.updateAnimation(time, false, false, nearPlayer ? 'wave' : 'cheer', false);
      }
    }
  }
}
