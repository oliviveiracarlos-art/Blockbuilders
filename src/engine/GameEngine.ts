import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import confetti from 'canvas-confetti';
import { soundEngine } from '../audio/SoundEffects';
import { CharacterRig, createCharacter } from '../components/character/CharacterMesh';
import {
  createCharacterWithExternalFallback,
  ExternalCharacterSpec,
  getEnabledExternalCharacterSpec,
} from '../components/character/externalCharacters';
import { DynamicSkybox } from '../environment/DynamicSkybox';
import { AvatarConfig, CameraViewMode, DailyQuestType, GameMode, PartyRaceState, SandboxToolMode, WeatherCondition, ArenaMatchState, ObbyStats, GravityEffectState, SplashMatchState, ZombieMatchState } from '../types/game';
import { ArenaWorld } from '../worlds/ArenaWorld';
import { ObbyWorld } from '../worlds/ObbyWorld';
import { PartyWorld } from '../worlds/PartyWorld';
import { SandboxWorld } from '../worlds/SandboxWorld';
import { TycoonWorld } from '../worlds/TycoonWorld';
import { SplashWorld } from '../worlds/SplashWorld';
import { ZombieWorld } from '../worlds/ZombieWorld';
import { StudioProject } from '../types/studio';

export interface GameEngineCallbacks {
  onHealthChange: (hp: number, maxHp: number) => void;
  onCoinsChange: (coins: number) => void;
  onStageChange: (stage: number) => void;
  onKillsChange: (kills: number) => void;
  onChatMessage: (sender: string, text: string, role?: 'guest' | 'player' | 'vip' | 'admin' | 'bot') => void;
  onModeChange: (mode: GameMode) => void;
  onTycoonCashUpdate: (banked: number) => void;
  onQuestAction?: (type: DailyQuestType, amount?: number, isAbsolute?: boolean) => void;
  onWeatherChange?: (condition: WeatherCondition, isAuto: boolean) => void;
  onCameraModeChange?: (mode: CameraViewMode) => void;
  onArenaMatchStateChange?: (state: ArenaMatchState) => void;
  onObbyStatsChange?: (stats: ObbyStats) => void;
  onGravityChange?: (state: GravityEffectState) => void;
  onSplashMatchStateChange?: (state: SplashMatchState) => void;
  onZombieMatchStateChange?: (state: ZombieMatchState) => void;
}

export class GameEngine {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  private container: HTMLElement;

  // Active Worlds
  public currentMode: GameMode = 'obby';
  public obbyWorld: ObbyWorld;
  public tycoonWorld: TycoonWorld;
  public arenaWorld: ArenaWorld;
  public sandboxWorld: SandboxWorld;
  public partyWorld: PartyWorld;
  public splashWorld: SplashWorld;
  public zombieWorld: ZombieWorld;
  public skybox: DynamicSkybox;

  // Gameplay State (Home TV Box vs Active Game)
  public isGameplayActive: boolean = false;

  // Party Royale Run to Finish Mechanics
  public isDiving: boolean = false;
  public diveTimer: number = 0;
  public diveCooldown: number = 0;
  public onPartyRaceStateChange?: (state: PartyRaceState) => void;

  // Player & Rig
  public playerRig: CharacterRig;
  public avatarConfig: AvatarConfig;
  private externalLoadNonce: number = 0;
  public playerPos: THREE.Vector3 = new THREE.Vector3(0, 2, 0);
  public playerVelocity: THREE.Vector3 = new THREE.Vector3();
  public isGrounded: boolean = false;
  public health: number = 100;
  public maxHealth: number = 100;
  public coins: number = 150; // Starting bonus BloxCoins
  public kills: number = 0;
  public currentStage: number = 1;
  public activeCheckpoint: THREE.Vector3 = new THREE.Vector3(0, 2, 0);
  public isDead: boolean = false;
  public hasFinishedObby: boolean = false;
  public activeEmote: string | null = null;
  public equippedToolId: string | null = null;

  // Obby Extended Metrics
  public obbyDeaths: number = 0;
  public obbyStartTime: number = Date.now();

  // Gravity Coil Timed Burst (Max 2 activations per round, 2.0s duration)
  public gravityChargesRemaining: number = 2;
  public readonly MAX_GRAVITY_CHARGES: number = 2;
  public gravityCoilTimer: number = 0;
  public readonly MAX_GRAVITY_DURATION: number = 2.0;
  public isGravityActive: boolean = false;

  // Safe Respawn State
  public isRespawning: boolean = false;

  // Rewards tracking (Prevent duplicate payouts)
  private arenaRewardGiven: boolean = false;
  private splashRewardGiven: boolean = false;
  private zombieRewardGiven: boolean = false;

  // Hold-to-spray / continuous primary action
  public isFiringPrimary: boolean = false;

  // Sandbox building state
  public selectedMaterial: 'stud' | 'neon' | 'brick' | 'wood' | 'bouncy' | 'glass' | 'lava' = 'stud';
  public selectedColor: string = '#3b82f6';
  public buildToolAction: SandboxToolMode = 'block';
  public isFlying: boolean = false;
  public isDrivingVehicle: boolean = false;
  public onConstraintSelectChange?: (firstBlockId: string | null) => void;

  // Camera Views (Smooth follow with intuitive drag orbit & wheel zoom)
  public cameraMode: CameraViewMode = 'third_person';
  public cameraDistance: number = 12;
  public cameraPitch: number = 0.35;
  public cameraYaw: number = 0;
  public cameraLookTarget: THREE.Vector3 = new THREE.Vector3(0, 2.3, 0);
  public isFirstPerson: boolean = false;
  private cinematicYawSpeed: number = 0.3;
  private cinematicTarget: THREE.Vector3 = new THREE.Vector3();
  private isPointerLocked: boolean = false;
  private isDraggingCamera: boolean = false;
  private activeCameraTouchId: number | null = null;
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;
  private mouseDownX: number = 0;
  private mouseDownY: number = 0;

  // Input states
  public keys: { [key: string]: boolean } = {};
  public joystickVector: { x: number; y: number } = { x: 0, y: 0 };
  private raycaster = new THREE.Raycaster();
  private mouseVec = new THREE.Vector2();

  // Lifecycle & Performance
  private isSoftwareGl: boolean = false;
  private running: boolean = true;
  private suspended: boolean = false;
  private frameId: number = 0;
  private clock = new THREE.Clock();
  private callbacks: GameEngineCallbacks;

  // Lights
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  constructor(container: HTMLElement, initialAvatar: AvatarConfig, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.avatarConfig = initialAvatar;
    this.callbacks = callbacks;

    // Detect software WebGL
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 1. Renderer Setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x38bdf8); // Sky blue
    this.scene.fog = new THREE.FogExp2(0x38bdf8, 0.0035);

    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      pmremGenerator.dispose();
    } catch {
      // fallback
    }

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 10, 15);

    // 4. Lighting Rig (Warm Key Light, Cool Fill Light)
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.7);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    this.dirLight.position.set(40, 70, 30);
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.width = 2048;
      this.dirLight.shadow.mapSize.height = 2048;
      this.dirLight.shadow.camera.near = 10;
      this.dirLight.shadow.camera.far = 180;
      const d = 50;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.bias = -0.0005;
      this.dirLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.dirLight);

    // 5. Dynamic Skybox System (Day / Night / Rainy cycling & atmospheric gradient)
    this.skybox = new DynamicSkybox(this.scene, this.dirLight, this.hemiLight);
    this.skybox.onWeatherChange = (cond, isAuto) => {
      this.callbacks.onWeatherChange?.(cond, isAuto);
    };

    // 6. Initialize Game Worlds
    this.obbyWorld = new ObbyWorld();
    this.tycoonWorld = new TycoonWorld();
    this.arenaWorld = new ArenaWorld();
    this.sandboxWorld = new SandboxWorld();
    this.partyWorld = new PartyWorld();
    this.splashWorld = new SplashWorld();
    this.zombieWorld = new ZombieWorld();

    this.setupArenaCallbacks();
    this.setupPartyCallbacks();
    this.setupSplashCallbacks();
    this.setupZombieCallbacks();
    this.setupSandboxScriptCallbacks();

    // 6. Spawn Character (procedural working backup is always synchronous; upgrades if external spec is enabled)
    this.playerRig = createCharacter(this.avatarConfig);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    const enabledExternal = getEnabledExternalCharacterSpec(this.avatarConfig.officialCharacterId);
    if (enabledExternal) {
      void this.loadExternalPlayerCharacter(enabledExternal);
    }

    // 7. Mount Initial Mode
    this.setMode('obby');

    // 8. Event Listeners
    this.bindEvents();

    // 9. Start Main Loop
    this.startLoop();
  }

  private setupArenaCallbacks() {
    this.arenaWorld.onBotKilled = (botName) => {
      this.kills += 1;
      this.coins += 25;
      this.callbacks.onKillsChange(this.kills);
      this.callbacks.onCoinsChange(this.coins);
      this.callbacks.onQuestAction?.('arena_kills', 1);
      this.callbacks.onChatMessage('ARENA', `⚔️ Você eliminou ${botName}! (+25 BloxCoins)`, 'admin');
    };

    this.arenaWorld.onBotChat = (sender, text) => {
      this.callbacks.onChatMessage(sender, text, 'bot');
    };

    this.arenaWorld.onMatchStateChange = (state) => {
      this.callbacks.onArenaMatchStateChange?.(state);
      if (state.status === 'match_ended' && state.isPlayerWinner) {
        this.coins += 100;
        this.callbacks.onCoinsChange(this.coins);
        confetti({ particleCount: 160, spread: 90, origin: { y: 0.55 } });
      }
    };
  }

  public restartArenaMatch() {
    if (this.currentMode !== 'arena') return;
    this.arenaWorld.restartMatch();
    this.activeCheckpoint.set(0, 2, 16);
    this.resetPlayerPosition();
    this.equipTool('sword');
  }

  private setupSplashCallbacks() {
    this.splashWorld.onMatchStateChange = (state) => {
      this.callbacks.onSplashMatchStateChange?.(state);
      if (state.status === 'match_ended' && !this.splashRewardGiven) {
        this.splashRewardGiven = true;
        const reward = state.rewardCoins || 20;
        this.coins += reward;
        this.callbacks.onCoinsChange(this.coins);
        this.callbacks.onQuestAction?.('splash_match', 1);
        soundEngine.playCashRegister();
        confetti({ particleCount: 150, spread: 80, origin: { y: 0.55 } });
      }
    };

    this.splashWorld.onChatMessage = (sender, text, type) => {
      this.callbacks.onChatMessage(sender, text, type === 'system' ? 'admin' : (type as any));
    };
  }

  public restartSplashMatch() {
    if (this.currentMode !== 'splash') return;
    this.splashWorld.restartMatch();
    this.activeCheckpoint.copy(this.splashWorld.getPlayerSpawnPoint());
    this.splashRewardGiven = false;
    this.resetPlayerPosition();
    const hexA = this.splashWorld.activePreset.hexA;
    this.playerRig.setInkBackpack(true, hexA, 1.0);
    this.playerRig.setEquippedTool('paint_hose', hexA);
    this.equippedToolId = 'paint_hose';
  }

  private setupZombieCallbacks() {
    this.zombieWorld.onMatchStateChange = (state) => {
      this.callbacks.onZombieMatchStateChange?.(state);
      if (state.status === 'survived' && !this.zombieRewardGiven) {
        this.zombieRewardGiven = true;
        const reward = state.rewardCoins || 50;
        this.coins += reward;
        this.callbacks.onCoinsChange(this.coins);
        this.callbacks.onQuestAction?.('zombie_survive', 1);
        soundEngine.playCashRegister();
        confetti({ particleCount: 160, spread: 90, origin: { y: 0.55 } });
      }
    };

    this.zombieWorld.onChatMessage = (sender, text, type) => {
      this.callbacks.onChatMessage(sender, text, type === 'system' ? 'admin' : (type as any));
    };
  }

  public restartZombieMatch() {
    if (this.currentMode !== 'zombie') return;
    this.zombieRewardGiven = false;
    this.zombieWorld.restartMatch();
    this.activeCheckpoint.copy(this.zombieWorld.getPlayerSpawnPoint());
    this.resetPlayerPosition();
    this.playerRig.setFlashlight(true);
    this.skybox.setDawnProgressOverride(0);
  }

  public activateGravityBurst() {
    this.gravityCoilTimer = this.MAX_GRAVITY_DURATION;
    this.isGravityActive = true;
    soundEngine.playGravityCoil();
    this.callbacks.onGravityChange?.({
      isActive: true,
      remainingTime: this.gravityCoilTimer,
      maxDuration: this.MAX_GRAVITY_DURATION,
      chargesRemaining: this.gravityChargesRemaining,
      maxCharges: this.MAX_GRAVITY_CHARGES,
    });
  }

  public getObbyStats(): ObbyStats {
    const tier = ObbyWorld.getTier(this.currentStage);
    return {
      currentStage: this.currentStage,
      totalStages: 20,
      tierName: tier.name,
      tierColor: tier.color,
      deaths: this.obbyDeaths,
      elapsedTime: Math.floor((Date.now() - this.obbyStartTime) / 1000),
      hasFinished: this.hasFinishedObby,
    };
  }

  private setupPartyCallbacks() {
    this.partyWorld.onRaceUpdate = (state) => {
      this.onPartyRaceStateChange?.(state);
    };

    this.partyWorld.onCheckpointReached = (index) => {
      soundEngine.playCoin();
      this.callbacks.onChatMessage('RUSH RUN', `🚩 Checkpoint ${index} alcançado!`, 'vip');
    };

    this.partyWorld.onPlayerQualified = (rank, _time) => {
      const reward = rank === 1 ? 150 : 75;
      this.coins += reward;
      this.callbacks.onCoinsChange(this.coins);
      this.callbacks.onChatMessage(
        'RUSH RUN',
        rank === 1
          ? `👑 1º LUGAR! Você venceu a corrida e faturou +${reward} BloxCoins!`
          : `🎉 CLASSIFICADO! Posição #${rank} e +${reward} BloxCoins!`,
        'vip'
      );
      confetti({
        particleCount: 140,
        spread: 100,
        origin: { y: 0.6 },
      });
    };

    this.partyWorld.onPlayerEliminated = (round) => {
      this.callbacks.onChatMessage(
        'RUSH RUN',
        `💀 Você foi eliminado na Fase ${round}! Tente novamente para alcançar a Coroa!`,
        'bot'
      );
    };

    this.partyWorld.onPlayerTournamentWon = (_time) => {
      const reward = 500;
      this.coins += reward;
      this.callbacks.onCoinsChange(this.coins);
      this.callbacks.onChatMessage(
        'RUSH RUN',
        `👑 CAMPEÃO DO TORNEIO! Você venceu todas as fases eliminatórias e faturou a Coroa de Ouro (+${reward} BloxCoins)!`,
        'admin'
      );
      // Double confetti bursts for tournament victory
      confetti({ particleCount: 200, spread: 120, origin: { y: 0.5 } });
      setTimeout(() => {
        confetti({ particleCount: 150, spread: 90, origin: { y: 0.7 } });
      }, 400);
    };

    this.partyWorld.onRoundTransition = (nextRound) => {
      this.activeCheckpoint.set(0, 1.2, 8);
      this.resetPlayerPosition();
      this.isDiving = false;
      this.diveTimer = 0;
      this.diveCooldown = 0;
      this.callbacks.onChatMessage(
        'RUN TO FINISH',
        `🚀 Fase ${nextRound} iniciando! Velocidade aumentada e eliminações mais rigorosas!`,
        'vip'
      );
    };
  }

  public dive(): boolean {
    if (this.currentMode !== 'party') return false;
    if (this.diveCooldown > 0 || this.isDiving) return false;

    this.isDiving = true;
    this.diveTimer = 0.65;
    this.diveCooldown = 1.1;

    // Forward dive impulse in player's facing direction
    const forwardDir = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(0, this.playerRig.root.rotation.y, 0)
    );
    this.playerVelocity.x = forwardDir.x * 22.0;
    this.playerVelocity.z = forwardDir.z * 22.0;
    this.playerVelocity.y = this.isGrounded ? 5.2 : Math.max(this.playerVelocity.y, 2.5);
    this.isGrounded = false;

    soundEngine.playDive();
    return true;
  }

  public restartPartyRace() {
    if (this.currentMode !== 'party') return;
    this.partyWorld.resetRace();
    this.activeCheckpoint.set(0, 1.2, 8);
    this.resetPlayerPosition();
    this.isDiving = false;
    this.diveTimer = 0;
    this.diveCooldown = 0;
  }

  public restartPartyTournament() {
    if (this.currentMode !== 'party') return;
    this.partyWorld.resetTournament();
    this.activeCheckpoint.set(0, 1.2, 8);
    this.resetPlayerPosition();
    this.isDiving = false;
    this.diveTimer = 0;
    this.diveCooldown = 0;
  }

  public setMode(mode: GameMode) {
    this.currentMode = mode;
    this.isFiringPrimary = false;
    this.callbacks.onModeChange(mode);
    soundEngine.switchMusicTrack(mode);

    // If currently driving, exit vehicle cleanly
    if (this.isDrivingVehicle && this.sandboxWorld.activeDrivenVehicle) {
      this.sandboxWorld.activeDrivenVehicle.isDriven = false;
      this.sandboxWorld.activeDrivenVehicle = null;
      this.isDrivingVehicle = false;
      this.playerRig.setDrivingPose?.(false);
    }

    // Reset special character attachments & Zombie lighting override
    this.playerRig.setInkBackpack(false);
    this.playerRig.setFlashlight(false);
    this.skybox.setDawnProgressOverride(null);

    // Detach all world groups
    [
      this.obbyWorld.group,
      this.tycoonWorld.group,
      this.arenaWorld.group,
      this.sandboxWorld.group,
      this.partyWorld.group,
      this.splashWorld.group,
      this.zombieWorld.group,
    ].forEach((grp) => {
      this.scene.remove(grp);
    });

    this.cameraYaw = 0;
    this.cameraPitch = 0.28;

    if (mode === 'obby') {
      this.scene.add(this.obbyWorld.group);
      const targetCp = this.obbyWorld.checkpoints[this.currentStage - 1] || new THREE.Vector3(0, 1.2, 0);
      this.activeCheckpoint.copy(targetCp);
      this.hasFinishedObby = false;
      this.resetPlayerPosition();
    } else if (mode === 'tycoon') {
      this.scene.add(this.tycoonWorld.group);
      this.activeCheckpoint.set(0, 2, 8);
      this.resetPlayerPosition();
    } else if (mode === 'arena') {
      this.scene.add(this.arenaWorld.group);
      this.activeCheckpoint.set(0, 2, 16);
      this.resetPlayerPosition();
      this.equipTool('sword');
    } else if (mode === 'sandbox') {
      this.scene.add(this.sandboxWorld.group);
      this.activeCheckpoint.set(0, 2, 0);
      this.resetPlayerPosition();
      this.equipTool('build_tool');
    } else if (mode === 'party') {
      this.scene.add(this.partyWorld.group);
      this.activeCheckpoint.set(0, 1.2, 8);
      this.partyWorld.resetRace();
      this.resetPlayerPosition();
      this.equipTool(null);
    } else if (mode === 'splash') {
      this.scene.add(this.splashWorld.group);
      this.splashRewardGiven = false;
      this.splashWorld.restartMatch();
      this.activeCheckpoint.copy(this.splashWorld.getPlayerSpawnPoint());
      this.resetPlayerPosition();
      const hexA = this.splashWorld.activePreset.hexA;
      this.playerRig.setInkBackpack(true, hexA, 1.0);
      this.playerRig.setEquippedTool('paint_hose', hexA);
      this.equippedToolId = 'paint_hose';
    } else if (mode === 'zombie') {
      this.scene.add(this.zombieWorld.group);
      this.zombieRewardGiven = false;
      this.zombieWorld.restartMatch();
      this.activeCheckpoint.copy(this.zombieWorld.getPlayerSpawnPoint());
      this.resetPlayerPosition();
      this.equipTool(null);
      this.playerRig.setFlashlight(true);
      this.skybox.setDawnProgressOverride(0);
    }

    this.snapCameraToTarget();
  }

  public startGameplay(mode?: GameMode) {
    if (mode) {
      this.setMode(mode);
    } else {
      this.cameraYaw = 0;
      this.cameraPitch = 0.28;
      this.snapCameraToTarget();
    }
    this.isGameplayActive = true;
  }

  public pauseGameplayForHome() {
    this.isGameplayActive = false;
    this.keys = {};
    this.joystickVector = { x: 0, y: 0 };
    if (this.currentMode === 'party') {
      this.partyWorld.isRacing = false;
    }
  }

  // -------------------------------------------------------------------------
  // CAMERA VIEW MODES (Third-person follow, First-person, Cinematic orbit)
  // -------------------------------------------------------------------------
  public setCameraMode(mode: CameraViewMode) {
    this.cameraMode = mode;
    this.isFirstPerson = mode === 'first_person';

    if (mode === 'first_person') {
      if (this.playerRig?.head) this.playerRig.head.visible = false;
      this.camera.fov = 72;
    } else if (mode === 'cinematic') {
      if (this.playerRig?.head) this.playerRig.head.visible = true;
      this.camera.fov = 75;
      this.cameraDistance = 16;
    } else {
      // third_person
      if (this.playerRig?.head) this.playerRig.head.visible = true;
      this.camera.fov = 65;
      this.cameraDistance = 12;
    }
    this.camera.updateProjectionMatrix();
    this.callbacks.onCameraModeChange?.(mode);
  }

  public toggleCameraMode(): CameraViewMode {
    const modes: CameraViewMode[] = ['third_person', 'first_person', 'cinematic'];
    const nextIdx = (modes.indexOf(this.cameraMode) + 1) % modes.length;
    const nextMode = modes[nextIdx];
    this.setCameraMode(nextMode);
    return nextMode;
  }

  private setupSandboxScriptCallbacks() {
    this.sandboxWorld.scriptEvents = {
      onBouncePlayer: (power) => {
        this.playerVelocity.y = power;
        this.isGrounded = false;
        soundEngine.playJump();
      },
      onDamagePlayer: (amount) => {
        if (this.isDead) return;
        this.health = Math.max(0, this.health - amount);
        this.callbacks.onHealthChange(this.health, this.maxHealth);
        soundEngine.playOof();
        if (this.health <= 0) {
          this.killPlayer();
        }
      },
      onHealPlayer: (amount) => {
        this.health = Math.min(this.maxHealth, this.health + amount);
        this.callbacks.onHealthChange(this.health, this.maxHealth);
        soundEngine.playDrink();
      },
      onTeleportPlayer: (pos) => {
        this.playerPos.copy(pos);
        this.playerVelocity.set(0, 0, 0);
        this.playerRig.root.position.copy(pos);
        soundEngine.playSpeedCoil();
      },
      onScriptMessage: (msg) => {
        this.callbacks.onChatMessage('MUNDO', msg, 'vip');
      },
    };
  }

  public loadStudioProjectIntoSandbox(project: StudioProject) {
    this.startGameplay('sandbox');
    const spawnPos = this.sandboxWorld.loadStudioProject(project);
    this.activeCheckpoint.copy(spawnPos);
    this.resetPlayerPosition();
    this.callbacks.onChatMessage(
      'STUDIO',
      `🎮 Playtest iniciado: "${project.name}"! Pressione [E] perto de portas para abrir/fechar ou perto de carros para dirigir.`,
      'vip'
    );
  }

  // -------------------------------------------------------------------------
  // VEHICLE & INTERACTIVE MACHINES
  // -------------------------------------------------------------------------
  public toggleDriveVehicle(): boolean {
    if (this.currentMode !== 'sandbox') return false;

    if (this.isDrivingVehicle && this.sandboxWorld.activeDrivenVehicle) {
      const veh = this.sandboxWorld.activeDrivenVehicle;
      veh.isDriven = false;
      this.sandboxWorld.activeDrivenVehicle = null;
      this.isDrivingVehicle = false;
      this.playerRig.setDrivingPose?.(false);
      const exitX = veh.position.x + 3.0;
      const exitZ = veh.position.z;
      const exitY = this.sandboxWorld.getGroundHeightAt(exitX, exitZ) + 1.2;
      this.playerPos.set(exitX, exitY, exitZ);
      this.playerVelocity.set(0, 0, 0);
      this.callbacks.onChatMessage('VEÍCULO', 'Saiu do veículo 🚗', 'player');
      soundEngine.playCoin();
      return false;
    } else {
      const closest = this.sandboxWorld.getClosestVehicle(this.playerPos, 7.0);
      if (closest) {
        this.sandboxWorld.activeDrivenVehicle = closest;
        closest.isDriven = true;
        this.isDrivingVehicle = true;
        this.callbacks.onQuestAction?.('drive_vehicle', 1);
        this.callbacks.onChatMessage('VEÍCULO', '🚗 Dirigindo veículo! Use W/S (Acelerar/Ré), A/D (Virar), Espaço (Frear), E para sair.', 'vip');
        soundEngine.playSpeedCoil();
        return true;
      } else {
        const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
        const spawnPos = this.playerPos.clone().add(forward.multiplyScalar(4.0));
        spawnPos.y = this.sandboxWorld.getGroundHeightAt(spawnPos.x, spawnPos.z);
        const veh = this.sandboxWorld.spawnWorkingVehicle(spawnPos, 'buggy');
        this.sandboxWorld.activeDrivenVehicle = veh;
        veh.isDriven = true;
        this.isDrivingVehicle = true;
        this.callbacks.onChatMessage('VEÍCULO', '🏎️ Veículo Buggy 4x4 criado! Use W/S para acelerar, A/D para virar, Espaço para frear, E para sair.', 'vip');
        soundEngine.playSpeedCoil();
        return true;
      }
    }
  }

  public spawnVehicleAtPlayer() {
    const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
    const spawnPos = this.playerPos.clone().add(forward.multiplyScalar(5.0));
    spawnPos.y = 0;
    this.sandboxWorld.spawnWorkingVehicle(spawnPos);
    this.callbacks.onChatMessage('SANDBOX', '🏎️ Veículo Buggy 4x4 com 4 Molas e 4 Motores pronto! Pressione [E] para dirigir.', 'vip');
  }

  public spawnCatapultAtPlayer() {
    const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
    const spawnPos = this.playerPos.clone().add(forward.multiplyScalar(6.0));
    spawnPos.y = 0;
    this.sandboxWorld.spawnCatapult(spawnPos);
    this.callbacks.onChatMessage('SANDBOX', '🚀 Catapulta com mola de tensão criada! Pise no botão amarelo para disparar.', 'vip');
  }

  public spawnDoorAtPlayer() {
    const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
    const spawnPos = this.playerPos.clone().add(forward.multiplyScalar(4.0));
    spawnPos.y = 0;
    this.sandboxWorld.spawnSwingingDoor(spawnPos);
    this.callbacks.onChatMessage('SANDBOX', '🚪 Porta de Saloon com junta articulada (Hinge) criada! Ande contra ela para empurrar.', 'vip');
  }

  public spawnRotorAtPlayer() {
    const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
    const spawnPos = this.playerPos.clone().add(forward.multiplyScalar(5.0));
    spawnPos.y = 0;
    this.sandboxWorld.spawnRotorSpinner(spawnPos);
    this.callbacks.onChatMessage('SANDBOX', '🌀 Rotor motorizado contínuo criado!', 'vip');
  }

  public resetPlayerPosition() {
    this.playerPos.copy(this.activeCheckpoint);
    this.playerVelocity.set(0, 0, 0);
    this.health = this.maxHealth;
    this.isDead = false;
    if (this.currentStage < 10) {
      this.hasFinishedObby = false;
    }
    this.playerRig.rebuild(this.scene);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.root.visible = true;
    this.playerRig.torso.visible = true;
    if (this.playerRig.head) {
      this.playerRig.head.visible = this.cameraMode !== 'first_person';
    }
    this.snapCameraToTarget();
    this.callbacks.onHealthChange(this.health, this.maxHealth);
  }

  public killPlayer() {
    if (this.isDead) return;
    this.isDead = true;
    this.health = 0;
    this.callbacks.onHealthChange(0, this.maxHealth);
    soundEngine.playOof();
    this.playerRig.shatter(this.scene);

    // Clean respawn after 1.8 seconds
    setTimeout(() => {
      this.resetPlayerPosition();
    }, 1800);
  }

  public equipTool(toolId: string | null) {
    this.equippedToolId = toolId;
    this.playerRig.setEquippedTool(toolId);

    if (toolId === 'speed_coil') {
      soundEngine.playSpeedCoil();
    } else if (toolId === 'gravity_coil') {
      soundEngine.playGravityCoil();
    } else if (toolId === 'cola') {
      soundEngine.playDrink();
      this.health = Math.min(this.maxHealth, this.health + 40);
      this.callbacks.onHealthChange(this.health, this.maxHealth);
    }
  }

  public triggerEmote(emoteName: string) {
    if (this.activeEmote === emoteName) {
      this.activeEmote = null;
    } else {
      this.activeEmote = emoteName;
    }
  }

  private swapPlayerRig(nextRig: CharacterRig) {
    const oldRig = this.playerRig;
    nextRig.root.position.copy(this.playerPos);
    nextRig.root.rotation.copy(oldRig.root.rotation);
    nextRig.root.visible = oldRig.root.visible;

    if (this.equippedToolId) {
      const accentHex =
        this.currentMode === 'splash' ? this.splashWorld.activePreset.hexA : 0xf97316;
      nextRig.setEquippedTool(this.equippedToolId, accentHex);
    }

    if (this.currentMode === 'splash') {
      nextRig.setInkBackpack(
        true,
        this.splashWorld.activePreset.hexA,
        this.splashWorld.playerInk / 100
      );
    } else if (this.currentMode === 'zombie') {
      nextRig.setFlashlight(true);
    }

    if (this.isDrivingVehicle) {
      nextRig.setDrivingPose?.(true);
    }

    if (nextRig.head) {
      nextRig.head.visible = this.cameraMode !== 'first_person';
    }

    this.scene.remove(oldRig.root);
    oldRig.dispose?.();
    this.playerRig = nextRig;
    this.scene.add(nextRig.root);
  }

  public async loadExternalPlayerCharacter(
    source: string | ExternalCharacterSpec
  ): Promise<boolean> {
    const requestNonce = ++this.externalLoadNonce;
    const result = await createCharacterWithExternalFallback(this.avatarConfig, source);

    if (!this.running || requestNonce !== this.externalLoadNonce) {
      result.rig.dispose?.();
      return false;
    }

    if (!result.usedExternal) {
      result.rig.dispose?.();
      return false;
    }

    this.swapPlayerRig(result.rig);
    return true;
  }

  public updateAvatar(newCfg: AvatarConfig) {
    const prevOfficialId = this.avatarConfig.officialCharacterId;
    this.avatarConfig = newCfg;
    const enabledExternal = getEnabledExternalCharacterSpec(newCfg.officialCharacterId);

    if (this.playerRig.isExternalModel) {
      if (enabledExternal && prevOfficialId === newCfg.officialCharacterId) {
        this.playerRig.updateConfig(newCfg);
      } else if (enabledExternal) {
        void this.loadExternalPlayerCharacter(enabledExternal);
      } else {
        this.externalLoadNonce++;
        this.swapPlayerRig(createCharacter(newCfg));
      }
      return;
    }

    this.playerRig.updateConfig(newCfg);
    if (enabledExternal) {
      void this.loadExternalPlayerCharacter(enabledExternal);
    }
  }

  public setPrimaryFireHeld(held: boolean) {
    this.isFiringPrimary = held;
    if (held && this.currentMode !== 'splash') {
      this.usePrimaryTool();
    }
  }

  public interactClosest() {
    if (this.currentMode === 'zombie') {
      this.zombieWorld.toggleClosestDoor(this.playerPos);
      return;
    }

    if (this.currentMode === 'sandbox') {
      if (this.isDrivingVehicle) {
        this.toggleDriveVehicle();
      } else {
        const nearDoor = this.sandboxWorld.getClosestDoor(this.playerPos, 5.2);
        const nearVeh = this.sandboxWorld.getClosestVehicle(this.playerPos, 6.2);
        const doorDist = nearDoor ? nearDoor.worldCenter.distanceTo(this.playerPos) : Infinity;
        const vehDist = nearVeh ? nearVeh.position.distanceTo(this.playerPos) : Infinity;

        if (nearDoor && doorDist <= vehDist) {
          const toggled = this.sandboxWorld.toggleClosestDoor(this.playerPos, 5.2);
          if (toggled) {
            this.callbacks.onChatMessage(
              'PORTA',
              toggled.isOpen ? `🚪 ${toggled.name} aberta!` : `🚪 ${toggled.name} fechada!`,
              'vip'
            );
          }
        } else {
          this.toggleDriveVehicle();
        }
      }
    }
  }

  public usePrimaryTool() {
    if (this.isDead) return;

    // Trigger dynamic arm slash/attack animation
    this.playerRig.triggerAttack();

    if (this.currentMode === 'splash') {
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      forward.y = Math.max(-0.38, Math.min(0.2, forward.y));
      forward.normalize();
      const spawnPos = this.playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(forward, 0.7);
      this.splashWorld.shootPaint(spawnPos, forward, true, 'team_a');
      return;
    }

    if (this.equippedToolId === 'sword') {
      soundEngine.playSwordSlash();
      this.callbacks.onQuestAction?.('sword_attacks', 1);
      // Melee hit check against arena bots
      if (this.currentMode === 'arena') {
        const attackBox = new THREE.Box3().setFromCenterAndSize(
          this.playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)),
          new THREE.Vector3(5.5, 4, 5.5)
        );
        for (const bot of this.arenaWorld.bots) {
          if (!bot.isDead && attackBox.containsPoint(bot.position)) {
            soundEngine.playSwordHit();
            this.arenaWorld.damageBot(bot, 45);
            break;
          }
        }
      }
    } else if (this.equippedToolId === 'paintball') {
      // Shoot in camera direction
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      const spawnPos = this.playerPos.clone().add(new THREE.Vector3(0, 2.2, 0));
      this.arenaWorld.shootProjectile(spawnPos, forward, '#f43f5e', 'player');
    } else if (this.equippedToolId === 'cola') {
      soundEngine.playDrink();
      this.health = Math.min(this.maxHealth, this.health + 50);
      this.callbacks.onHealthChange(this.health, this.maxHealth);
    } else {
      // Barehand punch / chop
      soundEngine.playSwordSlash();
    }
  }

  private bindEvents() {
    // Keyboard Input
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      // Number keys 1-6 for tool slots
      if (e.key === '1') this.equipTool(this.equippedToolId === 'sword' ? null : 'sword');
      if (e.key === '2') this.equipTool(this.equippedToolId === 'speed_coil' ? null : 'speed_coil');
      if (e.key === '3') this.equipTool(this.equippedToolId === 'gravity_coil' ? null : 'gravity_coil');
      if (e.key === '4') this.equipTool(this.equippedToolId === 'paintball' ? null : 'paintball');
      if (e.key === '5') this.equipTool(this.equippedToolId === 'cola' ? null : 'cola');
      if (e.key === '6') this.equipTool(this.equippedToolId === 'build_tool' ? null : 'build_tool');

      // Fly toggle
      if (e.code === 'KeyF' && this.currentMode === 'sandbox') {
        this.isFlying = !this.isFlying;
        this.playerVelocity.set(0, 0, 0);
      }

      // Interact with Operable Doors OR Enter/Exit Vehicle
      if (e.code === 'KeyE') {
        this.interactClosest();
      }

      // Dive in Run to Finish party mode
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') && this.currentMode === 'party') {
        this.dive();
      }

      // Toggle Camera View Mode (V key: Third-person -> First-person -> Cinematic orbit)
      if (e.code === 'KeyV') {
        const nextMode = this.toggleCameraMode();
        const modeLabels: Record<CameraViewMode, string> = {
          third_person: 'Terceira Pessoa (Seguir)',
          first_person: 'Primeira Pessoa (Imersão)',
          cinematic: 'Órbita Cinemática (Panorâmica)',
        };
        soundEngine.playCoin();
        this.callbacks.onChatMessage('CÂMERA', `Modo de câmera: ${modeLabels[nextMode]} [V]`, 'vip');
      }

      // Emote stop on move
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.activeEmote = null;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mouse Controls (Camera orbit & click tools)
    const dom = this.renderer.domElement;

    dom.addEventListener('mousedown', (e) => {
      if (e.button === 2) {
        // Right click: Orbit camera
        this.isDraggingCamera = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else if (e.button === 0) {
        // Left click: Action (hold-to-spray supported in Splash Arena)
        if (this.currentMode === 'sandbox') {
          this.handleSandboxClick(e);
        } else {
          this.isFiringPrimary = true;
          this.usePrimaryTool();
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDraggingCamera) {
        const deltaX = e.clientX - this.lastMouseX;
        const deltaY = e.clientY - this.lastMouseY;
        this.cameraYaw -= deltaX * 0.003;
        this.cameraPitch = Math.max(-0.2, Math.min(1.35, this.cameraPitch + deltaY * 0.003));
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }

      // Hover update for Sandbox
      if (this.currentMode === 'sandbox') {
        this.updateSandboxHover(e);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        this.isDraggingCamera = false;
      } else if (e.button === 0) {
        this.isFiringPrimary = false;
      }
    });

    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    // Zoom wheel
    dom.addEventListener('wheel', (e) => {
      if (this.cameraMode === 'first_person') return;
      this.cameraDistance = Math.max(3.0, Math.min(32, this.cameraDistance + e.deltaY * 0.015));
    });

    // Multi-touch safe camera look on canvas (tracks single camera touch ID)
    let touchStartX = 0;
    let touchStartY = 0;
    dom.addEventListener('touchstart', (e) => {
      if (this.activeCameraTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        this.activeCameraTouchId = t.identifier;
        touchStartX = t.clientX;
        touchStartY = t.clientY;
      }
    }, { passive: true });

    dom.addEventListener('touchmove', (e) => {
      if (this.activeCameraTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeCameraTouchId) {
          const dx = t.clientX - touchStartX;
          const dy = t.clientY - touchStartY;
          this.cameraYaw -= dx * 0.0028;
          this.cameraPitch = Math.max(-0.15, Math.min(1.35, this.cameraPitch + dy * 0.0028));
          touchStartX = t.clientX;
          touchStartY = t.clientY;
          break;
        }
      }
    }, { passive: true });

    const clearCamTouch = (e: TouchEvent) => {
      if (this.activeCameraTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeCameraTouchId) {
          this.activeCameraTouchId = null;
          break;
        }
      }
    };
    dom.addEventListener('touchend', clearCamTouch, { passive: true });
    dom.addEventListener('touchcancel', clearCamTouch, { passive: true });

    // Window Resize
    window.addEventListener('resize', () => {
      if (!this.container) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }

  private updateSandboxHover(e: MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouseVec, this.camera);
    const intersects = this.raycaster.intersectObjects(
      [this.sandboxWorld.baseplate, ...Array.from(this.sandboxWorld.blockMeshes.values())],
      false
    );

    if (intersects.length > 0) {
      const hit = intersects[0];
      if (hit.point) {
        const targetPos = hit.point.clone().add(hit.face?.normal ? hit.face.normal.clone().multiplyScalar(1) : new THREE.Vector3(0, 1, 0));
        // Snap to grid 2
        const snapX = Math.round(targetPos.x / 2) * 2;
        const snapY = Math.max(1, Math.round(targetPos.y / 2) * 2);
        const snapZ = Math.round(targetPos.z / 2) * 2;
        this.sandboxWorld.setPreview(new THREE.Vector3(snapX, snapY, snapZ), true);
      }
    } else {
      this.sandboxWorld.setPreview(null);
    }
  }

  private handleSandboxClick(e: MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouseVec, this.camera);
    const intersects = this.raycaster.intersectObjects(
      [this.sandboxWorld.baseplate, ...Array.from(this.sandboxWorld.blockMeshes.values())],
      false
    );

    if (intersects.length > 0) {
      const hit = intersects[0];
      if (this.buildToolAction === 'delete') {
        if (hit.object !== this.sandboxWorld.baseplate) {
          this.sandboxWorld.removeBlock(hit.object as THREE.Mesh);
        }
      } else if (this.buildToolAction === 'spring' || this.buildToolAction === 'hinge') {
        if (hit.object !== this.sandboxWorld.baseplate) {
          let clickedId: string | null = null;
          for (const [id, m] of this.sandboxWorld.blockMeshes.entries()) {
            if (m === hit.object) {
              clickedId = id;
              break;
            }
          }
          if (clickedId) {
            if (!this.sandboxWorld.constraintFirstBlockId) {
              this.sandboxWorld.constraintFirstBlockId = clickedId;
              (hit.object as THREE.Mesh).scale.set(1.18, 1.18, 1.18);
              this.callbacks.onChatMessage(
                'SANDBOX',
                `🔗 Bloco 1 selecionado (${clickedId}). Agora clique no Bloco 2 para ligar ${this.buildToolAction === 'spring' ? 'a Mola 🌀' : 'o Hinge ⚙️'}!`,
                'vip'
              );
              soundEngine.playPlaceBlock();
              this.onConstraintSelectChange?.(clickedId);
            } else {
              const idA = this.sandboxWorld.constraintFirstBlockId;
              const idB = clickedId;
              const meshA = this.sandboxWorld.blockMeshes.get(idA);
              if (meshA) meshA.scale.set(1, 1, 1);
              this.sandboxWorld.constraintFirstBlockId = null;
              this.onConstraintSelectChange?.(null);

              if (idA === idB) {
                this.callbacks.onChatMessage('SANDBOX', '⚠️ Escolha dois blocos diferentes.', 'admin');
              } else if (this.buildToolAction === 'spring') {
                const ok = this.sandboxWorld.addSpringBetweenBlocks(idA, idB);
                if (ok) {
                  this.callbacks.onChatMessage('SANDBOX', '🌀 Mola elástica com espiral 3D conectada!', 'vip');
                }
              } else if (this.buildToolAction === 'hinge') {
                const ok = this.sandboxWorld.addHingeBetweenBlocks(idA, idB, 'y', 'motor');
                if (ok) {
                  this.callbacks.onChatMessage('SANDBOX', '⚙️ Hinge Motorizado conectado!', 'vip');
                }
              }
            }
          }
        }
      } else if (this.buildToolAction === 'drive') {
        this.toggleDriveVehicle();
      } else {
        const targetPos = hit.point.clone().add(hit.face?.normal ? hit.face.normal.clone().multiplyScalar(1) : new THREE.Vector3(0, 1, 0));
        const snapX = Math.round(targetPos.x / 2) * 2;
        const snapY = Math.max(1, Math.round(targetPos.y / 2) * 2);
        const snapZ = Math.round(targetPos.z / 2) * 2;
        this.sandboxWorld.placeBlock(snapX, snapY, snapZ, this.selectedColor, this.selectedMaterial);
        this.callbacks.onQuestAction?.('sandbox_blocks', 1);
      }
    }
  }

  public setSuspended(suspended: boolean) {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.keys = {};
      this.joystickVector = { x: 0, y: 0 };
    } else if (this.running) {
      this.clock.getDelta();
      this.startLoop();
    }
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.running || this.suspended) {
          gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (!this.running || this.suspended) return;
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const time = this.clock.getElapsedTime();

      this.skybox.update(delta, time, this.playerPos);
      this.updatePhysics(delta, time);
      this.updateCamera(delta, time);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  private updatePhysics(delta: number, time: number) {
    if (!this.isGameplayActive) {
      this.playerRig.updateAnimation(time, false, false, null, false);
      this.cameraYaw += delta * 0.08;
      return;
    }

    if (this.isDead) {
      this.playerRig.updateAnimation(time, false, false, null, false);
      return;
    }

    // Vehicle Driving Mode in Sandbox
    if (this.currentMode === 'sandbox' && this.isDrivingVehicle && this.sandboxWorld.activeDrivenVehicle) {
      const veh = this.sandboxWorld.activeDrivenVehicle;
      let forward = 0;
      let steer = 0;

      if (this.keys['KeyW'] || this.keys['ArrowUp']) forward += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) forward -= 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) steer += 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) steer -= 1;

      // Add touch joystick input (smoother steering sensitivity)
      forward += -this.joystickVector.y;
      steer += -this.joystickVector.x * 0.72;
      forward = THREE.MathUtils.clamp(forward, -1, 1);
      steer = THREE.MathUtils.clamp(steer, -1, 1);

      const brake = Boolean(this.keys['Space']);

      // Tick sandbox world with vehicle driving inputs
      this.sandboxWorld.update(delta, time, this.playerPos, { forward, steer, brake });

      // Lock player to driver seat
      const seatPos = veh.getDriverWorldPos();
      this.playerPos.copy(seatPos);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = veh.rotationY;

      // Sit posture gripping steering wheel (external AnimationMixer pose or procedural multi-joint pose)
      if (this.playerRig.setDrivingPose) {
        this.playerRig.setDrivingPose(true);
        this.playerRig.updateAnimation(time, false, false, 'sit', false, 0);
      } else {
        this.playerRig.torso.position.y = 1.05;
        this.playerRig.torso.rotation.x = -0.06;
        this.playerRig.leftArm.rotation.x = -0.95;
        this.playerRig.leftArm.rotation.y = 0.25;
        this.playerRig.leftElbow.rotation.x = -0.35;
        this.playerRig.rightArm.rotation.x = -0.95;
        this.playerRig.rightArm.rotation.y = -0.25;
        this.playerRig.rightElbow.rotation.x = -0.35;
        this.playerRig.leftLeg.rotation.x = -1.35;
        this.playerRig.leftKnee.rotation.x = 1.35;
        this.playerRig.rightLeg.rotation.x = -1.35;
        this.playerRig.rightKnee.rotation.x = 1.35;
      }

      this.isGrounded = true;
      return;
    }

    // Determine movement direction relative to camera yaw
    let moveX = 0;
    let moveZ = 0;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveZ += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;

    // Add joystick input
    moveX += this.joystickVector.x;
    moveZ += this.joystickVector.y;

    const rawInputMag = Math.hypot(moveX, moveZ);
    const inputStrength = Math.min(1, rawInputMag);
    const isMoving = inputStrength > 0.05;

    // Speed calculation (Speed Coil gives speed boost, analog joystick scales smoothly)
    let baseSpeed = 10.5;
    if (this.equippedToolId === 'speed_coil') baseSpeed = 24.0;

    if (this.isFlying) {
      // Free Fly Mode in Sandbox
      const camDir = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
      const camSide = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));

      const flyDir = new THREE.Vector3()
        .addScaledVector(camDir, -moveZ)
        .addScaledVector(camSide, moveX);

      if (this.keys['Space']) flyDir.y += 1;
      if (this.keys['ShiftLeft']) flyDir.y -= 1;

      if (flyDir.lengthSq() > 0.01) flyDir.normalize();
      const flySpeed = baseSpeed * 1.45 * (flyDir.y !== 0 ? 1 : inputStrength || 1);
      this.playerPos.addScaledVector(flyDir, flySpeed * delta);
      this.playerRig.root.position.copy(this.playerPos);
      return;
    }

    // Walking & Jumping Physics: camDir points INTO the screen (away from third-person camera)
    const camDir = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const camSide = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));

    const targetDir = new THREE.Vector3()
      .addScaledVector(camDir, -moveZ)
      .addScaledVector(camSide, moveX);

    if (targetDir.lengthSq() > 0.0025) {
      targetDir.normalize();
      // Smooth player orientation toward moving direction
      const targetAngle = Math.atan2(targetDir.x, targetDir.z);
      this.playerRig.root.rotation.y = THREE.MathUtils.damp(
        this.playerRig.root.rotation.y,
        targetAngle,
        12,
        delta
      );
    }

    // Handle Dive Cooldown & Dive Momentum
    if (this.diveCooldown > 0) {
      this.diveCooldown = Math.max(0, this.diveCooldown - delta);
    }

    if (this.isDiving) {
      this.diveTimer -= delta;
      this.playerVelocity.x *= 0.98;
      this.playerVelocity.z *= 0.98;
      if (this.diveTimer <= 0) {
        this.isDiving = false;
      }
    } else {
      // Apply smooth analog horizontal velocity (prevents instant twitchy full-speed snaps)
      const desiredVx = targetDir.x * baseSpeed * inputStrength;
      const desiredVz = targetDir.z * baseSpeed * inputStrength;
      const accelFactor = this.isGrounded ? 18 : 11;
      this.playerVelocity.x = THREE.MathUtils.damp(this.playerVelocity.x, desiredVx, accelFactor, delta);
      this.playerVelocity.z = THREE.MathUtils.damp(this.playerVelocity.z, desiredVz, accelFactor, delta);
    }

    // Gravity (Gravity Coil gives moon gravity)
    const gravity = this.equippedToolId === 'gravity_coil' ? 14.0 : 36.0;
    this.playerVelocity.y -= gravity * delta;

    // Jump
    const isJumpingInput = this.keys['Space'];
    if (isJumpingInput && this.isGrounded) {
      const jumpPower = this.equippedToolId === 'gravity_coil' ? 24.0 : 15.5;
      this.playerVelocity.y = jumpPower;
      this.isGrounded = false;
      this.activeEmote = null;
      soundEngine.playJump();
    }

    // Advance position
    this.playerPos.x += this.playerVelocity.x * delta;
    this.playerPos.y += this.playerVelocity.y * delta;
    this.playerPos.z += this.playerVelocity.z * delta;

    // Collision Detection
    this.handleWorldCollisions(delta);

    // Update Player Rig position & animation
    this.playerRig.root.position.copy(this.playerPos);
    if (this.isDiving) {
      this.playerRig.root.rotation.x = 1.35; // Superman belly dive pose
    } else {
      this.playerRig.root.rotation.x = 0;
    }

    this.playerRig.updateAnimation(
      time,
      isMoving,
      !this.isGrounded,
      this.activeEmote,
      false,
      inputStrength
    );

    // Update active world logic
    if (this.currentMode === 'obby') {
      this.obbyWorld.update(delta, time);
    } else if (this.currentMode === 'tycoon') {
      this.tycoonWorld.update(delta, time);
      this.callbacks.onTycoonCashUpdate(this.tycoonWorld.accumulatedCash);
    } else if (this.currentMode === 'arena') {
      this.arenaWorld.update(delta, time, this.playerPos);
    } else if (this.currentMode === 'sandbox') {
      this.sandboxWorld.update(delta, time, this.playerPos);
    } else if (this.currentMode === 'party') {
      const pRes = this.partyWorld.update(delta, time, this.playerPos, this.playerVelocity);
      this.playerPos.add(pRes.windPush);
      this.playerPos.add(pRes.platformDisplacement);
      this.playerPos.add(pRes.conveyorBoost);
      this.playerVelocity.add(pRes.knockback);
      if (pRes.isGroundedOnDynamic) {
        this.isGrounded = true;
      }
    } else if (this.currentMode === 'splash') {
      // Continuous hose spray when holding fire button / touch spray
      if (this.isFiringPrimary && !this.splashWorld.isPlayerEliminated) {
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        forward.y = Math.max(-0.42, Math.min(0.18, forward.y));
        forward.normalize();
        const nozzleOrigin = this.playerPos.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(forward, 0.75);
        this.splashWorld.sprayPaintTick(delta, nozzleOrigin, forward, true, 'team_a');
      }

      this.splashWorld.update(delta, time, this.playerPos, (dmg) => {
        if (this.splashWorld.isPlayerEliminated) return;
        this.health = Math.max(0, this.health - dmg);
        this.callbacks.onHealthChange(this.health, this.maxHealth);
        soundEngine.playOof();
        if (this.health <= 0) {
          this.splashWorld.eliminatePlayer();
          this.health = this.maxHealth;
          this.callbacks.onHealthChange(this.health, this.maxHealth);
        }
      });

      // Live ink backpack fluid level update on character's back
      this.playerRig.setInkBackpack(
        true,
        this.splashWorld.activePreset.hexA,
        this.splashWorld.playerInk / 100
      );
    } else if (this.currentMode === 'zombie') {
      this.zombieWorld.update(delta, time, this.playerPos, (dmg) => {
        this.health = Math.max(0, this.health - dmg);
        this.callbacks.onHealthChange(this.health, this.maxHealth);
        soundEngine.playOof();
        if (this.health <= 0) {
          this.zombieWorld.markDefeated();
        }
      });
      const zState = this.zombieWorld.getMatchState(this.playerPos);
      this.skybox.setDawnProgressOverride(zState.progressToDawn);
    }
  }

  private resolveSolidCollision(
    colBox: THREE.Box3,
    playerRadius: number,
    playerHeight: number,
    delta: number
  ): boolean {
    const playerBox = new THREE.Box3(
      new THREE.Vector3(this.playerPos.x - playerRadius, this.playerPos.y, this.playerPos.z - playerRadius),
      new THREE.Vector3(this.playerPos.x + playerRadius, this.playerPos.y + playerHeight, this.playerPos.z + playerRadius)
    );

    if (!playerBox.intersectsBox(colBox)) return false;

    // 1. Landing on top of block (falling or standing)
    if (this.playerVelocity.y <= 0 && this.playerPos.y >= colBox.max.y - 0.85) {
      this.playerPos.y = colBox.max.y;
      this.playerVelocity.y = 0;
      return true; // grounded on block top
    }

    // 2. Ceiling / Under-block collision (when jumping up and hitting head)
    if (this.playerVelocity.y > 0 && this.playerPos.y < colBox.min.y && (this.playerPos.y + playerHeight) >= colBox.min.y) {
      this.playerPos.y = colBox.min.y - playerHeight - 0.02;
      this.playerVelocity.y = -2;
      return false;
    }

    // 3. Step-Up / Auto-Climb onto small steps (up to 1.4 units high, e.g. steps or small ledges)
    const stepUpHeight = colBox.max.y - this.playerPos.y;
    const isMovingHoriz = Math.abs(this.playerVelocity.x) > 0.1 || Math.abs(this.playerVelocity.z) > 0.1;
    const isJumping = Boolean(this.keys['Space']);

    if (isMovingHoriz && stepUpHeight > 0.05 && stepUpHeight <= 1.4 && this.playerVelocity.y <= 2.0) {
      this.playerPos.y = colBox.max.y;
      this.playerVelocity.y = 0;
      return true; // successfully stepped up
    }

    // 4. Wall Mantle / High Vault (When jumping against high stacked blocks up to 3.0 units)
    if (isJumping && stepUpHeight > 1.4 && stepUpHeight <= 3.0) {
      this.playerVelocity.y = Math.max(this.playerVelocity.y, 14.0);
      this.playerPos.y += 8.0 * delta;
      return false;
    }

    // 5. Horizontal Push-out: Slide smoothly along block walls without clipping
    const overlapX1 = colBox.max.x - (this.playerPos.x - playerRadius);
    const overlapX2 = (this.playerPos.x + playerRadius) - colBox.min.x;
    const overlapX = Math.min(overlapX1, overlapX2);

    const overlapZ1 = colBox.max.z - (this.playerPos.z - playerRadius);
    const overlapZ2 = (this.playerPos.z + playerRadius) - colBox.min.z;
    const overlapZ = Math.min(overlapZ1, overlapZ2);

    if (overlapX < overlapZ) {
      if (overlapX1 < overlapX2) {
        this.playerPos.x = colBox.max.x + playerRadius + 0.01;
      } else {
        this.playerPos.x = colBox.min.x - playerRadius - 0.01;
      }
      this.playerVelocity.x = 0;
    } else {
      if (overlapZ1 < overlapZ2) {
        this.playerPos.z = colBox.max.z + playerRadius + 0.01;
      } else {
        this.playerPos.z = colBox.min.z - playerRadius - 0.01;
      }
      this.playerVelocity.z = 0;
    }

    return false;
  }

  private handleWorldCollisions(delta: number) {
    const playerRadius = 0.8;
    const playerHeight = 4.2;
    const playerBox = new THREE.Box3(
      new THREE.Vector3(this.playerPos.x - playerRadius, this.playerPos.y, this.playerPos.z - playerRadius),
      new THREE.Vector3(this.playerPos.x + playerRadius, this.playerPos.y + playerHeight, this.playerPos.z + playerRadius)
    );

    let onGroundThisFrame = false;

    // 1. Obby World Collisions
    if (this.currentMode === 'obby') {
      // PASS 1: Resolve all Solid Block Collisions (landing & walls)
      for (const col of this.obbyWorld.colliders) {
        if (col.type === 'solid') {
          if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
            onGroundThisFrame = true;
          }
        }
      }

      // Re-evaluate playerBox with exact resolved position
      const playerBox = new THREE.Box3(
        new THREE.Vector3(this.playerPos.x - playerRadius, this.playerPos.y, this.playerPos.z - playerRadius),
        new THREE.Vector3(this.playerPos.x + playerRadius, this.playerPos.y + playerHeight, this.playerPos.z + playerRadius)
      );

      // PASS 2: Interactive Triggers (Lava, Bounce, Fake Glass, Finish)
      for (const col of this.obbyWorld.colliders) {
        if (col.type === 'solid' || col.type === 'checkpoint') continue;

        if (playerBox.intersectsBox(col.box)) {
          if (col.type === 'lava') {
            this.killPlayer();
            return;
          } else if (col.type === 'glass_fake') {
            if (col.mesh) col.mesh.visible = false;
          } else if (col.type === 'bounce') {
            const power = col.bouncePower || 28;
            this.playerVelocity.y = power;
            this.isGrounded = false;
            soundEngine.playJump();
          } else if (col.type === 'finish') {
            if (!this.hasFinishedObby) {
              this.hasFinishedObby = true;
              this.currentStage = 10;
              this.callbacks.onStageChange(10);
              this.coins += 100;
              this.callbacks.onCoinsChange(this.coins);
              this.callbacks.onQuestAction?.('obby_stages', 1);
              confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
              soundEngine.playCashRegister();
              this.callbacks.onChatMessage('VITORIA', '🏆 PARABÉNS! Você completou o MEGA OBBY 2026! (+100 BloxCoins)', 'vip');
            }
          }
        }
      }

      // PASS 3: Bulletproof Stage Increment System
      // Evaluates checkpoint proximity by distance to guaranteed checkpoints
      this.obbyWorld.checkpoints.forEach((cp, idx) => {
        const stageNum = idx + 1;
        if (stageNum > this.currentStage) {
          const horizDist = Math.hypot(this.playerPos.x - cp.x, this.playerPos.z - cp.z);
          const vertDist = Math.abs(this.playerPos.y - cp.y);
          // Checkpoint pad radius is 4.0; vertical clearance is generous
          if (horizDist <= 4.2 && vertDist <= 4.0) {
            this.currentStage = stageNum;
            this.activeCheckpoint.copy(cp);
            soundEngine.playCheckpoint();
            this.coins += 20;
            this.callbacks.onCoinsChange(this.coins);
            this.callbacks.onStageChange(this.currentStage);
            this.callbacks.onQuestAction?.('obby_stages', 1);
            this.callbacks.onChatMessage(
              'OBBY',
              `🚩 Checkpoint da Fase ${this.currentStage} alcançado! (+20 BloxCoins)`,
              'admin'
            );
          }
        }
      });

      if (this.playerPos.y < -10) {
        this.killPlayer();
        return;
      }
    }

    // 2. Tycoon World Collisions
    if (this.currentMode === 'tycoon') {
      for (const col of this.tycoonWorld.colliders) {
        if (col.type === 'solid') {
          if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
            onGroundThisFrame = true;
          }
        } else if (playerBox.intersectsBox(col.box)) {
          if (col.type === 'collector') {
            const banked = this.tycoonWorld.collectBankedCash();
            if (banked > 0) {
              this.coins += banked;
              this.callbacks.onCoinsChange(this.coins);
              this.callbacks.onQuestAction?.('tycoon_cash', banked);
              this.callbacks.onChatMessage('TYCOON', `💰 Collected $${banked} into your purse!`, 'vip');
            }
          } else if (col.type === 'button' && col.buttonId) {
            const res = this.tycoonWorld.purchase(col.buttonId, this.coins);
            if (res.success) {
              this.coins = res.newCash;
              this.callbacks.onCoinsChange(this.coins);
              const btn = this.tycoonWorld.buttons.find((b) => b.id === col.buttonId);
              this.callbacks.onChatMessage('TYCOON', `✨ Unlocked ${btn?.title}!`, 'vip');
            }
          }
        }
      }

      if (this.playerPos.y < -5) {
        this.resetPlayerPosition();
      }
    }

    // 3. Arena World Collisions
    if (this.currentMode === 'arena') {
      for (const col of this.arenaWorld.colliders) {
        if (col.type === 'solid') {
          if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
            onGroundThisFrame = true;
          }
        }
      }

      if (this.playerPos.y < -5) {
        this.killPlayer();
      }
    }

    // 4. Sandbox World Collisions (Per-mesh building interiors, toggleable doors & sculpted terrain)
    if (this.currentMode === 'sandbox') {
      if (this.sandboxWorld.studioTerrainData?.enabled) {
        const groundY = this.sandboxWorld.getGroundHeightAt(this.playerPos.x, this.playerPos.z);
        if (this.playerVelocity.y <= 0 && this.playerPos.y <= groundY + 0.05) {
          this.playerPos.y = groundY;
          this.playerVelocity.y = 0;
          onGroundThisFrame = true;
        }
      }

      for (const col of this.sandboxWorld.colliders) {
        if (col.disabled) continue;
        if (col.type === 'solid') {
          if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
            onGroundThisFrame = true;
          }
        } else if (playerBox.intersectsBox(col.box)) {
          if (col.type === 'lava') {
            this.killPlayer();
            return;
          } else if (col.type === 'bounce') {
            this.playerVelocity.y = 26;
            this.isGrounded = false;
            soundEngine.playJump();
          }
        }
      }

      if (this.playerPos.y < -12) {
        this.resetPlayerPosition();
      }
    }

    // 5. Party World Collisions (Run to Finish)
    if (this.currentMode === 'party') {
      for (const col of this.partyWorld.colliders) {
        if (col.type === 'solid') {
          if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
            onGroundThisFrame = true;
          }
        } else if (playerBox.intersectsBox(col.box)) {
          if (col.type === 'conveyor_fwd') {
            this.playerPos.z -= (col.speed || 13.0) * delta;
            onGroundThisFrame = true;
          } else if (col.type === 'conveyor_rev') {
            this.playerPos.z -= (col.speed || -9.0) * delta;
            onGroundThisFrame = true;
          } else if (col.type === 'checkpoint' && col.checkpointIndex !== undefined) {
            if (col.checkpointIndex > this.partyWorld.activePlayerCheckpoint) {
              this.partyWorld.activePlayerCheckpoint = col.checkpointIndex;
              const cp = this.partyWorld.checkpoints[col.checkpointIndex];
              if (cp) this.activeCheckpoint.copy(cp);
              this.partyWorld.onCheckpointReached?.(col.checkpointIndex);
            }
          }
        }
      }

      if (this.playerPos.y < -8) {
        soundEngine.playOof();
        this.resetPlayerPosition();
      }
    }

    // 6. Splash Arena World Collisions
    if (this.currentMode === 'splash') {
      for (const col of this.splashWorld.colliders) {
        if (col.type === 'solid') {
          if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
            onGroundThisFrame = true;
          }
        }
      }

      if (this.playerPos.y < -5) {
        this.splashWorld.eliminatePlayer();
      }
    }

    // 7. Zombie Zone Forest & Cabin Door Collisions
    if (this.currentMode === 'zombie') {
      for (const col of this.zombieWorld.colliders) {
        if (!col.active) continue;
        if (this.resolveSolidCollision(col.box, playerRadius, playerHeight, delta)) {
          onGroundThisFrame = true;
        }
      }

      // Clamp player within dark forest perimeter
      const maxR = this.zombieWorld.forestRadius - 1.5;
      const dist = Math.hypot(this.playerPos.x, this.playerPos.z);
      if (dist > maxR) {
        const scale = maxR / dist;
        this.playerPos.x *= scale;
        this.playerPos.z *= scale;
      }

      if (this.playerPos.y < -5) {
        this.resetPlayerPosition();
      }
    }

    this.isGrounded = onGroundThisFrame;
  }

  private snapCameraToTarget() {
    const target = this.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0));
    this.cinematicTarget.copy(target);

    if (this.cameraMode === 'first_person') {
      const eyeTarget = this.playerPos.clone().add(new THREE.Vector3(0, 3.25, 0));
      this.camera.position.copy(eyeTarget);
      const lookDir = new THREE.Vector3(
        -Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch),
        -Math.sin(this.cameraPitch),
        -Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch)
      );
      this.camera.lookAt(eyeTarget.clone().add(lookDir));
      return;
    }

    const dist = this.cameraMode === 'cinematic' ? Math.max(14, this.cameraDistance) : this.cameraDistance;
    const pitch = this.cameraMode === 'cinematic'
      ? THREE.MathUtils.clamp(this.cameraPitch, 0.12, 0.68)
      : this.cameraPitch;

    const offsetX = Math.sin(this.cameraYaw) * Math.cos(pitch) * dist;
    const offsetY = Math.sin(pitch) * dist;
    const offsetZ = Math.cos(this.cameraYaw) * Math.cos(pitch) * dist;

    this.camera.position.set(target.x + offsetX, target.y + offsetY, target.z + offsetZ);
    this.camera.lookAt(target);
  }

  private updateCamera(delta: number = 0.016, time: number = 0) {
    const target = this.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0));

    if (this.cameraMode === 'first_person') {
      // 1. FIRST-PERSON VIEW: Eye level on sculpted head, hidden head mesh, direct yaw/pitch view
      const eyeTarget = this.playerPos.clone().add(new THREE.Vector3(0, 3.25, 0));
      this.camera.position.copy(eyeTarget);
      const lookDir = new THREE.Vector3(
        -Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch),
        -Math.sin(this.cameraPitch),
        -Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch)
      );
      this.camera.lookAt(eyeTarget.clone().add(lookDir));
      if (this.playerRig?.head) this.playerRig.head.visible = false;
    } else if (this.cameraMode === 'cinematic') {
      // 2. CINEMATIC ORBIT VIEW: Smooth rotating camera with organic sinusoidal altitude
      if (this.playerRig?.head) this.playerRig.head.visible = true;

      // Slow cinematic auto-orbit (unless player is manually dragging camera)
      if (!this.isDraggingCamera) {
        this.cameraYaw += delta * this.cinematicYawSpeed;
      }

      const orbitPitch = THREE.MathUtils.clamp(this.cameraPitch, 0.12, 0.68);
      const cinematicDist = Math.max(14, this.cameraDistance);

      const dynamicElevation = Math.sin(time * 0.75) * 0.75;
      const offsetX = Math.sin(this.cameraYaw) * Math.cos(orbitPitch) * cinematicDist;
      const offsetY = Math.sin(orbitPitch) * cinematicDist + dynamicElevation;
      const offsetZ = Math.cos(this.cameraYaw) * Math.cos(orbitPitch) * cinematicDist;

      const desiredPos = new THREE.Vector3(
        target.x + offsetX,
        target.y + offsetY,
        target.z + offsetZ
      );

      // Smooth camera position interpolation
      this.camera.position.lerp(desiredPos, Math.min(1, delta * 4.5));

      // Smooth look-at tracking on player
      this.cinematicTarget.lerp(target, Math.min(1, delta * 6.0));
      this.camera.lookAt(this.cinematicTarget);
    } else {
      // 3. THIRD-PERSON FOLLOW: Responsive follow camera with manual orbit
      if (this.playerRig?.head) this.playerRig.head.visible = true;
      const offsetX = Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance;
      const offsetY = Math.sin(this.cameraPitch) * this.cameraDistance;
      const offsetZ = Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance;

      const desiredPos = new THREE.Vector3(
        target.x + offsetX,
        target.y + offsetY,
        target.z + offsetZ
      );

      // Responsive interpolation for smooth gameplay tracking
      this.camera.position.lerp(desiredPos, Math.min(1, delta * 14.0));
      this.camera.lookAt(target);
    }
  }

  // -------------------------------------------------------------------------
  // DYNAMIC SKYBOX & WEATHER CONTROLS
  // -------------------------------------------------------------------------
  public setWeather(condition: WeatherCondition) {
    this.skybox.isAutoCycling = false;
    this.skybox.setCondition(condition, true);
    const label = condition === 'day' ? '☀️ Ensolarado' : condition === 'night' ? '🌙 Noite Estrelada' : '🌧️ Chuva & Tempestade';
    this.callbacks.onChatMessage('CLIMA', `Tempo alterado para ${label}`, 'vip');
  }

  public cycleWeather() {
    this.skybox.cycleNextWeather();
    const cond = this.skybox.currentCondition;
    const label = cond === 'day' ? '☀️ Dia' : cond === 'night' ? '🌙 Noite' : '🌧️ Chuva';
    this.callbacks.onChatMessage('CLIMA', `Tempo: ${label}`, 'vip');
  }

  public toggleWeatherAutoCycle() {
    this.skybox.toggleAutoCycle();
    const isAuto = this.skybox.isAutoCycling;
    this.callbacks.onChatMessage('CLIMA', isAuto ? '🔄 Ciclo dinâmico de clima ATIVADO (Dia / Chuva / Noite)' : '⏸️ Ciclo dinâmico pausado', 'vip');
  }

  public getWeatherCondition(): WeatherCondition {
    return this.skybox.currentCondition;
  }

  public isWeatherAutoCycling(): boolean {
    return this.skybox.isAutoCycling;
  }

  public dispose() {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.playerRig.dispose?.();
    this.skybox.dispose();
    this.renderer.dispose();
    if (this.container && this.renderer.domElement) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
