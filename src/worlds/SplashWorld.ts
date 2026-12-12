import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import { AvatarConfig, SplashMatchState, SplashTeamId } from '../types/game';
import { createRobloxStudTexture } from '../textures/proceduralTextures';

export interface SplashBot {
  id: string;
  name: string;
  rig: CharacterRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  targetPos: THREE.Vector3;
  health: number;
  maxHealth: number;
  ink: number;
  isDead: boolean;
  respawnTimer: number;
  attackCooldown: number;
  team: SplashTeamId;
  kills: number;
  deaths: number;
  nameTag: THREE.Sprite;
  healthBar: THREE.Sprite;
}

export interface SplashProjectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  lifetime: number;
  damage: number;
  team: SplashTeamId;
  colorHex: number;
  ownerId: string;
}

interface TeamColorPreset {
  nameA: string;
  colorA: string;
  hexA: number;
  nameB: string;
  colorB: string;
  hexB: number;
}

const COLOR_PRESETS: TeamColorPreset[] = [
  {
    nameA: 'Equipe Laranja',
    colorA: '#f97316',
    hexA: 0xf97316,
    nameB: 'Equipe Azul',
    colorB: '#06b6d4',
    hexB: 0x06b6d4,
  },
  {
    nameA: 'Equipe Rosa',
    colorA: '#ec4899',
    hexA: 0xec4899,
    nameB: 'Equipe Verde',
    colorB: '#10b981',
    hexB: 0x10b981,
  },
  {
    nameA: 'Equipe Roxa',
    colorA: '#a855f7',
    hexA: 0xa855f7,
    nameB: 'Equipe Amarela',
    colorB: '#eab308',
    hexB: 0xeab308,
  },
];

export class SplashWorld {
  public group: THREE.Group;
  public bots: SplashBot[] = [];
  public projectiles: SplashProjectile[] = [];
  public colliders: { box: THREE.Box3; type: 'solid' | 'hazard' }[] = [];

  // Match State Machine (3 minutes = 180s)
  public matchStatus: 'countdown' | 'in_progress' | 'match_ended' = 'countdown';
  public countdown: number = 3.0;
  public readonly matchDuration: number = 180.0;
  public timeRemaining: number = 180.0;
  public playerTeam: SplashTeamId = 'team_a';
  public playerKills: number = 0;
  public playerDeaths: number = 0;
  public isPlayerEliminated: boolean = false;
  public playerRespawnTimer: number = 0;

  // 10-second continuous ink backpack tank (100% -> 0% in 10s = 10/s drain)
  public playerInk: number = 100.0;
  public readonly maxInk: number = 100.0;
  public readonly inkDrainPerSecond: number = 10.0;
  public readonly inkRefillPerSecond: number = 38.0;
  public isRefillingInk: boolean = false;
  public playerShotsFired: number = 0;
  public playerShotsHit: number = 0;
  public rewardCoins: number = 0;
  public rewardAwarded: boolean = false;

  // Continuous spray cadence timers
  private playerSprayStreamTimer: number = 0;
  private sprayAudioCooldown: number = 0;

  // Selected Team Color Palette
  public activePreset: TeamColorPreset = COLOR_PRESETS[0];

  // Compact Two-Sided Arena Territory Grid (52 x 52 playable floor)
  private readonly arenaHalfSize: number = 28;
  private readonly gridResolution: number = 26; // 26x26 = 676 cells (~2x2 each)
  private readonly gridSpan: number = 52; // -26 to +26
  private cellState: (SplashTeamId | null)[] = [];
  private paintInstancedMesh!: THREE.InstancedMesh;
  private totalPaintableCells: number = 0;
  private teamACellCount: number = 0;
  private teamBCellCount: number = 0;

  // Callbacks
  public onMatchStateChange?: (state: SplashMatchState) => void;
  public onChatMessage?: (sender: string, text: string, type: 'system' | 'vip' | 'player') => void;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'SplashWorld';
    this.initTeamPreset();
    this.buildMap();
    this.initPaintGrid();
    this.spawnBots();
  }

  private initTeamPreset() {
    this.activePreset = COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)];
  }

  // ---------------------------------------------------------------------------
  // COMPACT TWO-SIDED PAINT ARENA (56 x 56)
  // ---------------------------------------------------------------------------
  private buildMap() {
    const studTex = createRobloxStudTexture();
    const fullSize = this.arenaHalfSize * 2; // 56m x 56m

    // 1. Compact Ground Floor
    const groundGeom = new THREE.BoxGeometry(fullSize, 2, fullSize);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: studTex,
      roughness: 0.78,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.position.set(0, -1, 0);
    ground.receiveShadow = true;
    this.group.add(ground);
    this.colliders.push({ box: new THREE.Box3().setFromObject(ground), type: 'solid' });

    // 2. Perimeter Containment Walls
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.25,
    });
    const wallThick = 3.0;
    const wallHeight = 9.0;

    const wallsData = [
      { size: [fullSize + 4, wallHeight, wallThick], pos: [0, wallHeight / 2 - 1, -this.arenaHalfSize] },
      { size: [fullSize + 4, wallHeight, wallThick], pos: [0, wallHeight / 2 - 1, this.arenaHalfSize] },
      { size: [wallThick, wallHeight, fullSize + 4], pos: [-this.arenaHalfSize, wallHeight / 2 - 1, 0] },
      { size: [wallThick, wallHeight, fullSize + 4], pos: [this.arenaHalfSize, wallHeight / 2 - 1, 0] },
    ];

    wallsData.forEach((w) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.size[0], w.size[1], w.size[2]),
        wallMat
      );
      mesh.position.set(w.pos[0], w.pos[1], w.pos[2]);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.colliders.push({ box: new THREE.Box3().setFromObject(mesh), type: 'solid' });
    });

    // Center dividing neon stripe
    const midStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.35 })
    );
    midStripe.rotation.x = -Math.PI / 2;
    midStripe.position.set(0, 0.06, 0);
    this.group.add(midStripe);

    // 3. Low Central Paint Arena Platform & Ramps
    const centerDeck = new THREE.Mesh(
      new THREE.BoxGeometry(12, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, map: studTex, roughness: 0.55 })
    );
    centerDeck.position.set(0, 0.7, 0);
    centerDeck.castShadow = true;
    centerDeck.receiveShadow = true;
    this.group.add(centerDeck);
    this.colliders.push({ box: new THREE.Box3().setFromObject(centerDeck), type: 'solid' });

    const rampMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
    const rampNorth = new THREE.Mesh(new THREE.BoxGeometry(8, 0.8, 6), rampMat);
    rampNorth.rotation.x = 0.24;
    rampNorth.position.set(0, 0.6, -6.4);
    this.group.add(rampNorth);
    this.colliders.push({ box: new THREE.Box3().setFromObject(rampNorth), type: 'solid' });

    const rampSouth = new THREE.Mesh(new THREE.BoxGeometry(8, 0.8, 6), rampMat);
    rampSouth.rotation.x = -0.24;
    rampSouth.position.set(0, 0.6, 6.4);
    this.group.add(rampSouth);
    this.colliders.push({ box: new THREE.Box3().setFromObject(rampSouth), type: 'solid' });

    // 4. Team A Base Zone (South side, z = +22)
    const baseA = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.6, 6),
      new THREE.MeshStandardMaterial({
        color: this.activePreset.hexA,
        roughness: 0.3,
        emissive: this.activePreset.hexA,
        emissiveIntensity: 0.22,
      })
    );
    baseA.position.set(0, 0.25, 22.5);
    this.group.add(baseA);
    this.colliders.push({ box: new THREE.Box3().setFromObject(baseA), type: 'solid' });

    // Team A glowing pad ring
    const ringA = new THREE.Mesh(
      new THREE.RingGeometry(7.5, 8.6, 32),
      new THREE.MeshBasicMaterial({ color: this.activePreset.hexA, side: THREE.DoubleSide })
    );
    ringA.rotation.x = -Math.PI / 2;
    ringA.position.set(0, 0.6, 22.5);
    this.group.add(ringA);

    // 5. Team B Base Zone (North side, z = -22)
    const baseB = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.6, 6),
      new THREE.MeshStandardMaterial({
        color: this.activePreset.hexB,
        roughness: 0.3,
        emissive: this.activePreset.hexB,
        emissiveIntensity: 0.22,
      })
    );
    baseB.position.set(0, 0.25, -22.5);
    this.group.add(baseB);
    this.colliders.push({ box: new THREE.Box3().setFromObject(baseB), type: 'solid' });

    const ringB = new THREE.Mesh(
      new THREE.RingGeometry(7.5, 8.6, 32),
      new THREE.MeshBasicMaterial({ color: this.activePreset.hexB, side: THREE.DoubleSide })
    );
    ringB.rotation.x = -Math.PI / 2;
    ringB.position.set(0, 0.6, -22.5);
    this.group.add(ringB);

    // 6. Compact Symmetrical Tactical Cover Blocks
    const coverCoords = [
      { x: -14, z: -9, sx: 4, sy: 2.8, sz: 4 },
      { x: 14, z: -9, sx: 4, sy: 2.8, sz: 4 },
      { x: -14, z: 9, sx: 4, sy: 2.8, sz: 4 },
      { x: 14, z: 9, sx: 4, sy: 2.8, sz: 4 },
      { x: -18, z: 0, sx: 3.5, sy: 3.2, sz: 6 },
      { x: 18, z: 0, sx: 3.5, sy: 3.2, sz: 6 },
    ];

    coverCoords.forEach((c) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(c.sx, c.sy, c.sz),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45 })
      );
      mesh.position.set(c.x, c.sy / 2, c.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.colliders.push({ box: new THREE.Box3().setFromObject(mesh), type: 'solid' });
    });
  }

  // ---------------------------------------------------------------------------
  // TERRITORY PAINT GRID (InstancedMesh)
  // ---------------------------------------------------------------------------
  private initPaintGrid() {
    const res = this.gridResolution;
    const total = res * res;
    this.totalPaintableCells = total;
    this.cellState = new Array(total).fill(null);

    const step = this.gridSpan / res;
    const tileGeom = new THREE.PlaneGeometry(step * 0.96, step * 0.96);
    tileGeom.rotateX(-Math.PI / 2);

    const tileMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });

    this.paintInstancedMesh = new THREE.InstancedMesh(tileGeom, tileMat, total);
    this.paintInstancedMesh.name = 'PaintInstancedMesh';

    const dummy = new THREE.Object3D();
    const neutralColor = new THREE.Color(0x334155);

    for (let r = 0; r < res; r++) {
      for (let c = 0; c < res; c++) {
        const idx = r * res + c;
        const x = -this.gridSpan / 2 + (c + 0.5) * step;
        const z = -this.gridSpan / 2 + (r + 0.5) * step;

        dummy.position.set(x, 0.05, z);
        dummy.updateMatrix();
        this.paintInstancedMesh.setMatrixAt(idx, dummy.matrix);
        this.paintInstancedMesh.setColorAt(idx, neutralColor);
      }
    }

    this.paintInstancedMesh.instanceMatrix.needsUpdate = true;
    if (this.paintInstancedMesh.instanceColor) {
      this.paintInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.paintInstancedMesh.computeBoundingSphere();
    this.group.add(this.paintInstancedMesh);

    // Paint initial team spawn pads so each side always has a refill zone at start
    this.paintSurfaceRadius(new THREE.Vector3(0, 0, 21), 8.5, 'team_a');
    this.paintSurfaceRadius(new THREE.Vector3(0, 0, -21), 8.5, 'team_b');
  }

  public paintSurfaceRadius(center: THREE.Vector3, radius: number, team: SplashTeamId): number {
    const res = this.gridResolution;
    const step = this.gridSpan / res;
    const halfSpan = this.gridSpan / 2;
    const targetColor = new THREE.Color(
      team === 'team_a' ? this.activePreset.hexA : this.activePreset.hexB
    );

    let paintedNew = 0;

    const minC = Math.max(0, Math.floor((center.x - radius + halfSpan) / step));
    const maxC = Math.min(res - 1, Math.floor((center.x + radius + halfSpan) / step));
    const minR = Math.max(0, Math.floor((center.z - radius + halfSpan) / step));
    const maxR = Math.min(res - 1, Math.floor((center.z + radius + halfSpan) / step));

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const idx = r * res + c;
        const cellX = -halfSpan + (c + 0.5) * step;
        const cellZ = -halfSpan + (r + 0.5) * step;
        const dist = Math.hypot(center.x - cellX, center.z - cellZ);

        if (dist <= radius) {
          const prev = this.cellState[idx];
          if (prev !== team) {
            if (prev === 'team_a') this.teamACellCount--;
            if (prev === 'team_b') this.teamBCellCount--;

            this.cellState[idx] = team;
            if (team === 'team_a') this.teamACellCount++;
            if (team === 'team_b') this.teamBCellCount++;

            this.paintInstancedMesh.setColorAt(idx, targetColor);
            paintedNew++;
          }
        }
      }
    }

    if (paintedNew > 0 && this.paintInstancedMesh.instanceColor) {
      this.paintInstancedMesh.instanceColor.needsUpdate = true;
    }

    return paintedNew;
  }

  public isPlayerOverFriendlyPaint(pos: THREE.Vector3, team: SplashTeamId): boolean {
    const res = this.gridResolution;
    const step = this.gridSpan / res;
    const halfSpan = this.gridSpan / 2;

    const c = Math.floor((pos.x + halfSpan) / step);
    const r = Math.floor((pos.z + halfSpan) / step);

    if (c >= 0 && c < res && r >= 0 && r < res) {
      const idx = r * res + c;
      return this.cellState[idx] === team;
    }
    return false;
  }

  private getSurfaceHeightAt(x: number, z: number): number {
    if (Math.abs(x) <= 9.0 && Math.abs(z) >= 19.5 && Math.abs(z) <= 25.5) {
      return 0.55;
    }
    if (Math.abs(x) <= 6.2 && Math.abs(z) <= 4.2) {
      return 1.4;
    }
    return 0.0;
  }

  private getBotSpawnPos(team: SplashTeamId, slotIdx: number): THREE.Vector3 {
    if (team === 'team_a') {
      const sx = slotIdx === 0 ? -6.0 : 6.0;
      const sz = 21.0;
      return new THREE.Vector3(sx, this.getSurfaceHeightAt(sx, sz), sz);
    }
    const enemyCoords: [number, number][] = [
      [-9.0, -14.0],
      [0.0, -17.0],
      [9.0, -14.0],
    ];
    const [ex, ez] = enemyCoords[slotIdx % enemyCoords.length];
    return new THREE.Vector3(ex, this.getSurfaceHeightAt(ex, ez), ez);
  }

  // ---------------------------------------------------------------------------
  // BOT SPAWNER (2 Balanced Teams: 3v3 in compact arena)
  // ---------------------------------------------------------------------------
  private spawnBots() {
    const botNamesA = ['TintaBolt_BR', 'ColorSplash_99'];
    const botNamesB = ['InkMaster_Pro', 'VoxelSplat', 'NeonRunner'];

    botNamesA.forEach((name, i) => {
      this.createBot(`bot_a_${i}`, name, 'team_a', this.getBotSpawnPos('team_a', i), i);
    });

    botNamesB.forEach((name, i) => {
      this.createBot(`bot_b_${i}`, name, 'team_b', this.getBotSpawnPos('team_b', i), i);
    });
  }

  private createBot(id: string, name: string, team: SplashTeamId, spawnPos: THREE.Vector3, slotIdx = 0) {
    const teamColorStr = team === 'team_a' ? this.activePreset.colorA : this.activePreset.colorB;
    const teamHex = team === 'team_a' ? this.activePreset.hexA : this.activePreset.hexB;
    const officialChars = ['char1', 'char2', 'char3', 'char4', 'char5', 'char6', 'char7'] as const;
    const officialId = officialChars[(slotIdx + (team === 'team_b' ? 3 : 0)) % officialChars.length];
    const botCfg: AvatarConfig = {
      name,
      officialCharacterId: officialId,
      headColor: '#ffdbac',
      torsoColor: teamColorStr,
      leftArmColor: teamColorStr,
      rightArmColor: teamColorStr,
      leftLegColor: '#111217',
      rightLegColor: '#111217',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      pet: 'none',
    };

    const rig = createCharacter(botCfg);
    rig.setInkBackpack(true, teamHex, 1.0);
    rig.setEquippedTool('paint_hose', teamHex);
    this.group.add(rig.root);
    rig.root.position.copy(spawnPos);

    // NameTag Sprite
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.roundRect(8, 8, 240, 48, 12);
    ctx.fill();
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = teamColorStr;
    ctx.textAlign = 'center';
    ctx.fillText(name, 128, 40);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
    const nameTag = new THREE.Sprite(spriteMat);
    nameTag.position.set(0, 4.65, 0);
    nameTag.scale.set(3.2, 0.8, 1);
    rig.root.add(nameTag);

    // Health bar sprite
    const hpCanvas = document.createElement('canvas');
    hpCanvas.width = 128;
    hpCanvas.height = 16;
    const hpTexture = new THREE.CanvasTexture(hpCanvas);
    const hpSpriteMat = new THREE.SpriteMaterial({ map: hpTexture, depthTest: false });
    const healthBar = new THREE.Sprite(hpSpriteMat);
    healthBar.position.set(0, 4.20, 0);
    healthBar.scale.set(1.8, 0.22, 1);
    rig.root.add(healthBar);

    this.bots.push({
      id,
      name,
      rig,
      position: spawnPos.clone(),
      velocity: new THREE.Vector3(),
      targetPos: spawnPos.clone(),
      health: 100,
      maxHealth: 100,
      ink: 100,
      isDead: false,
      respawnTimer: 0,
      attackCooldown: Math.random() * 1.2,
      team,
      kills: 0,
      deaths: 0,
      nameTag,
      healthBar,
    });
  }

  public getPlayerSpawnPoint(): THREE.Vector3 {
    return new THREE.Vector3(0, 1.2, 22.5);
  }

  // ---------------------------------------------------------------------------
  // PAINT HOSE CONTINUOUS SPRAY (~10s continuous tank) & BURST FIRE
  // ---------------------------------------------------------------------------
  public sprayPaintTick(
    delta: number,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    isPlayer: boolean = true,
    team: SplashTeamId = 'team_a'
  ): boolean {
    if (this.matchStatus !== 'in_progress') return false;
    if (isPlayer && this.isPlayerEliminated) return false;

    if (isPlayer) {
      if (this.playerInk <= 0.5) {
        if (this.sprayAudioCooldown <= 0) {
          soundEngine.playOof();
          this.sprayAudioCooldown = 0.65;
        }
        return false;
      }
      // 100% -> 0% in ~10 seconds of continuous hose spray
      this.playerInk = Math.max(0, this.playerInk - this.inkDrainPerSecond * delta);
    }

    this.playerSprayStreamTimer -= delta;
    if (this.playerSprayStreamTimer <= 0) {
      this.playerSprayStreamTimer = 0.075; // Dense continuous hose stream
      this.spawnInkDroplet(origin, direction, isPlayer, team, 27.5, 0.08);
      if (isPlayer) {
        this.playerShotsFired++;
        if (this.sprayAudioCooldown <= 0) {
          soundEngine.playInkSpray();
          this.sprayAudioCooldown = 0.16;
        }
      }
    }

    return true;
  }

  public shootPaint(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    isPlayer: boolean = true,
    team: SplashTeamId = 'team_a'
  ): boolean {
    if (this.matchStatus !== 'in_progress') return false;
    if (isPlayer && this.isPlayerEliminated) return false;

    if (isPlayer) {
      if (this.playerInk < 2.0) {
        soundEngine.playOof();
        return false;
      }
      this.playerInk = Math.max(0, this.playerInk - 3.5);
      this.playerShotsFired++;
      soundEngine.playInkSpray();
    }

    this.spawnInkDroplet(origin, direction, isPlayer, team, 30.0, 0.04);
    return true;
  }

  private spawnInkDroplet(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    isPlayer: boolean,
    team: SplashTeamId,
    speed: number,
    spread: number
  ) {
    const teamHex = team === 'team_a' ? this.activePreset.hexA : this.activePreset.hexB;
    const ballGeom = new THREE.SphereGeometry(0.3, 8, 8);
    const ballMat = new THREE.MeshBasicMaterial({ color: teamHex });
    const mesh = new THREE.Mesh(ballGeom, ballMat);

    const dirWithSpread = direction
      .clone()
      .add(
        new THREE.Vector3(
          (Math.random() - 0.5) * spread,
          (Math.random() - 0.35) * spread * 0.6,
          (Math.random() - 0.5) * spread
        )
      )
      .normalize();

    mesh.position.copy(origin).add(dirWithSpread.clone().multiplyScalar(0.9));
    this.group.add(mesh);

    const vel = dirWithSpread.multiplyScalar(speed);
    vel.y += 1.6;

    this.projectiles.push({
      mesh,
      velocity: vel,
      lifetime: 1.4,
      damage: 16.0,
      team,
      colorHex: teamHex,
      ownerId: isPlayer ? 'player' : 'bot',
    });
  }

  public eliminatePlayer() {
    this.isPlayerEliminated = true;
    this.playerRespawnTimer = 3.5;
    this.playerDeaths++;
    soundEngine.playOof();
  }

  // ---------------------------------------------------------------------------
  // MAIN UPDATE LOOP
  // ---------------------------------------------------------------------------
  public update(delta: number, time: number, playerPos: THREE.Vector3, onDamagePlayer?: (amount: number) => void) {
    if (this.sprayAudioCooldown > 0) {
      this.sprayAudioCooldown = Math.max(0, this.sprayAudioCooldown - delta);
    }

    // 1. Countdown Phase
    if (this.matchStatus === 'countdown') {
      this.bots.forEach((bot) => {
        if (!bot.isDead) {
          bot.rig.root.position.copy(bot.position);
          bot.rig.updateAnimation(time, false, false, null, false);
        }
      });
      this.countdown -= delta;
      if (this.countdown <= 0) {
        this.matchStatus = 'in_progress';
        this.timeRemaining = this.matchDuration;
        this.countdown = 0;
        soundEngine.playSpeedCoil();
        this.onChatMessage?.('SPLASH ARENA', '🎨 PARTIDA INICIADA! Pinte o mapa com sua mangueira por 3 minutos!', 'vip');
      }
      this.broadcastState();
      return;
    }

    // 2. Match Ended Phase
    if (this.matchStatus === 'match_ended') {
      return;
    }

    // 3. Match In Progress Phase
    this.timeRemaining -= delta;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.endMatch();
      return;
    }

    // Player Refill when standing/walking on friendly painted territory
    const onFriendlyPaint = this.isPlayerOverFriendlyPaint(playerPos, this.playerTeam);
    this.isRefillingInk = onFriendlyPaint && this.playerInk < this.maxInk;
    if (this.isRefillingInk) {
      this.playerInk = Math.min(this.maxInk, this.playerInk + this.inkRefillPerSecond * delta);
    }

    // Player Respawn Timer
    if (this.isPlayerEliminated) {
      this.playerRespawnTimer -= delta;
      if (this.playerRespawnTimer <= 0) {
        this.isPlayerEliminated = false;
        this.playerRespawnTimer = 0;
        this.playerInk = 100.0;
        playerPos.copy(this.getPlayerSpawnPoint());
        soundEngine.playCoin();
        this.onChatMessage?.('SPLASH ARENA', '✨ Mochila recarregada! De volta à arena.', 'system');
      }
    }

    // 4. Update Paint Stream Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.lifetime -= delta;
      p.velocity.y -= 20.0 * delta;
      p.mesh.position.addScaledVector(p.velocity, delta);

      let collided = false;
      const limit = this.arenaHalfSize - 1.5;

      if (
        p.mesh.position.y <= 0.18 ||
        p.mesh.position.y >= 10 ||
        Math.abs(p.mesh.position.x) >= limit ||
        Math.abs(p.mesh.position.z) >= limit
      ) {
        this.paintSurfaceRadius(p.mesh.position, 2.7, p.team);
        collided = true;
      }

      if (!collided) {
        const pBox = new THREE.Box3().setFromCenterAndSize(p.mesh.position, new THREE.Vector3(0.6, 0.6, 0.6));
        for (const col of this.colliders) {
          if (col.box.intersectsBox(pBox)) {
            this.paintSurfaceRadius(p.mesh.position, 2.6, p.team);
            collided = true;
            break;
          }
        }
      }

      // Enemy Player Hit Check
      if (!collided && p.team !== this.playerTeam && !this.isPlayerEliminated) {
        const distToPlayer = p.mesh.position.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)));
        if (distToPlayer < 1.55) {
          onDamagePlayer?.(p.damage);
          this.paintSurfaceRadius(playerPos, 2.4, p.team);
          collided = true;
        }
      }

      // Enemy Bot Hit Check
      if (!collided) {
        for (const bot of this.bots) {
          if (!bot.isDead && bot.team !== p.team) {
            const botChest = bot.position.clone().add(new THREE.Vector3(0, 1.2, 0));
            if (p.mesh.position.distanceTo(botChest) < 1.55) {
              bot.health -= p.damage;
              this.paintSurfaceRadius(bot.position, 2.2, p.team);
              if (p.ownerId === 'player') {
                this.playerShotsHit++;
              }
              if (bot.health <= 0) {
                bot.isDead = true;
                bot.deaths++;
                bot.respawnTimer = 3.0;
                bot.rig.root.visible = false;
                if (p.ownerId === 'player') {
                  this.playerKills++;
                  soundEngine.playCoin();
                  this.onChatMessage?.('SPLASH ARENA', `💥 Você eliminou ${bot.name}! (+1)`, 'vip');
                }
              }
              collided = true;
              break;
            }
          }
        }
      }

      if (collided || p.lifetime <= 0) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // 5. Update Bots (AI Movement, Territory Painting, Refilling on Friendly Paint)
    this.bots.forEach((bot) => {
      if (bot.isDead) {
        bot.respawnTimer -= delta;
        if (bot.respawnTimer <= 0) {
          bot.isDead = false;
          bot.health = bot.maxHealth;
          bot.ink = 100;
          bot.rig.root.visible = true;
          const baseZ = bot.team === 'team_a' ? 21 : -21;
          const rx = (Math.random() - 0.5) * 12;
          bot.position.set(rx, this.getSurfaceHeightAt(rx, baseZ), baseZ);
          bot.velocity.set(0, 0, 0);
          bot.rig.root.position.copy(bot.position);
        }
        return;
      }

      const botHex = bot.team === 'team_a' ? this.activePreset.hexA : this.activePreset.hexB;

      // Refill over friendly paint
      if (this.isPlayerOverFriendlyPaint(bot.position, bot.team)) {
        bot.ink = Math.min(100, bot.ink + 36 * delta);
      }

      // If ink is low, head back to own team side to refill; otherwise roam compact arena
      if (bot.ink < 18) {
        const homeZ = bot.team === 'team_a' ? 20 : -20;
        const tx = (Math.random() - 0.5) * 12;
        bot.targetPos.set(tx, this.getSurfaceHeightAt(tx, homeZ), homeZ);
      } else if (bot.position.distanceTo(bot.targetPos) < 2.5 || Math.random() < 0.025) {
        const targetZ = (Math.random() - 0.5) * 40;
        const targetX = (Math.random() - 0.5) * 42;
        bot.targetPos.set(targetX, this.getSurfaceHeightAt(targetX, targetZ), targetZ);
      }

      const moveDir = new THREE.Vector3().subVectors(bot.targetPos, bot.position);
      moveDir.y = 0;
      if (moveDir.lengthSq() > 0.01) {
        moveDir.normalize();
        bot.position.x = THREE.MathUtils.clamp(bot.position.x + moveDir.x * 8.5 * delta, -24.5, 24.5);
        bot.position.z = THREE.MathUtils.clamp(bot.position.z + moveDir.z * 8.5 * delta, -24.5, 24.5);
        bot.rig.root.rotation.y = Math.atan2(moveDir.x, moveDir.z);
      }
      bot.position.y = this.getSurfaceHeightAt(bot.position.x, bot.position.z);
      bot.rig.root.position.copy(bot.position);

      // Spray paint from bot hose (~10/s)
      bot.attackCooldown -= delta;
      if (bot.attackCooldown <= 0 && bot.ink > 6.0) {
        bot.attackCooldown = 0.25 + Math.random() * 0.35;
        bot.ink = Math.max(0, bot.ink - 3.5);
        const shootDir = new THREE.Vector3(
          Math.sin(bot.rig.root.rotation.y),
          0.06,
          Math.cos(bot.rig.root.rotation.y)
        ).normalize();
        this.spawnInkDroplet(
          bot.position.clone().add(new THREE.Vector3(0, 1.25, 0)),
          shootDir,
          false,
          bot.team,
          26.0,
          0.1
        );
      }

      bot.rig.setInkBackpack(true, botHex, bot.ink / 100);
      bot.rig.updateAnimation(time, true, false, null, false);
    });

    this.broadcastState();
  }

  private endMatch() {
    this.matchStatus = 'match_ended';
    soundEngine.playFinishHorn();

    const percentA = (this.teamACellCount / this.totalPaintableCells) * 100;
    const percentB = (this.teamBCellCount / this.totalPaintableCells) * 100;

    let winnerTeam: SplashTeamId | 'tie' = 'tie';
    if (percentA > percentB) winnerTeam = 'team_a';
    else if (percentB > percentA) winnerTeam = 'team_b';

    if (!this.rewardAwarded) {
      this.rewardCoins = winnerTeam === this.playerTeam ? 35 : 20;
      this.rewardAwarded = true;
    }

    this.onChatMessage?.(
      'SPLASH ARENA',
      `🏆 FIM DE PARTIDA! ${
        winnerTeam === 'tie'
          ? 'Empate épico!'
          : winnerTeam === this.playerTeam
          ? 'Sua equipe VENCEU dominando a maior área!'
          : 'A equipe adversária dominou a maior área!'
      } (+${this.rewardCoins} BloxCoins)`,
      'vip'
    );

    this.broadcastState();
  }

  public getMatchState(): SplashMatchState {
    const total = this.totalPaintableCells || 1;
    const pA = Math.min(100, Math.max(0, (this.teamACellCount / total) * 100));
    const pB = Math.min(100, Math.max(0, (this.teamBCellCount / total) * 100));

    let winnerTeam: SplashTeamId | 'tie' | undefined = undefined;
    if (this.matchStatus === 'match_ended') {
      if (Math.abs(pA - pB) < 0.2) winnerTeam = 'tie';
      else winnerTeam = pA > pB ? 'team_a' : 'team_b';
    }

    const accuracy =
      this.playerShotsFired > 0
        ? Math.round((this.playerShotsHit / this.playerShotsFired) * 100)
        : 85;

    return {
      status: this.matchStatus,
      countdown: Math.max(0, Math.ceil(this.countdown)),
      timeRemaining: Math.max(0, this.timeRemaining),
      matchDuration: this.matchDuration,
      playerTeam: this.playerTeam,
      teamA: {
        id: 'team_a',
        name: this.activePreset.nameA,
        color: this.activePreset.colorA,
        numHex: this.activePreset.hexA,
        territoryPercent: Number(pA.toFixed(1)),
        kills: this.playerKills + this.bots.filter((b) => b.team === 'team_a').reduce((acc, b) => acc + b.kills, 0),
        score: Math.round(pA * 10),
        members: ['Você', ...this.bots.filter((b) => b.team === 'team_a').map((b) => b.name)],
      },
      teamB: {
        id: 'team_b',
        name: this.activePreset.nameB,
        color: this.activePreset.colorB,
        numHex: this.activePreset.hexB,
        territoryPercent: Number(pB.toFixed(1)),
        kills: this.bots.filter((b) => b.team === 'team_b').reduce((acc, b) => acc + b.kills, 0),
        score: Math.round(pB * 10),
        members: this.bots.filter((b) => b.team === 'team_b').map((b) => b.name),
      },
      playerInk: Math.round(this.playerInk),
      maxInk: this.maxInk,
      playerHealth: 100,
      maxHealth: 100,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      isPlayerEliminated: this.isPlayerEliminated,
      respawnCountdown: Math.max(0, Math.ceil(this.playerRespawnTimer)),
      isRefillingInk: this.isRefillingInk,
      winnerTeam,
      isPlayerWinner: winnerTeam === this.playerTeam,
      rewardCoins: this.rewardCoins,
      accuracyPercent: Math.min(100, accuracy),
    };
  }

  public restartMatch() {
    this.initTeamPreset();
    this.matchStatus = 'countdown';
    this.countdown = 3.0;
    this.timeRemaining = this.matchDuration;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerShotsFired = 0;
    this.playerShotsHit = 0;
    this.isPlayerEliminated = false;
    this.playerRespawnTimer = 0;
    this.playerInk = 100.0;
    this.rewardCoins = 0;
    this.rewardAwarded = false;

    this.projectiles.forEach((p) => {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.projectiles = [];

    const total = this.totalPaintableCells;
    this.cellState = new Array(total).fill(null);
    this.teamACellCount = 0;
    this.teamBCellCount = 0;
    const neutralColor = new THREE.Color(0x334155);
    for (let i = 0; i < total; i++) {
      this.paintInstancedMesh.setColorAt(i, neutralColor);
    }
    if (this.paintInstancedMesh.instanceColor) {
      this.paintInstancedMesh.instanceColor.needsUpdate = true;
    }

    this.paintSurfaceRadius(new THREE.Vector3(0, 0, 21), 8.5, 'team_a');
    this.paintSurfaceRadius(new THREE.Vector3(0, 0, -21), 8.5, 'team_b');

    let slotA = 0;
    let slotB = 0;
    this.bots.forEach((b) => {
      const slotIdx = b.team === 'team_a' ? slotA++ : slotB++;
      const botHex = b.team === 'team_a' ? this.activePreset.hexA : this.activePreset.hexB;
      b.health = b.maxHealth;
      b.ink = 100;
      b.isDead = false;
      b.respawnTimer = 0;
      b.kills = 0;
      b.deaths = 0;
      b.rig.root.visible = true;
      b.rig.setInkBackpack(true, botHex, 1.0);
      b.rig.setEquippedTool('paint_hose', botHex);
      b.position.copy(this.getBotSpawnPos(b.team, slotIdx));
      b.targetPos.copy(b.position);
      b.rig.root.position.copy(b.position);
    });

    this.broadcastState();
  }

  private broadcastState() {
    this.onMatchStateChange?.(this.getMatchState());
  }
}
