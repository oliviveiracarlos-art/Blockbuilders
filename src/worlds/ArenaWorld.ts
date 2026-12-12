import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import { AvatarConfig, ArenaMatchState, ArenaTeamId, ArenaTeamInfo } from '../types/game';
import { createRobloxStudTexture } from '../textures/proceduralTextures';

export interface ArenaBot {
  id: string;
  name: string;
  rig: CharacterRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  targetPos: THREE.Vector3;
  health: number;
  maxHealth: number;
  isDead: boolean;
  respawnTimer: number;
  attackCooldown: number;
  nameTag: THREE.Sprite;
  healthBar: THREE.Sprite;
  team: ArenaTeamId;
  kills: number;
  deaths: number;
}

export interface Projectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  lifetime: number;
  damage: number;
  color: string;
  ownerId: string;
  team: ArenaTeamId;
}

interface BaseZone {
  team: ArenaTeamId;
  name: string;
  center: THREE.Vector3;
  radius: number;
  colorHex: number;
  colorStr: string;
}

const ARENA_BASES: Record<ArenaTeamId, BaseZone> = {
  red: {
    team: 'red',
    name: 'Base Vermelha',
    center: new THREE.Vector3(-32, 0, -32),
    radius: 11.5,
    colorHex: 0xef4444,
    colorStr: '#ef4444',
  },
  blue: {
    team: 'blue',
    name: 'Base Azul',
    center: new THREE.Vector3(32, 0, -32),
    radius: 11.5,
    colorHex: 0x3b82f6,
    colorStr: '#3b82f6',
  },
  green: {
    team: 'green',
    name: 'Base Verde',
    center: new THREE.Vector3(-32, 0, 32),
    radius: 11.5,
    colorHex: 0x10b981,
    colorStr: '#10b981',
  },
  yellow: {
    team: 'yellow',
    name: 'Base Amarela',
    center: new THREE.Vector3(32, 0, 32),
    radius: 11.5,
    colorHex: 0xeab308,
    colorStr: '#eab308',
  },
};

export class ArenaWorld {
  public group: THREE.Group;
  public bots: ArenaBot[] = [];
  public projectiles: Projectile[] = [];
  public colliders: { box: THREE.Box3; type: 'solid' | 'hazard' }[] = [];

  // Match State Machine
  public matchStatus: 'countdown' | 'in_progress' | 'match_ended' = 'countdown';
  public countdown: number = 3.0;
  public readonly matchDuration: number = 180.0; // 3 minutes rule
  public timeRemaining: number = 180.0;
  public playerTeam: ArenaTeamId = 'blue';
  public playerKills: number = 0;
  public playerDeaths: number = 0;
  public isPlayerEliminated: boolean = false;
  public playerEnergy: number = 100.0;
  public readonly maxEnergy: number = 100.0;
  public isHealingInBase: boolean = false;
  public winnerTeam?: ArenaTeamId | 'tie';
  public winnerName?: string;
  public isPlayerWinner?: boolean;
  public rewardCoins: number = 0;
  public rewardAwarded: boolean = false;

  // Team Scores
  public teamScores: Record<ArenaTeamId, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
  };

  // Base Visual Rims
  private baseRings: { mesh: THREE.Mesh; team: ArenaTeamId }[] = [];

  // Callbacks
  public onBotKilled?: (botName: string) => void;
  public onBotChat?: (sender: string, text: string) => void;
  public onMatchStateChange?: (state: ArenaMatchState) => void;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ArenaWorld';
    this.buildArena();
    this.spawnFourTeams();
  }

  // ---------------------------------------------------------------------------
  // 1. ARENA BUILDER: 4 Distinct Bases with Unique Architecture & Colors
  // ---------------------------------------------------------------------------
  private buildArena() {
    const studTex = createRobloxStudTexture();

    // Main Arena Floor (88 x 88)
    const floorGeom = new THREE.BoxGeometry(88, 2, 88);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      map: studTex,
      roughness: 0.7,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.position.set(0, -1, 0);
    floor.receiveShadow = true;
    this.group.add(floor);
    this.colliders.push({ box: new THREE.Box3().setFromObject(floor), type: 'solid' });

    // Thick Solid Perimeter Boundaries (Height: 12)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      roughness: 0.5,
      metalness: 0.3,
    });
    const wallThick = 4.0;
    const wallHeight = 12.0;

    const wallsData = [
      { size: [88, wallHeight, wallThick], pos: [0, wallHeight / 2 - 1, -44] }, // North
      { size: [88, wallHeight, wallThick], pos: [0, wallHeight / 2 - 1, 44] },  // South
      { size: [wallThick, wallHeight, 88], pos: [-44, wallHeight / 2 - 1, 0] }, // West
      { size: [wallThick, wallHeight, 88], pos: [44, wallHeight / 2 - 1, 0] },  // East
    ];

    wallsData.forEach((w) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.size[0], w.size[1], w.size[2]),
        wallMat
      );
      mesh.position.set(w.pos[0], w.pos[1], w.pos[2]);
      this.group.add(mesh);
      this.colliders.push({ box: new THREE.Box3().setFromObject(mesh), type: 'solid' });
    });

    // Central Pillar / Gladiator Podium with Cover
    const centerGeom = new THREE.CylinderGeometry(8, 9, 3, 24);
    const centerMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.4 });
    const centerPodium = new THREE.Mesh(centerGeom, centerMat);
    centerPodium.position.set(0, 1.5, 0);
    this.group.add(centerPodium);
    this.colliders.push({ box: new THREE.Box3().setFromObject(centerPodium), type: 'solid' });

    // Center Obelisk with Golden Crest
    const obelisk = new THREE.Mesh(
      new THREE.BoxGeometry(3, 8, 3),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 })
    );
    obelisk.position.set(0, 7, 0);
    this.group.add(obelisk);
    this.colliders.push({ box: new THREE.Box3().setFromObject(obelisk), type: 'solid' });

    // BUILD THE FOUR TEAM BASES
    (Object.keys(ARENA_BASES) as ArenaTeamId[]).forEach((teamKey) => {
      const base = ARENA_BASES[teamKey];
      this.buildBasePavilion(base);
    });
  }

  private buildBasePavilion(base: BaseZone) {
    const { center, colorHex, team } = base;

    // Base Circular Elevated Platform
    const platGeom = new THREE.CylinderGeometry(base.radius - 1, base.radius, 1.2, 24);
    const platMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.3,
      metalness: 0.3,
    });
    const plat = new THREE.Mesh(platGeom, platMat);
    plat.position.set(center.x, 0.6, center.z);
    plat.receiveShadow = true;
    this.group.add(plat);
    this.colliders.push({ box: new THREE.Box3().setFromObject(plat), type: 'solid' });

    // Glowing Neon Energy Restoration Ring on Base Floor
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.8,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(base.radius - 1.2, base.radius - 0.2, 32),
      ringMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(center.x, 1.22, center.z);
    this.group.add(ring);
    this.baseRings.push({ mesh: ring, team });

    // Corner Architectural Columns (Team Accents)
    const colMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.4 });
    const colOffsets = [
      { x: -5, z: -5 },
      { x: 5, z: -5 },
      { x: -5, z: 5 },
      { x: 5, z: 5 },
    ];
    colOffsets.forEach((off) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.0, 1.6), colMat);
      col.position.set(center.x + off.x, 4.2, center.z + off.z);
      this.group.add(col);
      this.colliders.push({ box: new THREE.Box3().setFromObject(col), type: 'solid' });
    });

    // Central Energy Beacon (Emitting restorative light)
    const beaconMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 4, 16), beaconMat);
    beacon.position.set(center.x, 3.2, center.z);
    this.group.add(beacon);

    // Glowing team light
    const teamLight = new THREE.PointLight(colorHex, 2.5, 18);
    teamLight.position.set(center.x, 5.0, center.z);
    this.group.add(teamLight);
  }

  // ---------------------------------------------------------------------------
  // 2. TEAM STRUCTURE (Exactly 4 Teams of 4 Players = 16 Players Total)
  // ---------------------------------------------------------------------------
  private spawnFourTeams() {
    this.bots = [];

    const botRosters: Record<ArenaTeamId, string[]> = {
      red: ['GuerreiroRubro', 'FenixFlame', 'ValkiriaVermelha', 'TigreEscarlate'],
      blue: ['GladiadorAzul', 'EspadaDeSafira', 'SentinelaCeleste', 'FrostKnight'],
      green: ['GuardiaoEsmeralda', 'LoboVerde', 'CacadorFlorestal', 'ViperJade'],
      yellow: ['CavaleiroSolar', 'TrovaoDourado', 'PaladinoAureo', 'CometaAmarelo'],
    };

    // The human player takes 1 slot in playerTeam (Blue)
    // 3 Bots for player's team:
    const myTeamBots = botRosters[this.playerTeam].slice(0, 3);
    myTeamBots.forEach((name, idx) => {
      this.createBot(`bot_${this.playerTeam}_${idx}`, name, this.playerTeam, idx);
    });

    // 4 Bots for each of the other 3 teams:
    (Object.keys(ARENA_BASES) as ArenaTeamId[]).forEach((teamId) => {
      if (teamId !== this.playerTeam) {
        botRosters[teamId].forEach((name, idx) => {
          this.createBot(`bot_${teamId}_${idx}`, name, teamId, idx);
        });
      }
    });
  }

  private getSurfaceHeightAt(x: number, z: number): number {
    for (const key of Object.keys(ARENA_BASES) as ArenaTeamId[]) {
      const b = ARENA_BASES[key];
      if (Math.hypot(x - b.center.x, z - b.center.z) <= b.radius - 0.3) {
        return 1.2;
      }
    }
    if (Math.hypot(x, z) <= 8.8) {
      return 3.0;
    }
    return 0.0;
  }

  private getBotSpawnPos(team: ArenaTeamId, slotIdx: number): THREE.Vector3 {
    if (slotIdx === 0) {
      const forwardSpots: Record<ArenaTeamId, [number, number]> = {
        blue: [4.5, 10],
        red: [-10.5, -9],
        green: [-11.5, 6.5],
        yellow: [11.5, -8.5],
      };
      const [fx, fz] = forwardSpots[team];
      return new THREE.Vector3(fx, this.getSurfaceHeightAt(fx, fz), fz);
    }
    const base = ARENA_BASES[team];
    const spawnAngle = (slotIdx / 4) * Math.PI * 2;
    const spawnDist = 4.5;
    const sx = base.center.x + Math.cos(spawnAngle) * spawnDist;
    const sz = base.center.z + Math.sin(spawnAngle) * spawnDist;
    return new THREE.Vector3(sx, this.getSurfaceHeightAt(sx, sz), sz);
  }

  private createBot(id: string, name: string, team: ArenaTeamId, slotIdx: number) {
    const base = ARENA_BASES[team];
    const spawnPos = this.getBotSpawnPos(team, slotIdx);

    const officialChars = ['char1', 'char2', 'char3', 'char4', 'char5', 'char6', 'char7'] as const;
    const teamOffset = team === 'red' ? 0 : team === 'blue' ? 2 : team === 'green' ? 4 : 6;
    const officialId = officialChars[(slotIdx + teamOffset) % officialChars.length];
    const botCfg: AvatarConfig = {
      name,
      officialCharacterId: officialId,
      headColor: '#ffdbac',
      torsoColor: base.colorStr,
      leftArmColor: base.colorStr,
      rightArmColor: base.colorStr,
      leftLegColor: '#111217',
      rightLegColor: '#111217',
      hat: 'none',
      face: 'smile',
      accessory: 'sword_back',
      pet: 'none',
    };

    const rig = createCharacter(botCfg);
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
    ctx.fillStyle = base.colorStr;
    ctx.textAlign = 'center';
    ctx.fillText(name, 128, 40);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
    const nameTag = new THREE.Sprite(spriteMat);
    nameTag.position.set(0, 4.65, 0);
    nameTag.scale.set(3.5, 0.9, 1);
    rig.root.add(nameTag);

    // HealthBar Sprite
    const hpCanvas = document.createElement('canvas');
    hpCanvas.width = 128;
    hpCanvas.height = 16;
    const hpTexture = new THREE.CanvasTexture(hpCanvas);
    const hpSpriteMat = new THREE.SpriteMaterial({ map: hpTexture, depthTest: false });
    const healthBar = new THREE.Sprite(hpSpriteMat);
    healthBar.position.set(0, 4.20, 0);
    healthBar.scale.set(2.0, 0.25, 1);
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
      isDead: false,
      respawnTimer: 0,
      attackCooldown: 1.0 + Math.random() * 1.5,
      nameTag,
      healthBar,
      team,
      kills: 0,
      deaths: 0,
    });
  }

  public getPlayerSpawnPoint(): THREE.Vector3 {
    const base = ARENA_BASES[this.playerTeam];
    return base.center.clone().add(new THREE.Vector3(0, 1.5, 0));
  }

  // ---------------------------------------------------------------------------
  // 3. BASE ENERGY RESTORATION (Energy Bar Increases in Player's Own Base)
  // ---------------------------------------------------------------------------
  public checkBaseEnergyRestoration(pos: THREE.Vector3, team: ArenaTeamId): boolean {
    const base = ARENA_BASES[team];
    const dist = Math.hypot(pos.x - base.center.x, pos.z - base.center.z);
    return dist <= base.radius;
  }

  // ---------------------------------------------------------------------------
  // 4. COMBAT & ATTACKS (Opponent Eliminations: +1 Team Point, Server Confirmed)
  // ---------------------------------------------------------------------------
  public damageBot(bot: ArenaBot, amount: number) {
    if (bot.isDead) return;
    bot.health -= amount;
    if (bot.health <= 0) {
      bot.health = 0;
      bot.isDead = true;
      bot.deaths++;
      bot.respawnTimer = 3.0;
      bot.rig.root.visible = false;
      this.teamScores[this.playerTeam] = (this.teamScores[this.playerTeam] || 0) + 1;
      this.playerKills++;
      this.onBotKilled?.(bot.name);
      soundEngine.playOof();
    }
  }

  public shootProjectile(origin: THREE.Vector3, direction: THREE.Vector3, color: string = '#f43f5e', owner: string = 'player') {
    const geom = new THREE.SphereGeometry(0.35, 8, 8);
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(origin);
    this.group.add(mesh);
    this.projectiles.push({
      mesh,
      velocity: direction.clone().normalize().multiplyScalar(40),
      lifetime: 3.0,
      damage: 35,
      color,
      ownerId: owner,
      team: this.playerTeam,
    });
    soundEngine.playBlasterShoot();
  }

  public attackSword(origin: THREE.Vector3, forward: THREE.Vector3, isPlayer: boolean = true, team: ArenaTeamId = 'blue'): boolean {
    if (this.matchStatus !== 'in_progress') return false;

    soundEngine.playSwordSlash();
    let hitAny = false;

    // Check hit against bots
    this.bots.forEach((bot) => {
      if (!bot.isDead && bot.team !== team) {
        // Opponent bot
        const toBot = new THREE.Vector3().subVectors(bot.position, origin);
        const dist = toBot.length();
        toBot.normalize();
        const dot = forward.dot(toBot);

        if (dist < 4.2 && dot > 0.45) {
          bot.health -= 35;
          soundEngine.playOof();
          hitAny = true;

          // Knockback
          bot.position.addScaledVector(forward, 2.8);
          bot.rig.root.position.copy(bot.position);

          if (bot.health <= 0) {
            bot.isDead = true;
            bot.deaths++;
            bot.respawnTimer = 3.0; // 3s respawn
            bot.rig.root.visible = false;

            // +1 Team Score
            this.teamScores[team]++;
            if (isPlayer) {
              this.playerKills++;
              soundEngine.playCoin();
              this.onBotKilled?.(bot.name);
            }
          }
        }
      }
    });

    return hitAny;
  }

  // ---------------------------------------------------------------------------
  // 5. MAIN UPDATE LOOP
  // ---------------------------------------------------------------------------
  public update(delta: number, time: number, playerPos: THREE.Vector3, onDamagePlayer?: (amount: number) => void) {
    // Pulsing base rings
    this.baseRings.forEach((r) => {
      const pulse = 0.7 + Math.sin(time * 3 + (r.team === 'red' ? 0 : 1)) * 0.2;
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = pulse;
    });

    // 1. Countdown Phase
    if (this.matchStatus === 'countdown') {
      this.bots.forEach((bot) => {
        if (!bot.isDead) {
          bot.rig.updateAnimation(time, false, false, null, false);
        }
      });
      this.countdown -= delta;
      if (this.countdown <= 0) {
        this.matchStatus = 'in_progress';
        this.timeRemaining = this.matchDuration;
        this.countdown = 0;
        soundEngine.playSpeedCoil();
        this.onBotChat?.('BATTLE ARENA', '⚔️ A BATALHA DAS 4 EQUIPES COMEÇOU! Defenda sua base!');
      }
      this.emitStateChange();
      return;
    }

    // 2. Match Ended Phase
    if (this.matchStatus === 'match_ended') {
      return;
    }

    // 3. Match In Progress Phase (3 Minutes Countdown)
    this.timeRemaining -= delta;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.endMatch();
      return;
    }

    // Base Energy Restoration for Human Player
    this.isHealingInBase = this.checkBaseEnergyRestoration(playerPos, this.playerTeam);
    if (this.isHealingInBase && this.playerEnergy < this.maxEnergy) {
      this.playerEnergy = Math.min(this.maxEnergy, this.playerEnergy + 26.0 * delta);
    }

    // Update Bots (AI Combat, Base Restoration, Navigation)
    this.bots.forEach((bot) => {
      if (bot.isDead) {
        bot.respawnTimer -= delta;
        if (bot.respawnTimer <= 0) {
          bot.isDead = false;
          bot.health = bot.maxHealth;
          bot.rig.root.visible = true;
          const base = ARENA_BASES[bot.team];
          const rx = base.center.x + (Math.random() - 0.5) * 6;
          const rz = base.center.z + (Math.random() - 0.5) * 6;
          bot.position.set(rx, this.getSurfaceHeightAt(rx, rz), rz);
          bot.rig.root.position.copy(bot.position);
        }
        return;
      }

      // Bot Base Energy Restoration
      if (this.checkBaseEnergyRestoration(bot.position, bot.team)) {
        bot.health = Math.min(bot.maxHealth, bot.health + 24.0 * delta);
      }

      // AI Movement toward arena center or enemy bases
      if (bot.position.distanceTo(bot.targetPos) < 2.5 || Math.random() < 0.02) {
        let targetX = (Math.random() - 0.5) * 64;
        let targetZ = (Math.random() - 0.5) * 64;
        const distCenter = Math.hypot(targetX, targetZ);
        if (distCenter < 10.5) {
          const pushScale = 10.5 / Math.max(0.1, distCenter);
          targetX *= pushScale;
          targetZ *= pushScale;
        }
        bot.targetPos.set(targetX, this.getSurfaceHeightAt(targetX, targetZ), targetZ);
      }

      const moveDir = new THREE.Vector3().subVectors(bot.targetPos, bot.position);
      moveDir.y = 0;
      if (moveDir.lengthSq() > 0.001) {
        moveDir.normalize();
        bot.position.x += moveDir.x * 8.5 * delta;
        bot.position.z += moveDir.z * 8.5 * delta;
        bot.rig.root.rotation.y = Math.atan2(moveDir.x, moveDir.z);
      }
      const podiumDist = Math.hypot(bot.position.x, bot.position.z);
      if (podiumDist < 10.2) {
        const pushOut = 10.2 / Math.max(0.1, podiumDist);
        bot.position.x *= pushOut;
        bot.position.z *= pushOut;
      }
      bot.position.y = this.getSurfaceHeightAt(bot.position.x, bot.position.z);
      bot.rig.root.position.copy(bot.position);

      // Bot attacking player if nearby and enemy
      bot.attackCooldown -= delta;
      if (bot.attackCooldown <= 0 && bot.team !== this.playerTeam) {
        const distToPlayer = bot.position.distanceTo(playerPos);
        if (distToPlayer < 3.8) {
          bot.attackCooldown = 1.4;
          onDamagePlayer?.(20.0);
          soundEngine.playSwordSlash();
        }
      }

      bot.rig.updateAnimation(time, true, false, null, false);
    });

    this.emitStateChange();
  }

  private endMatch() {
    this.matchStatus = 'match_ended';
    soundEngine.playFinishHorn();

    // Determine winning team by score
    const scores = this.teamScores;
    const sorted = (Object.keys(scores) as ArenaTeamId[]).sort((a, b) => scores[b] - scores[a]);
    const topScore = scores[sorted[0]];
    const secondScore = scores[sorted[1]];

    if (topScore === secondScore) {
      this.winnerTeam = 'tie';
      this.winnerName = 'Empate';
      this.isPlayerWinner = false;
    } else {
      this.winnerTeam = sorted[0];
      this.winnerName = ARENA_BASES[sorted[0]].name;
      this.isPlayerWinner = sorted[0] === this.playerTeam;
    }

    if (!this.rewardAwarded) {
      this.rewardCoins = 20; // 20 coins reward for completing match
      this.rewardAwarded = true;
    }

    this.onBotChat?.(
      'BATTLE ARENA',
      `🏆 PARTIDA ENCERRADA! ${
        this.winnerTeam === 'tie'
          ? 'Empate de pontuação entre as equipes!'
          : `A ${this.winnerName} venceu a batalha!`
      } (+20 BloxCoins)`
    );

    this.emitStateChange();
  }

  public getMatchState(): ArenaMatchState {
    const teams: ArenaTeamInfo[] = (Object.keys(ARENA_BASES) as ArenaTeamId[]).map((teamId) => {
      const base = ARENA_BASES[teamId];
      const isPlayerTeam = teamId === this.playerTeam;
      const membersCount = 4;
      return {
        id: teamId,
        name: base.name,
        color: base.colorStr,
        hex: base.colorHex,
        score: this.teamScores[teamId],
        membersCount,
        isPlayerTeam,
      };
    });

    const leaderboard = [
      { name: 'Você (Player)', kills: this.playerKills, deaths: this.playerDeaths, isPlayer: true, team: this.playerTeam },
      ...this.bots.map((b) => ({ name: b.name, kills: b.kills, deaths: b.deaths, isPlayer: false, team: b.team })),
    ].sort((a, b) => b.kills - a.kills);

    return {
      status: this.matchStatus,
      countdown: Math.max(0, Math.ceil(this.countdown)),
      timeRemaining: Math.max(0, this.timeRemaining),
      matchDuration: this.matchDuration,
      playerTeam: this.playerTeam,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      playerScore: this.playerKills * 100 - this.playerDeaths * 30,
      playerEnergy: Math.round(this.playerEnergy),
      maxEnergy: this.maxEnergy,
      isHealingInBase: this.isHealingInBase,
      teams,
      isPlayerEliminated: this.isPlayerEliminated,
      winnerTeam: this.winnerTeam,
      winnerName: this.winnerName,
      isPlayerWinner: this.isPlayerWinner,
      rewardCoins: this.rewardCoins,
      leaderboard,
    };
  }

  public restartMatch() {
    this.matchStatus = 'countdown';
    this.countdown = 3.0;
    this.timeRemaining = this.matchDuration;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerEnergy = 100.0;
    this.isPlayerEliminated = false;
    this.winnerTeam = undefined;
    this.winnerName = undefined;
    this.isPlayerWinner = undefined;
    this.rewardCoins = 0;
    this.rewardAwarded = false;

    this.teamScores = {
      red: 0,
      blue: 0,
      green: 0,
      yellow: 0,
    };

    // Respawn bots in designated starting zones
    const teamCounters: Record<ArenaTeamId, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
    this.bots.forEach((bot) => {
      const slotIdx = teamCounters[bot.team]++;
      bot.isDead = false;
      bot.health = bot.maxHealth;
      bot.kills = 0;
      bot.deaths = 0;
      bot.rig.root.visible = true;

      bot.position.copy(this.getBotSpawnPos(bot.team, slotIdx));
      bot.targetPos.copy(bot.position);
      bot.velocity.set(0, 0, 0);
      bot.rig.root.position.copy(bot.position);
    });

    this.emitStateChange();
  }

  private emitStateChange() {
    this.onMatchStateChange?.(this.getMatchState());
  }
}
