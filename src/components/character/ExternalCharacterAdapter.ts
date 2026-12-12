/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { AvatarConfig } from '../../types/game';
import { CachedCharacterAsset, characterAssetLoader } from './CharacterAssetLoader';
import {
  CharacterAttachmentSlot,
  CharacterAttachmentSockets,
  createStandardSocketsForExternalModel,
  ExternalBoneMapping,
  SocketTransformConfig,
} from './CharacterAttachments';
import {
  buildAccessory,
  buildEquippedToolGroup,
  buildHat,
  buildPet,
  CharacterRig,
  createFlashlightRig,
  createInkBackpackRig,
} from './CharacterMesh';
import { applySkinCostume, removeSkinCostume } from './CostumeBuilder';

export type CanonicalCharacterAnimation =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'attack'
  | 'dance'
  | 'wave'
  | 'cheer'
  | 'sit';

export type ExternalClipMapping = Partial<Record<CanonicalCharacterAnimation, string | string[]>>;

export interface ExternalCharacterRigOptions {
  /** Target visual height in world units so feet & head match GameEngine's 4.2-tall collider (default: 3.85). */
  targetHeight?: number;
  /** Optional explicit uniform scale multiplier instead of auto-fitting to targetHeight. */
  scaleOverride?: number;
  /** Optional model Y rotation offset in radians (e.g. Math.PI if exported facing -Z). */
  rotationYOffset?: number;
  /** Default cross-fade duration in seconds (default: 0.18). */
  crossFadeDuration?: number;
  /** Optional animation clip name mapping overrides. */
  clipMapping?: ExternalClipMapping;
  /** Optional bone name mapping overrides for attachment discovery. */
  boneMapping?: ExternalBoneMapping;
  /** Optional local position/rotation/scale calibration per standardized socket. */
  socketTransforms?: Partial<Record<CharacterAttachmentSlot, SocketTransformConfig>>;
  /** Accent hex color used for shatter debris particles when defeated. */
  debrisColor?: string;
}

export interface ExternalCharacterRig extends CharacterRig {
  isExternalModel: true;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<CanonicalCharacterAnimation, THREE.AnimationAction>>;
  attachmentSockets: CharacterAttachmentSockets;
  getActiveAnimationState: () => CanonicalCharacterAnimation | null;
  getResolvedAnimationClips: () => Partial<Record<CanonicalCharacterAnimation, string>>;
}

const DEFAULT_TARGET_HEIGHT = 3.85;
const DEFAULT_CROSSFADE = 0.18;

const DEFAULT_CLIP_ALIASES: Record<CanonicalCharacterAnimation, string[]> = {
  idle: ['idle', 'stand', 'breathing', 'idle_01', 'a_idle', 'tpose'],
  walk: ['walk', 'walking', 'walk_loop', 'move_walk', 'locomotion_walk'],
  run: ['run', 'running', 'sprint', 'jog', 'run_loop', 'locomotion_run'],
  jump: ['jump', 'jumping', 'air', 'fall', 'jump_loop', 'jump_up'],
  attack: ['attack', 'slash', 'swing', 'punch', 'hit', 'melee', 'sword_attack'],
  dance: ['dance', 'dancing', 'emote_dance', 'boogie'],
  wave: ['wave', 'waving', 'hello', 'greet', 'emote_wave'],
  cheer: ['cheer', 'cheering', 'celebrate', 'victory', 'win', 'emote_cheer'],
  sit: ['sit', 'sitting', 'seated', 'drive', 'driving', 'emote_sit'],
};

function findMatchingClip(
  clips: THREE.AnimationClip[],
  canonical: CanonicalCharacterAnimation,
  override?: string | string[]
): THREE.AnimationClip | null {
  if (!clips || clips.length === 0) return null;

  const customList = override
    ? Array.isArray(override)
      ? override
      : [override]
    : [];
  const aliases = [...customList, ...DEFAULT_CLIP_ALIASES[canonical]];

  // 1. Exact case-insensitive match
  for (const alias of aliases) {
    const target = alias.toLowerCase();
    const match = clips.find((c) => c.name.trim().toLowerCase() === target);
    if (match) return match;
  }

  // 2. Substring match (e.g., "Armature|Run_Cycle" matches "run")
  for (const alias of aliases) {
    const target = alias.toLowerCase();
    const match = clips.find((c) => c.name.trim().toLowerCase().includes(target));
    if (match) return match;
  }

  return null;
}

export function createExternalCharacterRig(
  asset: CachedCharacterAsset,
  initialConfig: AvatarConfig,
  options: ExternalCharacterRigOptions = {}
): ExternalCharacterRig {
  const root = new THREE.Group();
  root.name = 'ExternalBlockBuildersCharacter';

  const config: AvatarConfig = { ...initialConfig };
  const targetHeight = options.targetHeight ?? DEFAULT_TARGET_HEIGHT;
  const crossFadeDefault = options.crossFadeDuration ?? DEFAULT_CROSSFADE;

  // Clone via SkeletonUtils so SkinnedMesh skeletons remain isolated per character
  const modelClone = characterAssetLoader.cloneAssetScene(asset);
  const modelPivot = new THREE.Group();
  modelPivot.name = 'ExternalModelPivot';
  modelPivot.add(modelClone);

  // Normalize height, center X/Z, and place feet flush at y = 0
  modelClone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(modelClone);
  let normalizedHeight = targetHeight;

  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale =
      options.scaleOverride !== undefined
        ? options.scaleOverride
        : size.y > 0.001
        ? targetHeight / size.y
        : 1;

    modelClone.scale.multiplyScalar(scale);
    modelClone.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );
    normalizedHeight = size.y > 0.001 ? size.y * scale : targetHeight;
  }

  if (options.rotationYOffset) {
    modelClone.rotation.y += options.rotationYOffset;
  }

  root.add(modelPivot);

  // Standardized attachment sockets & bone proxies
  const attachmentSetup = createStandardSocketsForExternalModel(
    root,
    modelClone,
    normalizedHeight,
    {
      boneMapping: options.boneMapping,
      socketTransforms: options.socketTransforms,
    }
  );
  const sockets = attachmentSetup.sockets;
  const limbGroups = attachmentSetup.limbGroups;

  // Dedicated mount groups parented to standardized sockets
  const hatGroup = new THREE.Group();
  hatGroup.name = 'ExternalHatMount';
  sockets.head.add(hatGroup);

  const accessoryGroup = new THREE.Group();
  accessoryGroup.name = 'ExternalAccessoryMount';
  sockets.back.add(accessoryGroup);

  const toolMount = sockets.rightHand;

  const coilMount = new THREE.Group();
  coilMount.name = 'ExternalCoilMount';
  sockets.chest.add(coilMount);

  // Gameplay attachments (Splash ink tank & Zombie flashlight)
  const inkPackRig = createInkBackpackRig();
  inkPackRig.group.position.set(0, 0, 0.24);
  sockets.back.add(inkPackRig.group);

  const flashlightRig = createFlashlightRig();
  flashlightRig.group.position.set(0, 0, 0);
  sockets.chest.add(flashlightRig.group);

  // Initial config accessories / pets / hats
  let petGroup: THREE.Group | null = null;
  if (config.pet !== 'none') {
    petGroup = buildPet(config.pet);
    sockets.pet.add(petGroup);
  }
  buildHat(hatGroup, config.hat);
  buildAccessory(accessoryGroup, config.accessory);

  // -------------------------------------------------------------------------
  // AnimationMixer & AnimationAction State Machine
  // -------------------------------------------------------------------------
  const mixer = new THREE.AnimationMixer(modelClone);
  const actions: Partial<Record<CanonicalCharacterAnimation, THREE.AnimationAction>> = {};
  const resolvedClipNames: Partial<Record<CanonicalCharacterAnimation, string>> = {};

  const canonicalStates: CanonicalCharacterAnimation[] = [
    'idle',
    'walk',
    'run',
    'jump',
    'attack',
    'dance',
    'wave',
    'cheer',
    'sit',
  ];

  canonicalStates.forEach((state) => {
    const clip = findMatchingClip(asset.animations, state, options.clipMapping?.[state]);
    if (clip) {
      const action = mixer.clipAction(clip);
      if (state === 'attack') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = false;
      } else if (state === 'jump') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      actions[state] = action;
      resolvedClipNames[state] = clip.name;
    }
  });

  // Fallback: if GLB has animations but none matched 'idle', bind the first clip as 'idle'
  if (!actions.idle && asset.animations.length > 0) {
    const firstClip = asset.animations[0];
    const fallbackAction = mixer.clipAction(firstClip);
    fallbackAction.setLoop(THREE.LoopRepeat, Infinity);
    actions.idle = fallbackAction;
    resolvedClipNames.idle = firstClip.name;
  }

  let currentAnimState: CanonicalCharacterAnimation | null = null;
  let currentAction: THREE.AnimationAction | null = null;
  let isAttackPlaying = false;
  let attackFallbackRemaining = 0;
  let isDriving = false;
  let locomotionSpeedRatio = 1.0;
  let lastAnimTime: number | null = null;

  const transitionToState = (
    targetState: CanonicalCharacterAnimation,
    fadeDuration: number = crossFadeDefault
  ) => {
    // Resolve best available action with graceful fallback
    let resolvedState: CanonicalCharacterAnimation = targetState;
    if (!actions[resolvedState]) {
      if (resolvedState === 'walk' && actions.run) resolvedState = 'run';
      else if (resolvedState === 'run' && actions.walk) resolvedState = 'walk';
      else if (resolvedState !== 'idle' && actions.idle) resolvedState = 'idle';
    }

    const nextAction = actions[resolvedState];
    if (!nextAction) {
      currentAnimState = targetState;
      return;
    }

    if (currentAction === nextAction && currentAnimState === resolvedState) {
      if (resolvedState === 'attack') {
        nextAction.reset().play();
      }
      return;
    }

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (currentAction && currentAction !== nextAction) {
      currentAction.crossFadeTo(nextAction, fadeDuration, true);
    } else {
      nextAction.fadeIn(fadeDuration);
    }

    currentAction = nextAction;
    currentAnimState = resolvedState;
  };

  const onMixerFinished = (e: { action: THREE.AnimationAction }) => {
    if (actions.attack && e.action === actions.attack) {
      isAttackPlaying = false;
      attackFallbackRemaining = 0;
    }
  };
  mixer.addEventListener('finished', onMixerFinished);

  // Start in Idle immediately so initial T-pose is avoided
  if (actions.idle) {
    transitionToState('idle', 0.05);
    mixer.update(0);
  }

  const triggerAttack = () => {
    isAttackPlaying = true;
    const attackClip = actions.attack?.getClip();
    attackFallbackRemaining = attackClip ? Math.max(0.2, attackClip.duration) : 0.35;
    transitionToState('attack', 0.08);
  };

  const setDrivingPose = (driving: boolean) => {
    isDriving = driving;
    if (driving) {
      transitionToState('sit', 0.14);
    }
  };

  const setLocomotionSpeed = (speedRatio: number) => {
    locomotionSpeedRatio = THREE.MathUtils.clamp(speedRatio, 0, 1);
  };

  // -------------------------------------------------------------------------
  // Shatter / Rebuild (Preserves death physics VFX)
  // -------------------------------------------------------------------------
  const shatterParts: THREE.Mesh[] = [];
  let isShattered = false;

  const shatter = (parent: THREE.Object3D) => {
    if (isShattered) return;
    isShattered = true;
    rig.isShattered = true;
    modelPivot.visible = false;

    const accentColor = new THREE.Color(options.debrisColor || config.torsoColor || '#38bdf8');
    const debrisMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });
    const headMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.headColor || '#ffcb9a'),
      roughness: 0.45,
    });

    const partsData = [
      { geom: new THREE.BoxGeometry(0.85, 0.85, 0.85), mat: headMat, pos: new THREE.Vector3(0, 3.2, 0) },
      { geom: new THREE.BoxGeometry(0.95, 1.0, 0.55), mat: debrisMat, pos: new THREE.Vector3(0, 2.0, 0) },
      { geom: new THREE.SphereGeometry(0.22, 8, 8), mat: debrisMat, pos: new THREE.Vector3(0.55, 2.1, 0) },
      { geom: new THREE.SphereGeometry(0.22, 8, 8), mat: debrisMat, pos: new THREE.Vector3(-0.55, 2.1, 0) },
      { geom: new THREE.CapsuleGeometry(0.18, 0.45, 4, 8), mat: debrisMat, pos: new THREE.Vector3(0.25, 0.9, 0) },
      { geom: new THREE.CapsuleGeometry(0.18, 0.45, 4, 8), mat: debrisMat, pos: new THREE.Vector3(-0.25, 0.9, 0) },
    ];

    root.updateMatrixWorld(true);
    partsData.forEach((p) => {
      const m = new THREE.Mesh(p.geom, p.mat);
      m.castShadow = true;
      const worldPos = p.pos.clone().applyMatrix4(root.matrixWorld);
      m.position.copy(worldPos);
      m.userData.vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        Math.random() * 8 + 4,
        (Math.random() - 0.5) * 8
      );
      m.userData.rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
      parent.add(m);
      shatterParts.push(m);
    });
  };

  const rebuild = (parent: THREE.Object3D) => {
    isShattered = false;
    rig.isShattered = false;
    modelPivot.visible = true;
    shatterParts.forEach((m) => {
      parent.remove(m);
      m.geometry.dispose();
    });
    shatterParts.length = 0;
  };

  // -------------------------------------------------------------------------
  // Per-frame animation update (compatible with GameEngine & SkinShowroom3D)
  // -------------------------------------------------------------------------
  const updateAnimation = (
    time: number,
    isMoving: boolean,
    isJumping: boolean,
    isEmoting: string | null,
    isAttacking: boolean,
    moveSpeedRatio?: number
  ) => {
    const delta =
      lastAnimTime === null || time < lastAnimTime
        ? 0.016
        : THREE.MathUtils.clamp(time - lastAnimTime, 0, 0.1);
    lastAnimTime = time;

    if (moveSpeedRatio !== undefined) {
      locomotionSpeedRatio = THREE.MathUtils.clamp(moveSpeedRatio, 0, 1);
    }

    if (isShattered) {
      shatterParts.forEach((m) => {
        const vel = m.userData.vel as THREE.Vector3;
        const rotVel = m.userData.rotVel as THREE.Vector3;
        vel.y -= 20 * 0.016;
        m.position.addScaledVector(vel, 0.016);
        m.rotation.x += rotVel.x * 0.016;
        m.rotation.y += rotVel.y * 0.016;
        m.rotation.z += rotVel.z * 0.016;
        if (m.position.y < 0.3) {
          m.position.y = 0.3;
          vel.y = -vel.y * 0.4;
          vel.x *= 0.8;
          vel.z *= 0.8;
        }
      });
      return;
    }

    // Floating companion pet bob
    if (petGroup) {
      petGroup.position.set(
        Math.sin(time * 2) * 0.35,
        Math.cos(time * 3) * 0.18,
        Math.cos(time * 2) * 0.35
      );
      petGroup.rotation.y = Math.sin(time * 2) * 0.3;
    }

    if (coilMount.children.length > 0) {
      coilMount.rotation.y = time * 5;
    }

    if (isAttacking) {
      triggerAttack();
    }

    if (isAttackPlaying) {
      attackFallbackRemaining -= delta;
      if (attackFallbackRemaining <= 0) {
        isAttackPlaying = false;
      }
    }

    let desiredState: CanonicalCharacterAnimation = 'idle';

    if (isDriving) {
      desiredState = 'sit';
    } else if (isAttackPlaying && actions.attack) {
      desiredState = 'attack';
    } else if (
      isEmoting === 'dance' ||
      isEmoting === 'wave' ||
      isEmoting === 'cheer' ||
      isEmoting === 'sit'
    ) {
      desiredState = isEmoting;
    } else if (isJumping) {
      desiredState = 'jump';
    } else if (isMoving) {
      desiredState = locomotionSpeedRatio < 0.55 && actions.walk ? 'walk' : 'run';
    } else {
      desiredState = 'idle';
    }

    const fade = desiredState === 'jump' || desiredState === 'attack' ? 0.08 : crossFadeDefault;
    transitionToState(desiredState, fade);

    // Adjust playback speed slightly when walking/running if using a shared clip
    if (currentAction && (desiredState === 'walk' || desiredState === 'run')) {
      const rate =
        desiredState === 'walk' && !actions.walk
          ? Math.max(0.55, locomotionSpeedRatio)
          : 1.0;
      currentAction.setEffectiveTimeScale(rate);
    }

    if (asset.animations.length > 0) {
      mixer.update(delta);
    } else {
      // Minimal subtle locomotion bob if an un-animated static test GLB is loaded
      if (isMoving && !isJumping) {
        modelPivot.position.y = Math.abs(Math.sin(time * 10)) * 0.08;
        modelPivot.rotation.x = 0.06;
      } else {
        modelPivot.position.y = THREE.MathUtils.lerp(modelPivot.position.y, 0, 0.2);
        modelPivot.rotation.x = THREE.MathUtils.lerp(modelPivot.rotation.x, 0, 0.2);
      }
    }
  };

  // -------------------------------------------------------------------------
  // Tool & Skin Customization
  // -------------------------------------------------------------------------
  let equippedToolMesh: THREE.Group | null = null;

  const setEquippedTool = (toolId: string | null, accentColorHex: number = 0xf97316) => {
    while (toolMount.children.length > 0) {
      toolMount.remove(toolMount.children[0]);
    }
    while (coilMount.children.length > 0) {
      coilMount.remove(coilMount.children[0]);
    }
    equippedToolMesh = null;
    rig.equippedToolMesh = null;

    if (!toolId) return;

    const built = buildEquippedToolGroup(toolId, accentColorHex);
    if (!built) return;

    if (built.mount === 'coil') {
      coilMount.add(built.mesh);
    } else {
      toolMount.add(built.mesh);
    }
    equippedToolMesh = built.mesh;
    rig.equippedToolMesh = built.mesh;
  };

  const setEquippedSkin = (skinId: string | null) => {
    config.equippedSkinId = skinId;
    applySkinCostume(rig, skinId);
  };

  const updateConfig = (newCfg: AvatarConfig) => {
    Object.assign(config, newCfg);
    buildHat(hatGroup, newCfg.hat);
    buildAccessory(accessoryGroup, newCfg.accessory);

    if (petGroup) {
      sockets.pet.remove(petGroup);
      petGroup = null;
      rig.petGroup = null;
    }
    if (newCfg.pet !== 'none') {
      petGroup = buildPet(newCfg.pet);
      sockets.pet.add(petGroup);
      rig.petGroup = petGroup;
    }

    setEquippedSkin(newCfg.equippedSkinId || null);
  };

  const dispose = () => {
    mixer.removeEventListener('finished', onMixerFinished);
    mixer.stopAllAction();
    mixer.uncacheRoot(modelClone);
    removeSkinCostume(rig);
    shatterParts.forEach((m) => m.geometry.dispose());
    shatterParts.length = 0;
  };

  // Unused proxy joints to satisfy full CharacterRig contract cleanly
  const leftElbowProxy = new THREE.Group();
  leftElbowProxy.name = 'ExternalLeftElbowProxy';
  sockets.leftHand.add(leftElbowProxy);

  const rightElbowProxy = new THREE.Group();
  rightElbowProxy.name = 'ExternalRightElbowProxy';
  sockets.rightHand.add(rightElbowProxy);

  const leftKneeProxy = new THREE.Group();
  leftKneeProxy.name = 'ExternalLeftKneeProxy';
  limbGroups.leftLeg.add(leftKneeProxy);

  const rightKneeProxy = new THREE.Group();
  rightKneeProxy.name = 'ExternalRightKneeProxy';
  limbGroups.rightLeg.add(rightKneeProxy);

  const rig: ExternalCharacterRig = {
    root,
    modelRoot: modelClone,
    mixer,
    actions,
    isExternalModel: true,
    attachmentSockets: sockets,
    head: limbGroups.head,
    torso: limbGroups.torso,
    leftArm: limbGroups.leftArm,
    rightArm: limbGroups.rightArm,
    leftElbow: leftElbowProxy,
    rightElbow: rightElbowProxy,
    leftLeg: limbGroups.leftLeg,
    rightLeg: limbGroups.rightLeg,
    leftKnee: leftKneeProxy,
    rightKnee: rightKneeProxy,
    hatGroup,
    accessoryGroup,
    petGroup,
    toolMount,
    coilMount,
    equippedToolMesh,
    shatterParts,
    isShattered,
    updateAnimation,
    triggerAttack,
    shatter,
    rebuild,
    updateConfig,
    setEquippedTool,
    setEquippedSkin,
    setInkBackpack: (enabled, colorHex, fillRatio) =>
      inkPackRig.update(enabled, colorHex, fillRatio),
    setFlashlight: (enabled) => flashlightRig.setEnabled(enabled),
    setDrivingPose,
    setLocomotionSpeed,
    dispose,
    getActiveAnimationState: () => currentAnimState,
    getResolvedAnimationClips: () => ({ ...resolvedClipNames }),
  };

  if (config.equippedSkinId) {
    applySkinCostume(rig, config.equippedSkinId);
  }

  return rig;
}
