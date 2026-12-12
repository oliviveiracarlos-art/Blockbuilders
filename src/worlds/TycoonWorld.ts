import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import { AvatarConfig, OfficialCharacterId, TycoonButton } from '../types/game';
import { createRobloxStudTexture } from '../textures/proceduralTextures';

export interface TycoonMineral {
  mesh: THREE.Mesh;
  val: number;
  upgraded: boolean;
}

interface TycoonNpcWorker {
  id: string;
  name: string;
  rig: CharacterRig;
  homePos: THREE.Vector3;
  patrolAxis: 'z' | 'none';
  patrolRange: number;
  phase: number;
  speed: number;
  fixedYaw: number;
  baseEmote: string | null;
}

export class TycoonWorld {
  public group: THREE.Group;
  public buttons: TycoonButton[] = [];
  public buttonMeshes: { id: string; baseMesh: THREE.Mesh; padMesh: THREE.Mesh; labelSprite: THREE.Sprite }[] = [];
  public accumulatedCash: number = 0;
  public minerals: TycoonMineral[] = [];
  private dropperTimers: { [id: string]: number } = {};
  public unlockedObjects: { [id: string]: THREE.Object3D } = {};
  public colliders: { box: THREE.Box3; type: 'solid' | 'collector' | 'button'; buttonId?: string }[] = [];
  private conveyorMesh?: THREE.Mesh;
  private upgraderArch?: THREE.Group;
  public npcWorkers: TycoonNpcWorker[] = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'TycoonWorld';
    this.initTycoon();
    this.spawnOfficialWorkers();
  }

  private initTycoon() {
    const studTex = createRobloxStudTexture();

    // 1. Base Plot Foundation
    const plotGeom = new THREE.BoxGeometry(40, 0.6, 40);
    const plotMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: studTex,
      roughness: 0.5,
    });
    const plot = new THREE.Mesh(plotGeom, plotMat);
    plot.position.set(0, 0, 0);
    plot.receiveShadow = true;
    this.group.add(plot);
    this.colliders.push({ box: new THREE.Box3().setFromObject(plot), type: 'solid' });

    // Decorative grass around plot
    const grassGeom = new THREE.PlaneGeometry(160, 160);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    const grass = new THREE.Mesh(grassGeom, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.32;
    grass.receiveShadow = true;
    this.group.add(grass);

    // 2. Conveyor Belt Line in Center
    const convGeom = new THREE.BoxGeometry(3.6, 0.4, 24);
    const convMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.3,
      metalness: 0.4,
    });
    this.conveyorMesh = new THREE.Mesh(convGeom, convMat);
    this.conveyorMesh.position.set(0, 0.5, 0);
    this.group.add(this.conveyorMesh);
    this.colliders.push({ box: new THREE.Box3().setFromObject(this.conveyorMesh), type: 'solid' });

    // Conveyor Rollers (visual detail)
    for (let z = -11; z <= 11; z += 2) {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 3.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x71717a, metalness: 0.8 })
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(0, 0.72, z);
      this.group.add(roller);
    }

    // 3. Furnace / Cash Collector at the end of conveyor (z = 12)
    const furnaceGroup = new THREE.Group();
    furnaceGroup.position.set(0, 1.2, 12);
    const furnaceBody = new THREE.Mesh(
      new THREE.BoxGeometry(5, 2.5, 3),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 })
    );
    furnaceGroup.add(furnaceBody);

    // Glowing intake portal
    const portal = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.4, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    portal.position.set(0, -0.2, -1.3);
    furnaceGroup.add(portal);
    this.group.add(furnaceGroup);
    this.colliders.push({ box: new THREE.Box3().setFromObject(furnaceBody), type: 'solid' });

    // Cash Collector Floor Button (Player steps on to collect banked cash)
    const collectBtnBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.0, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x166534 })
    );
    collectBtnBase.position.set(6, 0.4, 11);
    this.group.add(collectBtnBase);

    const collectBtnPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 0.15, 24),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 0.7,
      })
    );
    collectBtnPad.position.set(6, 0.52, 11);
    this.group.add(collectBtnPad);

    const collectSprite = this.createButtonSprite('COLLECT CASH\n$0', '#22c55e');
    collectSprite.position.set(6, 2.6, 11);
    this.group.add(collectSprite);
    this.colliders.push({
      box: new THREE.Box3().setFromObject(collectBtnBase),
      type: 'collector',
    });
    this.buttonMeshes.push({
      id: 'collect_cash',
      baseMesh: collectBtnBase,
      padMesh: collectBtnPad,
      labelSprite: collectSprite,
    });

    // 4. Upgrader Archway (doubles mineral value)
    this.upgraderArch = new THREE.Group();
    this.upgraderArch.position.set(0, 2.2, 2);
    const archPillar1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.5, 0.8), new THREE.MeshStandardMaterial({ color: 0x7c3aed }));
    archPillar1.position.set(-2.2, 0, 0);
    const archPillar2 = archPillar1.clone();
    archPillar2.position.set(2.2, 0, 0);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.6, 0.8), new THREE.MeshStandardMaterial({ color: 0x7c3aed }));
    archTop.position.set(0, 1.8, 0);

    // Glowing Laser Beam Curtain
    const laserBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.0),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    laserBeam.position.set(0, 0.2, 0);

    this.upgraderArch.add(archPillar1, archPillar2, archTop, laserBeam);
    this.upgraderArch.visible = false;
    this.group.add(this.upgraderArch);
    this.unlockedObjects['upgrader_1'] = this.upgraderArch;

    // Define all Tycoon Buttons
    this.defineButtons();
  }

  private defineButtons() {
    this.buttons = [
      { id: 'dropper_basic', title: 'Basic Dropper', cost: 0, position: [-6, 0.4, -9], color: '#22c55e', purchased: false, unlocks: 'dropper_basic' },
      { id: 'dropper_silver', title: 'Silver Dropper', cost: 40, position: [6, 0.4, -9], color: '#38bdf8', purchased: false, unlocks: 'dropper_silver' },
      { id: 'upgrader_1', title: 'Laser Upgrader (2x)', cost: 100, position: [-6, 0.4, 2], color: '#a855f7', purchased: false, unlocks: 'upgrader_1' },
      { id: 'dropper_gold', title: 'Gold Dropper', cost: 200, position: [-6, 0.4, -5], color: '#facc15', purchased: false, unlocks: 'dropper_gold' },
      { id: 'walls_floor1', title: 'Walls & Neon Roof', cost: 250, position: [6, 0.4, 2], color: '#64748b', purchased: false, unlocks: 'walls_floor1' },
      { id: 'speed_coil_giver', title: 'Speed Coil Pad', cost: 350, position: [-12, 0.4, 8], color: '#06b6d4', purchased: false, unlocks: 'speed_coil_giver' },
      { id: 'dropper_diamond', title: 'Diamond Dropper', cost: 500, position: [6, 0.4, -5], color: '#0ea5e9', purchased: false, unlocks: 'dropper_diamond' },
      { id: 'gravity_coil_giver', title: 'Gravity Coil Pad', cost: 650, position: [12, 0.4, 8], color: '#ec4899', purchased: false, unlocks: 'gravity_coil_giver' },
      { id: 'floor_2', title: 'Second Floor', cost: 850, position: [-12, 0.4, -4], color: '#e2e8f0', purchased: false, unlocks: 'floor_2' },
      { id: 'statue_gold', title: 'Golden Mega Statue', cost: 1500, position: [0, 0.4, -16], color: '#eab308', purchased: false, unlocks: 'statue_gold' },
    ];

    // Build the visual objects that will appear when purchased
    this.buildUnlockableStructures();

    // Spawn 3D buttons in world
    this.buttons.forEach((btn) => {
      this.createTycoonButtonMesh(btn);
    });
  }

  private buildUnlockableStructures() {
    // 1. Basic Dropper
    const dBasic = this.createDropperModel(-1.2, 5.0, -10, 0x94a3b8);
    this.unlockedObjects['dropper_basic'] = dBasic;
    this.group.add(dBasic);
    dBasic.visible = false;

    // 2. Silver Dropper
    const dSilver = this.createDropperModel(1.2, 5.0, -10, 0xe2e8f0);
    this.unlockedObjects['dropper_silver'] = dSilver;
    this.group.add(dSilver);
    dSilver.visible = false;

    // 3. Gold Dropper
    const dGold = this.createDropperModel(-1.2, 5.0, -6, 0xfacc15);
    this.unlockedObjects['dropper_gold'] = dGold;
    this.group.add(dGold);
    dGold.visible = false;

    // 4. Diamond Dropper
    const dDiamond = this.createDropperModel(1.2, 5.0, -6, 0x38bdf8);
    this.unlockedObjects['dropper_diamond'] = dDiamond;
    this.group.add(dDiamond);
    dDiamond.visible = false;

    // 5. Walls & Roof Floor 1
    const wallsGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(40, 8, 1), wallMat);
    wallBack.position.set(0, 4, -20);
    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 40), wallMat);
    wallLeft.position.set(-20, 4, 0);
    const wallRight = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 40), wallMat);
    wallRight.position.set(20, 4, 0);

    // Laser security front door posts
    const doorPost1 = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 1), wallMat);
    doorPost1.position.set(-6, 4, 20);
    const doorPost2 = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 1), wallMat);
    doorPost2.position.set(6, 4, 20);

    wallsGroup.add(wallBack, wallLeft, wallRight, doorPost1, doorPost2);
    wallsGroup.visible = false;
    this.group.add(wallsGroup);
    this.unlockedObjects['walls_floor1'] = wallsGroup;

    // 6. Speed Coil Pedestal
    const speedPed = this.createItemPedestal(-12, 0.5, 12, 0x06b6d4, 'Speed Coil');
    this.unlockedObjects['speed_coil_giver'] = speedPed;
    this.group.add(speedPed);
    speedPed.visible = false;

    // 7. Gravity Coil Pedestal
    const gravPed = this.createItemPedestal(12, 0.5, 12, 0xec4899, 'Gravity Coil');
    this.unlockedObjects['gravity_coil_giver'] = gravPed;
    this.group.add(gravPed);
    gravPed.visible = false;

    // 8. Second Floor
    const f2Group = new THREE.Group();
    const f2Floor = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.8, 40),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    f2Floor.position.set(0, 8.4, 0);
    // Spiral Staircase up to floor 2
    for (let i = 0; i < 14; i++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(3, 0.6, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b })
      );
      step.position.set(-16 + i * 0.4, 0.5 + i * 0.6, -14 + i * 0.9);
      f2Group.add(step);
    }
    f2Group.add(f2Floor);
    f2Group.visible = false;
    this.group.add(f2Group);
    this.unlockedObjects['floor_2'] = f2Group;

    // 9. Golden Champion Statue
    const statueGroup = new THREE.Group();
    statueGroup.position.set(0, 0.5, -16);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.95, roughness: 0.15 });
    const statueBase = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 5), goldMat);
    statueBase.position.y = 1;
    const statueBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4, 1.5), goldMat);
    statueBody.position.y = 4;
    const statueHead = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), goldMat);
    statueHead.position.y = 7;
    statueGroup.add(statueBase, statueBody, statueHead);
    statueGroup.visible = false;
    this.group.add(statueGroup);
    this.unlockedObjects['statue_gold'] = statueGroup;
  }

  private createDropperModel(x: number, y: number, z: number, pipeColor: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    // Frame arm
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 4, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x1f2937 })
    );
    arm.position.set(x < 0 ? -1.5 : 1.5, -2, 0);

    // Funnel hopper
    const hopper = new THREE.Mesh(
      new THREE.ConeGeometry(1.0, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: pipeColor, metalness: 0.7, roughness: 0.2 })
    );
    hopper.rotation.x = Math.PI;
    group.add(arm, hopper);
    return group;
  }

  private createItemPedestal(x: number, y: number, z: number, color: number, label: string): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.5, 1.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    group.add(ped);

    // Floating rotating coil on top
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.6, 0.15, 8, 20),
      new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.8,
        metalness: 0.5,
      })
    );
    coil.position.y = 1.4;
    coil.name = 'displayCoil';
    group.add(coil);

    const sprite = this.createButtonSprite(`CLAIM\n${label}`, '#ffffff');
    sprite.position.y = 2.8;
    group.add(sprite);

    return group;
  }

  private createTycoonButtonMesh(btn: TycoonButton) {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    base.position.set(...btn.position);
    this.group.add(base);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.15, 24),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(btn.color),
        emissive: new THREE.Color(btn.color),
        emissiveIntensity: 0.6,
      })
    );
    pad.position.set(btn.position[0], btn.position[1] + 0.12, btn.position[2]);
    this.group.add(pad);

    const costText = btn.cost === 0 ? 'FREE' : `$${btn.cost}`;
    const sprite = this.createButtonSprite(`${btn.title}\n${costText}`, btn.color);
    sprite.position.set(btn.position[0], btn.position[1] + 2.2, btn.position[2]);
    this.group.add(sprite);

    this.buttonMeshes.push({
      id: btn.id,
      baseMesh: base,
      padMesh: pad,
      labelSprite: sprite,
    });

    this.colliders.push({
      box: new THREE.Box3().setFromObject(base),
      type: 'button',
      buttonId: btn.id,
    });
  }

  private createButtonSprite(text: string, accentColor: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 108, 16);
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 6;
    ctx.stroke();

    const lines = text.split('\n');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length > 1) {
      ctx.fillText(lines[0], 128, 48);
      ctx.fillStyle = accentColor;
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(lines[1], 128, 86);
    } else {
      ctx.fillText(lines[0], 128, 64);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    sprite.scale.set(3.2, 1.6, 1);
    return sprite;
  }

  public purchase(btnId: string, playerCash: number): { success: boolean; newCash: number; unlockedId?: string } {
    const btn = this.buttons.find((b) => b.id === btnId);
    if (!btn || btn.purchased) return { success: false, newCash: playerCash };
    if (playerCash < btn.cost) return { success: false, newCash: playerCash };

    // Deduct cash & unlock
    btn.purchased = true;
    const newCash = playerCash - btn.cost;

    // Show unlocked 3D object
    const targetObj = this.unlockedObjects[btn.unlocks];
    if (targetObj) {
      targetObj.visible = true;
      // Animate pop-in
      targetObj.scale.set(0.1, 0.1, 0.1);
      const startTime = performance.now();
      const popAnim = () => {
        const elapsed = (performance.now() - startTime) / 300;
        if (elapsed < 1) {
          const s = THREE.MathUtils.lerp(0.1, 1.0, elapsed);
          targetObj.scale.set(s, s, s);
          requestAnimationFrame(popAnim);
        } else {
          targetObj.scale.set(1, 1, 1);
        }
      };
      popAnim();
    }

    // Hide or disable the button mesh
    const bm = this.buttonMeshes.find((m) => m.id === btnId);
    if (bm) {
      bm.baseMesh.visible = false;
      bm.padMesh.visible = false;
      bm.labelSprite.visible = false;
    }

    soundEngine.playCashRegister();
    return { success: true, newCash, unlockedId: btn.unlocks };
  }

  public collectBankedCash(): number {
    const earned = this.accumulatedCash;
    if (earned > 0) {
      this.accumulatedCash = 0;
      soundEngine.playCoin();
      // Update collector sprite
      this.updateCollectorLabel();
    }
    return earned;
  }

  public updateCollectorLabel() {
    const bm = this.buttonMeshes.find((m) => m.id === 'collect_cash');
    if (bm) {
      const sprite = this.createButtonSprite(`COLLECT CASH\n$${this.accumulatedCash}`, '#22c55e');
      bm.labelSprite.material.map = sprite.material.map;
      bm.labelSprite.material.needsUpdate = true;
    }
  }

  public update(delta: number, time: number) {
    // 1. Process active droppers
    const activeDroppers = [
      { id: 'dropper_basic', val: 5, pos: new THREE.Vector3(-1.2, 4.0, -10), color: 0x94a3b8, interval: 2.2 },
      { id: 'dropper_silver', val: 15, pos: new THREE.Vector3(1.2, 4.0, -10), color: 0xe2e8f0, interval: 2.0 },
      { id: 'dropper_gold', val: 35, pos: new THREE.Vector3(-1.2, 4.0, -6), color: 0xfacc15, interval: 1.8 },
      { id: 'dropper_diamond', val: 90, pos: new THREE.Vector3(1.2, 4.0, -6), color: 0x38bdf8, interval: 1.5 },
    ];

    activeDroppers.forEach((d) => {
      const btn = this.buttons.find((b) => b.id === d.id);
      if (btn && btn.purchased) {
        this.dropperTimers[d.id] = (this.dropperTimers[d.id] || 0) + delta;
        if (this.dropperTimers[d.id] >= d.interval) {
          this.dropperTimers[d.id] = 0;
          this.spawnMineral(d.pos, d.val, d.color);
        }
      }
    });

    // 2. Animate items on display pedestals
    const speedPed = this.unlockedObjects['speed_coil_giver'];
    if (speedPed && speedPed.visible) {
      const c = speedPed.getObjectByName('displayCoil');
      if (c) c.rotation.y += delta * 3;
    }
    const gravPed = this.unlockedObjects['gravity_coil_giver'];
    if (gravPed && gravPed.visible) {
      const c = gravPed.getObjectByName('displayCoil');
      if (c) c.rotation.y += delta * 3;
    }

    // 3. Move minerals along conveyor toward furnace at z = 12
    const conveyorSpeed = 4.5 * delta;
    const isUpgraderActive = this.buttons.find((b) => b.id === 'upgrader_1')?.purchased;

    for (let i = this.minerals.length - 1; i >= 0; i--) {
      const m = this.minerals[i];
      // Fall to conveyor y = 0.9
      if (m.mesh.position.y > 0.95) {
        m.mesh.position.y -= 8 * delta;
      } else {
        m.mesh.position.y = 0.95;
      }

      // Slide forward along Z
      m.mesh.position.z += conveyorSpeed;
      m.mesh.rotation.x += delta * 2;
      m.mesh.rotation.y += delta * 3;

      // Pass through upgrader at z = 2
      if (isUpgraderActive && !m.upgraded && m.mesh.position.z >= 1.5 && m.mesh.position.z <= 2.5) {
        m.upgraded = true;
        m.val *= 2;
        // Make glowing
        (m.mesh.material as THREE.MeshStandardMaterial).emissive.set(0xa855f7);
        (m.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8;
      }

      // Enter furnace at z >= 11.5
      if (m.mesh.position.z >= 11.5) {
        this.accumulatedCash += m.val;
        soundEngine.playDropperClink();
        this.group.remove(m.mesh);
        m.mesh.geometry.dispose();
        this.minerals.splice(i, 1);
        this.updateCollectorLabel();
      }
    }

    // 4. Animate official Dreamtopia factory helpers
    for (const npc of this.npcWorkers) {
      if (npc.patrolAxis === 'z' && npc.patrolRange > 0) {
        const s = Math.sin(time * npc.speed + npc.phase);
        const vel = Math.cos(time * npc.speed + npc.phase);
        npc.rig.root.position.set(
          npc.homePos.x,
          npc.homePos.y,
          npc.homePos.z + s * npc.patrolRange
        );
        npc.rig.root.rotation.y = vel >= 0 ? 0 : Math.PI;
        npc.rig.updateAnimation(time, true, false, null, false);
      } else {
        npc.rig.root.position.copy(npc.homePos);
        npc.rig.root.rotation.y = npc.fixedYaw;
        const emote = npc.id === 'tycoon_luna' && this.accumulatedCash > 0 ? 'cheer' : npc.baseEmote;
        npc.rig.updateAnimation(time, false, false, emote, false);
      }
    }
  }

  private spawnOfficialWorkers() {
    const createTag = (name: string, accentHex: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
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
      sprite.scale.set(2.4, 0.6, 1);
      return sprite;
    };

    const specs: {
      id: string;
      charId: OfficialCharacterId;
      name: string;
      accent: string;
      pos: [number, number, number];
      patrolAxis: 'z' | 'none';
      patrolRange: number;
      phase: number;
      speed: number;
      yaw: number;
      emote: string | null;
    }[] = [
      {
        id: 'tycoon_zoe',
        charId: 'char1',
        name: 'Zoe',
        accent: '#2563eb',
        pos: [-3.8, 0.3, -1],
        patrolAxis: 'z',
        patrolRange: 7.5,
        phase: 0,
        speed: 0.65,
        yaw: 0,
        emote: null,
      },
      {
        id: 'tycoon_beto',
        charId: 'char2',
        name: 'Beto',
        accent: '#f97316',
        pos: [3.8, 0.3, -2],
        patrolAxis: 'z',
        patrolRange: 7.0,
        phase: Math.PI * 0.7,
        speed: 0.6,
        yaw: Math.PI,
        emote: null,
      },
      {
        id: 'tycoon_lara',
        charId: 'char3',
        name: 'Lara',
        accent: '#ec4899',
        pos: [8.4, 0.3, 10.2],
        patrolAxis: 'none',
        patrolRange: 0,
        phase: 0,
        speed: 0,
        yaw: -0.75,
        emote: 'wave',
      },
      {
        id: 'tycoon_mia',
        charId: 'char4',
        name: 'Mia',
        accent: '#4ca626',
        pos: [-4.4, 0.3, 11.2],
        patrolAxis: 'none',
        patrolRange: 0,
        phase: 0,
        speed: 0,
        yaw: 0.55,
        emote: 'wave',
      },
      {
        id: 'tycoon_theo',
        charId: 'char5',
        name: 'Theo',
        accent: '#22c55e',
        pos: [-7.2, 0.3, 2.5],
        patrolAxis: 'z',
        patrolRange: 5.5,
        phase: 1.4,
        speed: 0.58,
        yaw: 0,
        emote: null,
      },
      {
        id: 'tycoon_lucas',
        charId: 'char6',
        name: 'Lucas',
        accent: '#ea580c',
        pos: [6.8, 0.3, 1.5],
        patrolAxis: 'z',
        patrolRange: 5.5,
        phase: 2.3,
        speed: 0.62,
        yaw: Math.PI,
        emote: null,
      },
      {
        id: 'tycoon_kael',
        charId: 'char7',
        name: 'Kael',
        accent: '#9333ea',
        pos: [1.5, 0.3, 10.8],
        patrolAxis: 'none',
        patrolRange: 0,
        phase: 0.5,
        speed: 0,
        yaw: 0.25,
        emote: 'cheer',
      },
    ];

    specs.forEach((s) => {
      const cfg: AvatarConfig = {
        name: s.name,
        officialCharacterId: s.charId,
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
      const tag = createTag(s.name, s.accent);
      tag.position.set(0, 4.7, 0);
      rig.root.add(tag);
      rig.root.position.set(s.pos[0], s.pos[1], s.pos[2]);
      rig.root.rotation.y = s.yaw;
      this.group.add(rig.root);

      this.npcWorkers.push({
        id: s.id,
        name: s.name,
        rig,
        homePos: new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]),
        patrolAxis: s.patrolAxis,
        patrolRange: s.patrolRange,
        phase: s.phase,
        speed: s.speed,
        fixedYaw: s.yaw,
        baseEmote: s.emote,
      });
    });
  }

  private spawnMineral(pos: THREE.Vector3, val: number, colorHex: number) {
    if (this.minerals.length > 35) return; // limit count for peak performance

    const geom = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: 0.6,
      roughness: 0.2,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(pos);
    mesh.castShadow = true;
    this.group.add(mesh);

    this.minerals.push({
      mesh,
      val,
      upgraded: false,
    });
  }
}
