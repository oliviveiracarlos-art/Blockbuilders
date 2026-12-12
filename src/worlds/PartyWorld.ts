import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { createCharacter, CharacterRig } from '../components/character/CharacterMesh';
import { AvatarConfig, OfficialCharacterId, PartyRaceState, PartyRunnerInfo } from '../types/game';
import { createRobloxStudTexture } from '../textures/proceduralTextures';

export interface PartyCollider {
  box: THREE.Box3;
  type: 'solid' | 'checkpoint' | 'finish' | 'hazard' | 'conveyor_fwd' | 'conveyor_rev' | 'bounce';
  checkpointIndex?: number;
  mesh?: THREE.Object3D;
  speed?: number;
}

export interface PartyBotRunner {
  id: string;
  name: string;
  rig: CharacterRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  targetZ: number;
  speedMultiplier: number;
  stumbleTimer: number;
  isDiving: boolean;
  diveTimer: number;
  isFinished: boolean;
  finishTime?: number;
  checkpointIndex: number;
  laneX: number;
  color: string;
  nameTag: THREE.Sprite;
  isEliminated: boolean;
}

interface RoundConfig {
  round: number;
  name: string;
  startingCount: number;
  eliminateCount: number;
  qualifyCount: number;
  timeLimit: number;
  difficultyMultiplier: number;
}

const ROUND_CONFIGS: RoundConfig[] = [
  {
    round: 1,
    name: 'Fase 1: Sky Islands',
    startingCount: 11,
    eliminateCount: 2,
    qualifyCount: 9,
    timeLimit: 60,
    difficultyMultiplier: 1.0,
  },
  {
    round: 2,
    name: 'Fase 2: Fábrica Industrial',
    startingCount: 9,
    eliminateCount: 3,
    qualifyCount: 6,
    timeLimit: 55,
    difficultyMultiplier: 1.28,
  },
  {
    round: 3,
    name: 'Fase 3: Lava Canyon',
    startingCount: 6,
    eliminateCount: 4,
    qualifyCount: 2,
    timeLimit: 50,
    difficultyMultiplier: 1.5,
  },
  {
    round: 4,
    name: 'Fase 4: Cyber Sprint Final',
    startingCount: 2,
    eliminateCount: 1,
    qualifyCount: 1,
    timeLimit: 45,
    difficultyMultiplier: 1.75,
  },
];

export class PartyWorld {
  public group: THREE.Group;
  public colliders: PartyCollider[] = [];
  public checkpoints: THREE.Vector3[] = [];
  public bots: PartyBotRunner[] = [];

  // Moving / Dynamic Obstacles
  private doors: {
    mesh: THREE.Mesh;
    pivot: THREE.Group;
    isOpen: boolean;
    isReal: boolean;
    openAngle: number;
  }[] = [];

  private pendulums: {
    group: THREE.Group;
    bobMesh: THREE.Mesh;
    speed: number;
    phase: number;
    armLength: number;
    lastAngle: number;
    bobWorldPos: THREE.Vector3;
    bobVelX: number;
  }[] = [];

  private windTurbines: {
    group: THREE.Group;
    rotor: THREE.Group;
    box: THREE.Box3;
    windForce: number;
  }[] = [];

  private spinningLogs: {
    mesh: THREE.Mesh;
    speed: number;
    radius: number;
    box: THREE.Box3;
  }[] = [];

  private movingPlatforms: {
    mesh: THREE.Mesh;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    speed: number;
    phase: number;
    prevPos: THREE.Vector3;
    velocity: THREE.Vector3;
  }[] = [];

  private trapdoorTiles: {
    mesh: THREE.Mesh;
    isTrap: boolean;
    state: 'intact' | 'shaking' | 'dropped';
    timer: number;
    origY: number;
    box: THREE.Box3;
  }[] = [];

  private conveyorMeshes: {
    mesh: THREE.Mesh;
    texture: THREE.CanvasTexture;
    direction: number; // 1 = fwd, -1 = rev
    speed: number;
  }[] = [];

  // Finish Celebrations & Confetti
  private confettiParticles: THREE.Points | null = null;
  private confettiVelocities: Float32Array | null = null;
  private isCelebrating: boolean = false;
  private celebrationTimer: number = 0;

  // Tournament & Round Management
  public currentRound: number = 1;
  public totalRounds: number = 4;
  public roundTimeLimit: number = 60;
  public timeRemaining: number = 60;
  public toEliminateCount: number = 2;
  public maxQualified: number = 9;
  public raceTime: number = 0;
  public isRacing: boolean = false;
  public isPlayerFinished: boolean = false;
  public isPlayerQualified: boolean = false;
  public isPlayerEliminated: boolean = false;
  public playerFinishRank: number = 0;
  public qualifiedRunners: { name: string; time: number; isPlayer: boolean; rank: number }[] = [];
  public eliminatedRunners: string[] = [];
  public countdown: number = 3;
  private countdownTimer: number = 0;
  public activePlayerCheckpoint: number = 0;
  public roundTransitionCountdown: number = 0;
  public roundStatus: 'countdown' | 'racing' | 'round_over' | 'tournament_won' | 'eliminated' = 'countdown';
  public difficultyMultiplier: number = 1.0;

  // Callbacks
  public onRaceUpdate?: (state: PartyRaceState) => void;
  public onCheckpointReached?: (index: number) => void;
  public onPlayerQualified?: (rank: number, time: number) => void;
  public onPlayerTournamentWon?: (time: number) => void;
  public onPlayerEliminated?: (round: number) => void;
  public onRoundTransition?: (nextRound: number) => void;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'PartyWorld';
    this.buildTrack();
    this.spawnBotRunners();
    this.applyRoundConfig(1);
  }

  // ---------------------------------------------------------------------------
  // BUILD TRACK & OBSTACLES
  // ---------------------------------------------------------------------------
  private buildTrack() {
    const studTex = createRobloxStudTexture();

    const makeMat = (color: number, roughness = 0.35, metalness = 0.1) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
      });

    // 1. STARTING PLATFORM (z: +14 down to -2, width: 26)
    const startGeom = new THREE.BoxGeometry(26, 2, 16);
    const startMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      map: studTex,
      roughness: 0.5,
    });
    const startPlat = new THREE.Mesh(startGeom, startMat);
    startPlat.position.set(0, -1, 6);
    startPlat.receiveShadow = true;
    this.group.add(startPlat);
    this.colliders.push({ box: new THREE.Box3().setFromObject(startPlat), type: 'solid' });

    // Starting Checkpoint 0
    this.checkpoints.push(new THREE.Vector3(0, 0.5, 8));

    // Giant Start Inflatable Archway
    this.buildInflatableArch(new THREE.Vector3(0, 0, 12), 'LARGADA', 0x22c55e);

    // Starting Launch Barrier (Puffs open when countdown hits 0)
    const barrierGeom = new THREE.BoxGeometry(26, 3, 0.6);
    const barrierMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.5,
      roughness: 0.1,
    });
    const startBarrier = new THREE.Mesh(barrierGeom, barrierMat);
    startBarrier.position.set(0, 1.5, 0);
    startBarrier.name = 'StartBarrier';
    this.group.add(startBarrier);

    // Side safety railings for start
    this.buildSafetyRails(-13, 13, 14, -2, 0);

    // -------------------------------------------------------------------------
    // SECTION 1: AS PORTAS MALUCAS (Crazy Doors) (z: -4 to -44)
    // -------------------------------------------------------------------------
    const s1Floor = new THREE.Mesh(
      new THREE.BoxGeometry(24, 2, 42),
      makeMat(0x0284c7, 0.4)
    );
    s1Floor.position.set(0, -1, -23);
    s1Floor.receiveShadow = true;
    this.group.add(s1Floor);
    this.colliders.push({ box: new THREE.Box3().setFromObject(s1Floor), type: 'solid' });
    this.buildSafetyRails(-12, 12, -2, -44, 0);

    // 3 Rows of 3 Doors
    const doorRowsZ = [-14, -26, -38];
    doorRowsZ.forEach((rowZ, rowIdx) => {
      const realDoorIndex = (rowIdx + 1) % 3;
      const doorWidth = 7.2;

      [-7.5, 0, 7.5].forEach((doorX, doorIdx) => {
        const isReal = doorIdx === realDoorIndex || (rowIdx === 0 && doorIdx === 0);

        // Frame
        const frameMat = makeMat(0x334155, 0.3);
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.5, 0.6), frameMat);
        frameL.position.set(doorX - doorWidth / 2, 2.2, rowZ);
        const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.5, 0.6), frameMat);
        frameR.position.set(doorX + doorWidth / 2, 2.2, rowZ);
        const frameTop = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 0.5, 0.6, 0.6), frameMat);
        frameTop.position.set(doorX, 4.2, rowZ);
        this.group.add(frameL, frameR, frameTop);

        // Door panel
        const doorPivot = new THREE.Group();
        doorPivot.position.set(doorX - doorWidth / 2 + 0.2, 0, rowZ);

        const doorColor = isReal ? 0xec4899 : 0xef4444;
        const doorMat = makeMat(doorColor, 0.3);
        const doorGeom = new THREE.BoxGeometry(doorWidth - 0.5, 3.8, 0.4);
        doorGeom.translate((doorWidth - 0.5) / 2, 1.9, 0); // pivot at left hinge
        const doorMesh = new THREE.Mesh(doorGeom, doorMat);
        doorMesh.castShadow = true;
        doorPivot.add(doorMesh);
        this.group.add(doorPivot);

        this.doors.push({
          mesh: doorMesh,
          pivot: doorPivot,
          isOpen: false,
          isReal,
          openAngle: 0,
        });

        // Collider: If fake, solid wall!
        const doorBox = new THREE.Box3(
          new THREE.Vector3(doorX - doorWidth / 2, 0, rowZ - 0.4),
          new THREE.Vector3(doorX + doorWidth / 2, 4.2, rowZ + 0.4)
        );
        this.colliders.push({
          box: doorBox,
          type: 'solid',
          mesh: doorPivot,
        });
      });
    });

    // Checkpoint 1 (z: -48)
    this.createCheckpointArch(new THREE.Vector3(0, 0, -48), 1);

    // -------------------------------------------------------------------------
    // SECTION 2: PÊNDULOS GIGANTES (Giant Swinging Pendulums) (z: -52 to -94)
    // -------------------------------------------------------------------------
    const s2Floor = new THREE.Mesh(
      new THREE.BoxGeometry(18, 2, 44),
      makeMat(0xf59e0b, 0.4)
    );
    s2Floor.position.set(0, -1, -73);
    s2Floor.receiveShadow = true;
    this.group.add(s2Floor);
    this.colliders.push({ box: new THREE.Box3().setFromObject(s2Floor), type: 'solid' });
    this.buildSafetyRails(-9, 9, -51, -95, 0);

    // 4 Swinging Pendulums overhead with active dynamic physics
    const pendulumZ = [-58, -68, -78, -88];
    pendulumZ.forEach((pz, idx) => {
      const gantryHeight = 12;
      const gantryMat = makeMat(0x1e293b, 0.4);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(22, 1, 1.5), gantryMat);
      bridge.position.set(0, gantryHeight, pz);
      const postL = new THREE.Mesh(new THREE.BoxGeometry(1, gantryHeight, 1.5), gantryMat);
      postL.position.set(-10, gantryHeight / 2, pz);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(1, gantryHeight, 1.5), gantryMat);
      postR.position.set(10, gantryHeight / 2, pz);
      this.group.add(bridge, postL, postR);

      // Pendulum Arm & Bob
      const penGroup = new THREE.Group();
      penGroup.position.set(0, gantryHeight, pz);

      const armMat = makeMat(0x475569, 0.2, 0.8);
      const armLength = 9.8;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, armLength, 12), armMat);
      arm.position.y = -armLength / 2;
      penGroup.add(arm);

      // Giant Glowing Wrecking Bob / Hammer with tuned radius
      const bobMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0xef4444 : 0xa855f7,
        emissive: idx % 2 === 0 ? 0xdc2626 : 0x9333ea,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      });
      const bob = new THREE.Mesh(new THREE.SphereGeometry(1.85, 20, 20), bobMat);
      bob.position.y = -armLength;
      bob.castShadow = true;
      penGroup.add(bob);

      this.group.add(penGroup);
      this.pendulums.push({
        group: penGroup,
        bobMesh: bob,
        speed: 2.3 + idx * 0.25,
        phase: idx * 1.35,
        armLength,
        lastAngle: 0,
        bobWorldPos: new THREE.Vector3(),
        bobVelX: 0,
      });
    });

    // Checkpoint 2 (z: -98)
    this.createCheckpointArch(new THREE.Vector3(0, 0, -98), 2);

    // -------------------------------------------------------------------------
    // SECTION 3: ESTEIRAS ROLANTES & VENTILADORES (z: -102 to -144)
    // -------------------------------------------------------------------------
    // Left lane: Speed Boost Conveyor (+14.0 speed boost)
    const boostCanvas = this.createConveyorCanvas('boost');
    const boostTex = new THREE.CanvasTexture(boostCanvas);
    boostTex.wrapS = THREE.RepeatWrapping;
    boostTex.wrapT = THREE.RepeatWrapping;
    boostTex.repeat.set(2, 12);

    const boostFloor = new THREE.Mesh(
      new THREE.BoxGeometry(9, 2, 42),
      new THREE.MeshStandardMaterial({ map: boostTex, roughness: 0.3 })
    );
    boostFloor.position.set(-4.8, -1, -123);
    boostFloor.receiveShadow = true;
    this.group.add(boostFloor);
    this.colliders.push({
      box: new THREE.Box3().setFromObject(boostFloor),
      type: 'conveyor_fwd',
      speed: 14.0,
      mesh: boostFloor,
    });
    this.conveyorMeshes.push({ mesh: boostFloor, texture: boostTex, direction: 1, speed: 14.0 });

    // Right lane: Reverse Treadmill Conveyor (-9.5 speed resistance)
    const revCanvas = this.createConveyorCanvas('reverse');
    const revTex = new THREE.CanvasTexture(revCanvas);
    revTex.wrapS = THREE.RepeatWrapping;
    revTex.wrapT = THREE.RepeatWrapping;
    revTex.repeat.set(2, 12);

    const revFloor = new THREE.Mesh(
      new THREE.BoxGeometry(9, 2, 42),
      new THREE.MeshStandardMaterial({ map: revTex, roughness: 0.3 })
    );
    revFloor.position.set(4.8, -1, -123);
    revFloor.receiveShadow = true;
    this.group.add(revFloor);
    this.colliders.push({
      box: new THREE.Box3().setFromObject(revFloor),
      type: 'conveyor_rev',
      speed: -9.5,
      mesh: revFloor,
    });
    this.conveyorMeshes.push({ mesh: revFloor, texture: revTex, direction: -1, speed: -9.5 });

    // Center divider strip
    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 2.2, 42),
      makeMat(0x0f172a, 0.4)
    );
    divider.position.set(0, -0.9, -123);
    this.group.add(divider);
    this.colliders.push({ box: new THREE.Box3().setFromObject(divider), type: 'solid' });

    // 3 Giant Wind Turbines mounted on the Left Wall blowing across to +X
    [-112, -124, -136].forEach((tz) => {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(-10.5, 2.5, tz);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.5, 0.3, 12, 24),
        makeMat(0x334155, 0.3, 0.7)
      );
      ring.rotation.y = Math.PI / 2;
      fanGroup.add(ring);

      const rotor = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 2.2, 0.5),
          makeMat(0x06b6d4, 0.2, 0.5)
        );
        blade.position.y = 1.1;
        blade.rotation.x = (b * Math.PI) / 2;
        rotor.add(blade);
      }
      rotor.rotation.y = Math.PI / 2;
      fanGroup.add(rotor);

      this.group.add(fanGroup);
      this.windTurbines.push({
        group: fanGroup,
        rotor,
        box: new THREE.Box3(
          new THREE.Vector3(-10, 0, tz - 4.5),
          new THREE.Vector3(9.5, 6, tz + 4.5)
        ),
        windForce: 15.0,
      });
    });

    // Checkpoint 3 (z: -148)
    this.createCheckpointArch(new THREE.Vector3(0, 0, -148), 3);

    // -------------------------------------------------------------------------
    // SECTION 4: ROLOS GIRATÓRIOS & PLATAFORMAS MÓVEIS (z: -152 to -192)
    // -------------------------------------------------------------------------
    const s4BaseL = new THREE.Mesh(new THREE.BoxGeometry(16, 2, 6), makeMat(0x6366f1, 0.4));
    s4BaseL.position.set(0, -1, -153);
    this.group.add(s4BaseL);
    this.colliders.push({ box: new THREE.Box3().setFromObject(s4BaseL), type: 'solid' });

    // Moving Platform 1 (oscillates Left-Right) with Kinematic Attachment
    const plat1 = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.2, 7.5), makeMat(0xec4899, 0.3));
    plat1.position.set(-4, -0.6, -162);
    plat1.castShadow = true;
    this.group.add(plat1);
    this.movingPlatforms.push({
      mesh: plat1,
      startPos: new THREE.Vector3(-6.2, -0.6, -162),
      endPos: new THREE.Vector3(6.2, -0.6, -162),
      speed: 1.85,
      phase: 0,
      prevPos: new THREE.Vector3(-4, -0.6, -162),
      velocity: new THREE.Vector3(),
    });

    // Rotating Neon Log / Cylinder with Tangential Physics
    const logRadius = 1.5;
    const log1Geom = new THREE.CylinderGeometry(logRadius, logRadius, 16, 16);
    log1Geom.rotateZ(Math.PI / 2);
    const log1 = new THREE.Mesh(
      log1Geom,
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.5,
        roughness: 0.3,
      })
    );
    log1.position.set(0, 0.2, -172);
    this.group.add(log1);
    this.spinningLogs.push({
      mesh: log1,
      speed: 2.6,
      radius: logRadius,
      box: new THREE.Box3().setFromObject(log1),
    });

    // Moving Platform 2
    const plat2 = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.2, 7.5), makeMat(0x8b5cf6, 0.3));
    plat2.position.set(4, -0.6, -182);
    plat2.castShadow = true;
    this.group.add(plat2);
    this.movingPlatforms.push({
      mesh: plat2,
      startPos: new THREE.Vector3(6.2, -0.6, -182),
      endPos: new THREE.Vector3(-6.2, -0.6, -182),
      speed: 2.1,
      phase: 1.5,
      prevPos: new THREE.Vector3(4, -0.6, -182),
      velocity: new THREE.Vector3(),
    });

    // Landing base
    const s4BaseR = new THREE.Mesh(new THREE.BoxGeometry(16, 2, 6), makeMat(0x6366f1, 0.4));
    s4BaseR.position.set(0, -1, -190);
    this.group.add(s4BaseR);
    this.colliders.push({ box: new THREE.Box3().setFromObject(s4BaseR), type: 'solid' });

    // Checkpoint 4 (z: -193)
    this.createCheckpointArch(new THREE.Vector3(0, 0, -193), 4);

    // -------------------------------------------------------------------------
    // SECTION 5: PISOS FALSOS / ALÇAPÕES (Trapdoor Tiles) (z: -196 to -218)
    // -------------------------------------------------------------------------
    const s5Frame = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1, 24),
      makeMat(0x1e293b, 0.8)
    );
    s5Frame.position.set(0, -2, -207);
    this.group.add(s5Frame);

    const tileColsX = [-4.8, 0, 4.8];
    const tileRowsZ = [-199, -204, -209, -214];

    tileRowsZ.forEach((rz, rowIdx) => {
      const safeColIndex = (rowIdx * 2 + 1) % 3;

      tileColsX.forEach((cx, colIdx) => {
        const isTrap = colIdx !== safeColIndex;
        const tileGeom = new THREE.BoxGeometry(4.4, 0.8, 4.4);
        const tileMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.3,
        });
        const tileMesh = new THREE.Mesh(tileGeom, tileMat);
        tileMesh.position.set(cx, 0, rz);
        tileMesh.castShadow = true;
        tileMesh.receiveShadow = true;
        this.group.add(tileMesh);

        this.trapdoorTiles.push({
          mesh: tileMesh,
          isTrap,
          state: 'intact',
          timer: 0,
          origY: 0,
          box: new THREE.Box3().setFromObject(tileMesh),
        });
      });
    });

    // -------------------------------------------------------------------------
    // SECTION 6: RAMPA DE LODO & GRANDE LINHA DE CHEGADA (z: -220 to -258)
    // -------------------------------------------------------------------------
    const rampGeom = new THREE.BoxGeometry(18, 1.5, 20);
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.2,
      map: studTex,
    });
    const ramp = new THREE.Mesh(rampGeom, rampMat);
    ramp.position.set(0, 1.5, -228);
    ramp.rotation.x = 0.22;
    this.group.add(ramp);
    this.colliders.push({ box: new THREE.Box3().setFromObject(ramp), type: 'solid' });

    // Grand Finish Platform & Crown Podium (z: -247, y: 3.5)
    const finishPlat = new THREE.Mesh(
      new THREE.BoxGeometry(24, 2, 18),
      makeMat(0xfacc15, 0.3, 0.6)
    );
    finishPlat.position.set(0, 2.5, -247);
    finishPlat.receiveShadow = true;
    this.group.add(finishPlat);
    this.colliders.push({ box: new THREE.Box3().setFromObject(finishPlat), type: 'solid' });

    this.checkpoints.push(new THREE.Vector3(0, 4.0, -247));
    this.colliders.push({
      box: new THREE.Box3(
        new THREE.Vector3(-10, 3, -244),
        new THREE.Vector3(10, 10, -242)
      ),
      type: 'finish',
    });

    this.buildFinishArch(new THREE.Vector3(0, 3.5, -242));

    // Podium Pillars
    const pod1 = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 2.4, 16), makeMat(0xf59e0b, 0.2, 0.8));
    pod1.position.set(0, 4.7, -252);
    const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 1.6, 16), makeMat(0x94a3b8, 0.2, 0.8));
    pod2.position.set(-3.5, 4.3, -252);
    const pod3 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 1.0, 16), makeMat(0xb45309, 0.2, 0.8));
    pod3.position.set(3.5, 4.0, -252);
    this.group.add(pod1, pod2, pod3);

    this.initConfetti();
  }

  // ---------------------------------------------------------------------------
  // ARCHWAYS & VISUAL TOUCHES
  // ---------------------------------------------------------------------------
  private buildInflatableArch(pos: THREE.Vector3, text: string, colorHex: number) {
    const archGroup = new THREE.Group();
    archGroup.position.copy(pos);

    const archMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.3,
    });

    const postL = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 8, 16), archMat);
    postL.position.set(-11, 4, 0);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 8, 16), archMat);
    postR.position.set(11, 4, 0);
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 24, 16), archMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 8, 0);

    archGroup.add(postL, postR, topBar);
    this.group.add(archGroup);
  }

  private createCheckpointArch(pos: THREE.Vector3, stageIndex: number) {
    this.checkpoints.push(pos.clone().add(new THREE.Vector3(0, 1.2, 0)));

    const archMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3 });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6, 0.8), archMat);
    postL.position.set(pos.x - 7, pos.y + 3, pos.z);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6, 0.8), archMat);
    postR.position.set(pos.x + 7, pos.y + 3, pos.z);
    const top = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 0.8), archMat);
    top.position.set(pos.x, pos.y + 6, pos.z);

    this.group.add(postL, postR, top);

    this.colliders.push({
      box: new THREE.Box3(
        new THREE.Vector3(pos.x - 7, pos.y, pos.z - 1.5),
        new THREE.Vector3(pos.x + 7, pos.y + 6, pos.z + 1.5)
      ),
      type: 'checkpoint',
      checkpointIndex: stageIndex,
    });
  }

  private buildFinishArch(pos: THREE.Vector3) {
    const arch = new THREE.Group();
    arch.position.copy(pos);

    const archMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.8,
      roughness: 0.15,
    });

    const postL = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 9, 16), archMat);
    postL.position.set(-10, 4.5, 0);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 9, 16), archMat);
    postR.position.set(10, 4.5, 0);

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(22, 2.2, 0.6),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.3,
      })
    );
    banner.position.set(0, 9, 0);

    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.9,
      roughness: 0.1,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.4,
    });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.4, 1.2, 8, 1, true), crownMat);
    crown.position.set(0, 11.5, 0);
    crown.name = 'FinishCrown';

    arch.add(postL, postR, banner, crown);
    this.group.add(arch);
  }

  private buildSafetyRails(x1: number, x2: number, z1: number, z2: number, y: number) {
    const railMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
    const length = Math.abs(z2 - z1);
    const midZ = (z1 + z2) / 2;

    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, length), railMat);
    railL.position.set(x1, y + 0.9, midZ);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, length), railMat);
    railR.position.set(x2, y + 0.9, midZ);

    this.group.add(railL, railR);
    this.colliders.push(
      { box: new THREE.Box3().setFromObject(railL), type: 'solid' },
      { box: new THREE.Box3().setFromObject(railR), type: 'solid' }
    );
  }

  private createConveyorCanvas(type: 'boost' | 'reverse'): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = type === 'boost' ? '#065f46' : '#991b1b';
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = type === 'boost' ? '#34d399' : '#f87171';
    ctx.beginPath();
    if (type === 'boost') {
      ctx.moveTo(64, 20);
      ctx.lineTo(110, 70);
      ctx.lineTo(84, 70);
      ctx.lineTo(84, 110);
      ctx.lineTo(44, 110);
      ctx.lineTo(44, 70);
      ctx.lineTo(18, 70);
    } else {
      ctx.moveTo(64, 108);
      ctx.lineTo(110, 58);
      ctx.lineTo(84, 58);
      ctx.lineTo(84, 18);
      ctx.lineTo(44, 18);
      ctx.lineTo(44, 58);
      ctx.lineTo(18, 58);
    }
    ctx.closePath();
    ctx.fill();

    return canvas;
  }

  // ---------------------------------------------------------------------------
  // BOT RUNNERS SETUP
  // ---------------------------------------------------------------------------
  private spawnBotRunners() {
    const botTemplates: {
      name: string;
      color: string;
      hat: AvatarConfig['hat'];
      face: AvatarConfig['face'];
    }[] = [
      { name: 'Capitão_Pipoca', color: '#ef4444', hat: 'cap', face: 'smile' },
      { name: 'Rex_Voxel', color: '#10b981', hat: 'antlers', face: 'beast' },
      { name: 'Ninja_Veloz', color: '#09090b', hat: 'samurai', face: 'ninja' },
      { name: 'Pinguim_Pro', color: '#06b6d4', hat: 'fedora', face: 'chill' },
      { name: 'Dino_Saltador', color: '#84cc16', hat: 'none', face: 'wink' },
      { name: 'Banana_Boy', color: '#facc15', hat: 'cap', face: 'smile' },
      { name: 'Tigre_Turbo', color: '#f97316', hat: 'dominus', face: 'beast' },
      { name: 'Robô_Stumble', color: '#64748b', hat: 'valkyrie', face: 'chill' },
      { name: 'Mestre_Bloco', color: '#8b5cf6', hat: 'tophat', face: 'ninja' },
      { name: 'Estrela_Gamer', color: '#ec4899', hat: 'fedora', face: 'wink' },
    ];

    const officialChars: OfficialCharacterId[] = ['char1', 'char2', 'char3', 'char4', 'char5', 'char6', 'char7'];
    botTemplates.forEach((t, i) => {
      const charId = officialChars[i % officialChars.length];
      const config: AvatarConfig = {
        name: t.name,
        officialCharacterId: charId,
        headColor: '#ffdbac',
        torsoColor: '#141418',
        leftArmColor: '#141418',
        rightArmColor: '#141418',
        leftLegColor: '#111217',
        rightLegColor: '#111217',
        hat: 'none',
        face: t.face,
        accessory: 'none',
        pet: 'none',
      };

      const rig = createCharacter(config);
      const laneX = ((i % 5) - 2) * 4.2;
      const startZ = 9 - Math.floor(i / 5) * 4.5;
      rig.root.position.set(laneX, 0, startZ);
      this.group.add(rig.root);

      const nameTag = this.createNameTag(t.name);
      nameTag.position.set(0, 4.8, 0);
      rig.root.add(nameTag);

      this.bots.push({
        id: `bot_party_${i}`,
        name: t.name,
        rig,
        position: new THREE.Vector3(laneX, 0, startZ),
        velocity: new THREE.Vector3(0, 0, 0),
        targetZ: -248,
        speedMultiplier: 0.88 + Math.random() * 0.22,
        stumbleTimer: 0,
        isDiving: false,
        diveTimer: 0,
        isFinished: false,
        checkpointIndex: 0,
        laneX,
        color: t.color,
        nameTag,
        isEliminated: false,
      });
    });
  }

  private createNameTag(name: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.roundRect(10, 10, 236, 44, 12);
    ctx.fill();

    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(2.4, 0.6, 1);
    return sprite;
  }

  // ---------------------------------------------------------------------------
  // TOURNAMENT ROUND PROGRESSION LOGIC
  // ---------------------------------------------------------------------------
  public applyRoundConfig(roundNumber: number) {
    const config = ROUND_CONFIGS.find((r) => r.round === roundNumber) || ROUND_CONFIGS[0];
    this.currentRound = config.round;
    this.roundTimeLimit = config.timeLimit;
    this.timeRemaining = config.timeLimit;
    this.toEliminateCount = config.eliminateCount;
    this.maxQualified = config.qualifyCount;
    this.difficultyMultiplier = config.difficultyMultiplier;

    this.raceTime = 0;
    this.isRacing = false;
    this.isPlayerFinished = false;
    this.isPlayerQualified = false;
    this.isPlayerEliminated = false;
    this.playerFinishRank = 0;
    this.qualifiedRunners = [];
    this.countdown = 3;
    this.countdownTimer = 0;
    this.activePlayerCheckpoint = 0;
    this.roundTransitionCountdown = 0;
    this.roundStatus = 'countdown';

    // Reset barriers and obstacles
    const bar = this.group.getObjectByName('StartBarrier');
    if (bar) bar.position.y = 1.5;

    this.doors.forEach((d) => {
      d.isOpen = false;
      d.openAngle = 0;
      d.pivot.rotation.y = 0;
    });

    this.trapdoorTiles.forEach((t) => {
      t.state = 'intact';
      t.mesh.position.y = t.origY;
      (t.mesh.material as THREE.MeshStandardMaterial).color.set(0x38bdf8);
    });

    // Reset survivor bots
    const survivorBots = this.bots.filter((b) => !b.isEliminated);
    survivorBots.forEach((b, i) => {
      b.laneX = ((i % 5) - 2) * 4.2;
      const startZ = 9 - Math.floor(i / 5) * 4.5;
      b.position.set(b.laneX, 0, startZ);
      b.velocity.set(0, 0, 0);
      b.stumbleTimer = 0;
      b.isDiving = false;
      b.isFinished = false;
      b.finishTime = undefined;
      b.checkpointIndex = 0;
      b.rig.root.position.copy(b.position);
      b.rig.root.visible = true;
    });

    // Hide eliminated bots completely
    this.bots.filter((b) => b.isEliminated).forEach((b) => {
      b.rig.root.visible = false;
    });
  }

  public advanceToNextRound() {
    if (this.currentRound < this.totalRounds) {
      const nextRound = this.currentRound + 1;
      this.applyRoundConfig(nextRound);
      this.onRoundTransition?.(nextRound);
    }
  }

  public resetRace() {
    this.applyRoundConfig(this.currentRound);
  }

  public resetTournament() {
    this.bots.forEach((b) => {
      b.isEliminated = false;
      b.rig.root.visible = true;
    });
    this.eliminatedRunners = [];
    this.applyRoundConfig(1);
  }

  public getSafeCheckpoint(index: number): THREE.Vector3 {
    if (index >= 0 && index < this.checkpoints.length) {
      const cp = this.checkpoints[index];
      if (cp && isFinite(cp.x) && isFinite(cp.y) && isFinite(cp.z) && cp.y >= 0) {
        return cp.clone();
      }
    }
    return this.getSafeStageSpawn();
  }

  public getSafeStageSpawn(): THREE.Vector3 {
    return new THREE.Vector3(0, 1.5, 8);
  }

  // ---------------------------------------------------------------------------
  // CONFETTI SYSTEM
  // ---------------------------------------------------------------------------
  private initConfetti() {
    const count = 300;
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.confettiVelocities = new Float32Array(count * 3);

    const palette = [
      new THREE.Color(0xfacc15),
      new THREE.Color(0xef4444),
      new THREE.Color(0x3b82f6),
      new THREE.Color(0x10b981),
      new THREE.Color(0xa855f7),
      new THREE.Color(0xec4899),
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = 4 + Math.random() * 10;
      positions[i * 3 + 2] = -246 + (Math.random() - 0.5) * 16;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      this.confettiVelocities[i * 3] = (Math.random() - 0.5) * 8;
      this.confettiVelocities[i * 3 + 1] = 6 + Math.random() * 8;
      this.confettiVelocities[i * 3 + 2] = (Math.random() - 0.5) * 8;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
    });

    this.confettiParticles = new THREE.Points(geom, mat);
    this.confettiParticles.visible = false;
    this.group.add(this.confettiParticles);
  }

  public triggerCelebration() {
    this.isCelebrating = true;
    this.celebrationTimer = 7.0;
    if (this.confettiParticles) {
      this.confettiParticles.visible = true;
    }
    soundEngine.playFinishHorn();
  }

  // ---------------------------------------------------------------------------
  // MAIN UPDATE LOOP (Physics, Kinematic Attachment, Collisions, Progression)
  // ---------------------------------------------------------------------------
  public update(
    delta: number,
    time: number,
    playerPos: THREE.Vector3,
    playerVelocity: THREE.Vector3
  ): {
    windPush: THREE.Vector3;
    conveyorBoost: THREE.Vector3;
    knockback: THREE.Vector3;
    platformDisplacement: THREE.Vector3;
    isGroundedOnDynamic: boolean;
  } {
    const result = {
      windPush: new THREE.Vector3(0, 0, 0),
      conveyorBoost: new THREE.Vector3(0, 0, 0),
      knockback: new THREE.Vector3(0, 0, 0),
      platformDisplacement: new THREE.Vector3(0, 0, 0),
      isGroundedOnDynamic: false,
    };

    // 1. Race Countdown
    if (this.countdown > 0) {
      this.countdownTimer += delta;
      if (this.countdownTimer >= 1.0) {
        this.countdownTimer = 0;
        this.countdown -= 1;
        soundEngine.playCountdown(this.countdown === 0);

        if (this.countdown === 0) {
          this.isRacing = true;
          this.roundStatus = 'racing';
          const bar = this.group.getObjectByName('StartBarrier');
          if (bar) bar.position.y = -3;
        }
      }
    } else if (this.isRacing && this.roundStatus === 'racing') {
      this.raceTime += delta;
      this.timeRemaining = Math.max(0, this.timeRemaining - delta);

      // Warning ticking sound when time is running out (< 10 seconds)
      if (this.timeRemaining <= 10.0 && this.timeRemaining > 0) {
        if (Math.floor(this.timeRemaining + delta) !== Math.floor(this.timeRemaining)) {
          soundEngine.playCountdown(false);
        }
      }
    }

    // Round Transition Countdown (when player qualifies and round is ending)
    if (this.roundStatus === 'round_over' && this.roundTransitionCountdown > 0) {
      this.roundTransitionCountdown -= delta;
      if (this.roundTransitionCountdown <= 0) {
        this.advanceToNextRound();
      }
    }

    // Rotate Finish Crown
    const crown = this.group.getObjectByName('FinishCrown');
    if (crown) {
      crown.rotation.y = time * 1.5;
      crown.position.y = 11.5 + Math.sin(time * 3) * 0.3;
    }

    // 2. Animate Conveyor Texture Offsets & Active Kinematics
    this.conveyorMeshes.forEach((c) => {
      c.texture.offset.y += delta * 1.8 * c.direction * this.difficultyMultiplier;

      // Check if player is on top of conveyor
      const box = new THREE.Box3().setFromObject(c.mesh);
      const isPlayerOnConveyor =
        playerPos.x >= box.min.x - 0.2 &&
        playerPos.x <= box.max.x + 0.2 &&
        playerPos.z >= box.min.z - 0.2 &&
        playerPos.z <= box.max.z + 0.2 &&
        Math.abs(playerPos.y - box.max.y) < 0.65;

      if (isPlayerOnConveyor) {
        const conveySpeed = c.speed * this.difficultyMultiplier;
        result.conveyorBoost.z -= conveySpeed * delta;
        playerPos.z -= conveySpeed * delta;
        playerPos.y = box.max.y;
        playerVelocity.y = 0;
        result.isGroundedOnDynamic = true;
      }

      // Check survivor bots on conveyor
      this.bots.filter((b) => !b.isEliminated).forEach((bot) => {
        if (
          bot.position.x >= box.min.x &&
          bot.position.x <= box.max.x &&
          bot.position.z >= box.min.z &&
          bot.position.z <= box.max.z &&
          Math.abs(bot.position.y - box.max.y) < 0.7
        ) {
          bot.position.z -= c.speed * this.difficultyMultiplier * delta;
          bot.position.y = box.max.y;
          bot.velocity.y = 0;
        }
      });
    });

    // -------------------------------------------------------------------------
    // 3. KINEMATIC ATTACHMENT ON MOVING PLATFORMS (Fixed Slipping Issue)
    // -------------------------------------------------------------------------
    this.movingPlatforms.forEach((mp) => {
      // Store previous position before updating
      mp.prevPos.copy(mp.mesh.position);

      const effectiveSpeed = mp.speed * this.difficultyMultiplier;
      const alpha = (Math.sin(time * effectiveSpeed + mp.phase) + 1) / 2;
      mp.mesh.position.lerpVectors(mp.startPos, mp.endPos, alpha);

      // Compute exact delta displacement
      const deltaX = mp.mesh.position.x - mp.prevPos.x;
      const deltaY = mp.mesh.position.y - mp.prevPos.y;
      const deltaZ = mp.mesh.position.z - mp.prevPos.z;
      mp.velocity.set(deltaX / delta, deltaY / delta, deltaZ / delta);

      const box = new THREE.Box3().setFromObject(mp.mesh);
      const isPlayerOnPlatform =
        playerPos.x >= box.min.x - 0.45 &&
        playerPos.x <= box.max.x + 0.45 &&
        playerPos.z >= box.min.z - 0.45 &&
        playerPos.z <= box.max.z + 0.45 &&
        Math.abs(playerPos.y - box.max.y) < 0.75 &&
        playerVelocity.y <= 0.2;

      if (isPlayerOnPlatform) {
        // Kinematic Attachment: Move player together with the platform!
        playerPos.x += deltaX;
        playerPos.y = box.max.y;
        playerPos.z += deltaZ;
        result.platformDisplacement.set(deltaX, deltaY, deltaZ);
        playerVelocity.y = 0;
        result.isGroundedOnDynamic = true;
      }

      // Kinematic Attachment for survivor bots on platform
      this.bots.filter((b) => !b.isEliminated).forEach((bot) => {
        if (
          bot.position.x >= box.min.x - 0.45 &&
          bot.position.x <= box.max.x + 0.45 &&
          bot.position.z >= box.min.z - 0.45 &&
          bot.position.z <= box.max.z + 0.45 &&
          Math.abs(bot.position.y - box.max.y) < 0.75
        ) {
          bot.position.x += deltaX;
          bot.position.y = box.max.y;
          bot.position.z += deltaZ;
          bot.velocity.y = 0;
        }
      });
    });

    // -------------------------------------------------------------------------
    // 4. ACTIVE PENDULUM COLLISIONS WITH PROPORTIONAL REACTION FORCE
    // -------------------------------------------------------------------------
    this.pendulums.forEach((p) => {
      const effectiveSpeed = p.speed * this.difficultyMultiplier;
      const angle = Math.sin(time * effectiveSpeed + p.phase) * 1.25;
      p.group.rotation.z = angle;

      // Calculate true instantaneous angular velocity & bob linear velocity
      const angVel = Math.cos(time * effectiveSpeed + p.phase) * effectiveSpeed * 1.25;
      const bobVelX = angVel * p.armLength * Math.cos(angle);
      p.bobVelX = bobVelX;
      p.bobMesh.getWorldPosition(p.bobWorldPos);

      // Player Collision Check with Pendulum Bob (Active Hitbox)
      const distHoriz = Math.hypot(playerPos.x - p.bobWorldPos.x, playerPos.z - p.bobWorldPos.z);
      const distVert = Math.abs(playerPos.y + 1.8 - p.bobWorldPos.y);

      if (distHoriz < 2.85 && distVert < 3.0) {
        // Swing direction is strictly determined by bob linear velocity vector
        const swingDir = Math.sign(bobVelX) || (playerPos.x >= p.bobWorldPos.x ? 1 : -1);
        const bobSpeed = Math.abs(bobVelX);

        // Repulsion force proportional to swing velocity
        const forceX = swingDir * Math.max(26.0, bobSpeed * 2.2);
        const forceY = 12.0 + bobSpeed * 0.35;
        const forceZ = (playerPos.z - p.bobWorldPos.z) * 4.0 + (Math.random() - 0.5) * 4.0;

        result.knockback.set(forceX, forceY, forceZ);
        playerVelocity.set(forceX, forceY, forceZ);
        soundEngine.playStumble();
      }

      // Bot Collision Check with Pendulum Bob
      this.bots.filter((b) => !b.isEliminated).forEach((b) => {
        if (b.stumbleTimer <= 0) {
          const bDistH = Math.hypot(b.position.x - p.bobWorldPos.x, b.position.z - p.bobWorldPos.z);
          const bDistV = Math.abs(b.position.y + 1.8 - p.bobWorldPos.y);

          if (bDistH < 2.85 && bDistV < 3.0) {
            const swingDir = Math.sign(bobVelX) || (b.position.x >= p.bobWorldPos.x ? 1 : -1);
            const bobSpeed = Math.abs(bobVelX);
            const bForceX = swingDir * Math.max(24.0, bobSpeed * 2.0);
            const bForceY = 11.0 + bobSpeed * 0.3;
            const bForceZ = (b.position.z - p.bobWorldPos.z) * 4.0;

            b.stumbleTimer = 1.6;
            b.velocity.set(bForceX, bForceY, bForceZ);
          }
        }
      });
    });

    // -------------------------------------------------------------------------
    // 5. WIND TURBINES (Force Field with Gust Intensity)
    // -------------------------------------------------------------------------
    this.windTurbines.forEach((wt) => {
      wt.rotor.rotation.x += delta * 28 * this.difficultyMultiplier;

      // Pulsing wind gusts
      const gustMultiplier = 1.0 + Math.sin(time * 4) * 0.35;
      const effectiveForce = wt.windForce * this.difficultyMultiplier * gustMultiplier;

      if (wt.box.containsPoint(playerPos)) {
        result.windPush.x += effectiveForce * delta * 60;
      }

      this.bots.filter((b) => !b.isEliminated).forEach((b) => {
        if (wt.box.containsPoint(b.position)) {
          b.position.x += effectiveForce * delta * 0.85;
        }
      });
    });

    // -------------------------------------------------------------------------
    // 6. SPINNING LOGS (Tangential Surface Speed)
    // -------------------------------------------------------------------------
    this.spinningLogs.forEach((log) => {
      const rotSpeed = log.speed * this.difficultyMultiplier;
      log.mesh.rotation.y += delta * rotSpeed;

      // Tangential velocity at top surface
      const surfaceSpeedZ = rotSpeed * log.radius * 2.5;
      const box = new THREE.Box3().setFromObject(log.mesh);

      const isPlayerOnLog =
        playerPos.x >= box.min.x - 0.3 &&
        playerPos.x <= box.max.x + 0.3 &&
        playerPos.z >= box.min.z - 0.3 &&
        playerPos.z <= box.max.z + 0.3 &&
        Math.abs(playerPos.y - box.max.y) < 0.65;

      if (isPlayerOnLog) {
        playerPos.z += surfaceSpeedZ * delta;
        playerVelocity.z += surfaceSpeedZ * 0.5;
        result.isGroundedOnDynamic = true;
      }
    });

    // -------------------------------------------------------------------------
    // 7. TRAPDOOR TILES
    // -------------------------------------------------------------------------
    this.trapdoorTiles.forEach((t) => {
      if (t.state === 'intact') {
        const pBox = new THREE.Box3(
          new THREE.Vector3(playerPos.x - 0.6, playerPos.y, playerPos.z - 0.6),
          new THREE.Vector3(playerPos.x + 0.6, playerPos.y + 2, playerPos.z + 0.6)
        );
        if (pBox.intersectsBox(t.box)) {
          if (t.isTrap) {
            t.state = 'shaking';
            t.timer = 0.32;
          }
        }
      } else if (t.state === 'shaking') {
        t.timer -= delta;
        t.mesh.position.x += (Math.random() - 0.5) * 0.14;
        (t.mesh.material as THREE.MeshStandardMaterial).color.set(0xef4444);
        if (t.timer <= 0) {
          t.state = 'dropped';
          t.timer = 2.6;
          t.mesh.position.y = -8;
        }
      } else if (t.state === 'dropped') {
        t.timer -= delta;
        if (t.timer <= 0) {
          t.state = 'intact';
          t.mesh.position.y = t.origY;
          (t.mesh.material as THREE.MeshStandardMaterial).color.set(0x38bdf8);
        }
      }
    });

    // -------------------------------------------------------------------------
    // 8. CRAZY DOORS
    // -------------------------------------------------------------------------
    this.doors.forEach((door) => {
      if (door.isReal && !door.isOpen) {
        const doorWorldPos = new THREE.Vector3();
        door.mesh.getWorldPosition(doorWorldPos);
        if (doorWorldPos.distanceTo(playerPos) < 3.2) {
          door.isOpen = true;
          soundEngine.playKick();
        }
      }

      if (door.isOpen && door.openAngle < Math.PI / 1.8) {
        door.openAngle = THREE.MathUtils.damp(door.openAngle, Math.PI / 1.8, 12, delta);
        door.pivot.rotation.y = -door.openAngle;
      }
    });

    // -------------------------------------------------------------------------
    // 9. CONFETTI CELEBRATIONS
    // -------------------------------------------------------------------------
    if (this.isCelebrating && this.confettiParticles && this.confettiVelocities) {
      this.celebrationTimer -= delta;
      const posAttr = this.confettiParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let z = posAttr.getZ(i);

        let vx = this.confettiVelocities[i * 3];
        let vy = this.confettiVelocities[i * 3 + 1];
        let vz = this.confettiVelocities[i * 3 + 2];

        vy -= 9.8 * delta;
        x += vx * delta;
        y += vy * delta;
        z += vz * delta;

        if (y < 3.2) {
          y = 12 + Math.random() * 4;
          vy = 4 + Math.random() * 4;
        }

        posAttr.setXYZ(i, x, y, z);
        this.confettiVelocities[i * 3 + 1] = vy;
      }
      posAttr.needsUpdate = true;

      if (this.celebrationTimer <= 0) {
        this.isCelebrating = false;
        this.confettiParticles.visible = false;
      }
    }

    // 10. Update Bots & Check Progression
    this.updateBots(delta, time, playerPos);
    this.checkProgressionAndEmit(playerPos);

    return result;
  }

  private updateBots(delta: number, time: number, playerPos: THREE.Vector3) {
    const survivorBots = this.bots.filter((b) => !b.isEliminated);
    if (!this.isRacing || this.roundStatus !== 'racing') {
      survivorBots.forEach((b) => {
        b.rig.updateAnimation(time + b.laneX * 0.2, false, false, null, false);
      });
      return;
    }

    survivorBots.forEach((bot) => {
      if (bot.isFinished) {
        bot.rig.updateAnimation(time, false, false, 'cheer', false);
        return;
      }

      // Handle Stumble recovery with momentum decay
      if (bot.stumbleTimer > 0) {
        bot.stumbleTimer -= delta;
        bot.position.addScaledVector(bot.velocity, delta);
        bot.velocity.x *= 0.94;
        bot.velocity.z *= 0.94;
        bot.velocity.y -= 26 * delta;
        if (bot.position.y < 0) {
          bot.position.y = 0;
          bot.velocity.y = 0;
        }
        bot.rig.root.position.copy(bot.position);
        bot.rig.root.rotation.x = 1.25;
        return;
      } else {
        bot.rig.root.rotation.x = 0;
      }

      // Forward racing movement scaled by difficulty
      const baseRunSpeed = 12.6 * bot.speedMultiplier * (0.95 + this.difficultyMultiplier * 0.05);
      bot.position.z -= baseRunSpeed * delta;

      // Lane steering
      if (bot.position.z < -45 && Math.abs(bot.position.x) > 8) {
        bot.position.x = THREE.MathUtils.damp(bot.position.x, 0, 3, delta);
      }

      // Bot jump over door hurdles
      if (
        (bot.position.z < -12 && bot.position.z > -16) ||
        (bot.position.z < -24 && bot.position.z > -28) ||
        (bot.position.z < -36 && bot.position.z > -40)
      ) {
        bot.velocity.y = 8.5;
      }

      // Jump over pendulum area
      if (bot.position.z < -55 && bot.position.z > -90 && Math.sin(time * 3 + bot.laneX) > 0.8) {
        bot.velocity.y = 9.0;
      }

      // Gravity & Floor Y clamp
      bot.velocity.y -= 28 * delta;
      bot.position.y += bot.velocity.y * delta;
      if (bot.position.y < 0) {
        bot.position.y = 0;
        bot.velocity.y = 0;
      }

      bot.rig.root.position.copy(bot.position);
      bot.rig.updateAnimation(time + bot.laneX, true, bot.position.y > 0.2, null, false);

      // Soft bumping physics with Player
      const distToPlayer = bot.position.distanceTo(playerPos);
      if (distToPlayer < 1.4) {
        const bumpDir = playerPos.clone().sub(bot.position).normalize();
        playerPos.addScaledVector(bumpDir, 0.09);
        bot.position.addScaledVector(bumpDir, -0.09);
      }

      // Check Bot Finish Line Crossing
      if (bot.position.z <= -244 && !bot.isFinished) {
        bot.isFinished = true;
        bot.finishTime = this.raceTime;
        const currentRank = this.qualifiedRunners.length + 1;
        this.qualifiedRunners.push({
          name: bot.name,
          time: this.raceTime,
          isPlayer: false,
          rank: currentRank,
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // PROGRESSION, ELIMINATION & EVENT BROADCAST
  // ---------------------------------------------------------------------------
  private checkProgressionAndEmit(playerPos: THREE.Vector3) {
    const totalDist = 254;
    const playerProgress = Math.min(100, Math.max(0, ((6 - playerPos.z) / totalDist) * 100));

    // Check Player Finish Line Crossing
    if (playerPos.z <= -242 && !this.isPlayerFinished) {
      this.isPlayerFinished = true;
      const currentRank = this.qualifiedRunners.length + 1;
      this.playerFinishRank = currentRank;
      this.qualifiedRunners.push({
        name: 'Você',
        time: this.raceTime,
        isPlayer: true,
        rank: currentRank,
      });
      soundEngine.playCoin();
    }

    // Compile all active runners list
    const activeBots = this.bots.filter((b) => !b.isEliminated);
    const allRunners: PartyRunnerInfo[] = [
      {
        id: 'player',
        name: 'Você',
        progressPercent: playerProgress,
        isPlayer: true,
        avatarColor: '#facc15',
        rank: 1,
        isQualified: this.isPlayerFinished && this.playerFinishRank <= this.maxQualified,
        isEliminated: this.isPlayerEliminated,
        finishTime: this.isPlayerFinished ? this.raceTime : undefined,
      },
    ];

    activeBots.forEach((b) => {
      const bProgress = Math.min(100, Math.max(0, ((6 - b.position.z) / totalDist) * 100));
      const isQual = this.qualifiedRunners.some((q) => q.name === b.name && q.rank <= this.maxQualified);
      allRunners.push({
        id: b.id,
        name: b.name,
        progressPercent: bProgress,
        isPlayer: false,
        avatarColor: b.color,
        rank: 1,
        isQualified: isQual,
        isEliminated: b.isEliminated,
        finishTime: b.finishTime,
      });
    });

    // Sort by progress descending to determine live ranks
    allRunners.sort((a, b) => b.progressPercent - a.progressPercent);
    allRunners.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    const playerEntry = allRunners.find((r) => r.isPlayer);
    const livePlayerRank = playerEntry ? playerEntry.rank : 1;

    // -------------------------------------------------------------------------
    // EVALUATE END OF ROUND (Slots Filled OR Time Expired)
    // -------------------------------------------------------------------------
    const isQuotaFilled = this.qualifiedRunners.length >= this.maxQualified;
    const isTimeExpired = this.timeRemaining <= 0;

    if (this.isRacing && this.roundStatus === 'racing' && (isQuotaFilled || isTimeExpired)) {
      this.isRacing = false;

      // If time expired before quota filled, fill remaining spots by distance
      if (this.qualifiedRunners.length < this.maxQualified) {
        const remainingSpots = this.maxQualified - this.qualifiedRunners.length;
        const uncrossedRunners = allRunners.filter(
          (r) => !this.qualifiedRunners.some((q) => q.name === (r.isPlayer ? 'Você' : r.name))
        );
        uncrossedRunners.slice(0, remainingSpots).forEach((r) => {
          this.qualifiedRunners.push({
            name: r.isPlayer ? 'Você' : r.name,
            time: this.roundTimeLimit,
            isPlayer: r.isPlayer,
            rank: this.qualifiedRunners.length + 1,
          });
        });
      }

      // Lock in who qualified and who is eliminated
      const qualifiedNames = new Set(this.qualifiedRunners.map((q) => q.name));
      const playerPassed = qualifiedNames.has('Você');

      // Eliminate un-qualified bots
      activeBots.forEach((b) => {
        if (!qualifiedNames.has(b.name)) {
          b.isEliminated = true;
          this.eliminatedRunners.push(b.name);
        }
      });

      if (playerPassed) {
        this.isPlayerQualified = true;
        this.isPlayerEliminated = false;

        // Check if this was the Final Round (Tournament Win!)
        if (this.currentRound >= this.totalRounds) {
          this.roundStatus = 'tournament_won';
          this.triggerCelebration();
          this.onPlayerTournamentWon?.(this.raceTime);
        } else {
          // Qualified for next round!
          this.roundStatus = 'round_over';
          this.roundTransitionCountdown = 4.2;
          this.triggerCelebration();
          this.onPlayerQualified?.(this.playerFinishRank || livePlayerRank, this.raceTime);
        }
      } else {
        // Player is eliminated!
        this.isPlayerQualified = false;
        this.isPlayerEliminated = true;
        this.roundStatus = 'eliminated';
        soundEngine.playOof();
        this.onPlayerEliminated?.(this.currentRound);
      }
    }

    const state: PartyRaceState = {
      timeElapsed: this.raceTime,
      timeRemaining: this.timeRemaining,
      roundTimeLimit: this.roundTimeLimit,
      isRacing: this.isRacing,
      isFinished: this.isPlayerFinished || this.roundStatus !== 'racing',
      playerRank: this.playerFinishRank || livePlayerRank,
      qualifiedCount: Math.min(this.qualifiedRunners.length, this.maxQualified),
      maxQualified: this.maxQualified,
      toEliminateCount: this.toEliminateCount,
      currentCheckpoint: this.activePlayerCheckpoint,
      totalCheckpoints: this.checkpoints.length - 1,
      runners: allRunners,
      countdown: this.countdown,
      currentRound: this.currentRound,
      totalRounds: this.totalRounds,
      isPlayerQualified: this.isPlayerQualified,
      isPlayerEliminated: this.isPlayerEliminated,
      roundTransitionCountdown: this.roundTransitionCountdown > 0 ? this.roundTransitionCountdown : undefined,
      roundStatus: this.roundStatus,
      eliminatedRunners: this.eliminatedRunners,
    };

    this.onRaceUpdate?.(state);
  }
}
