/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export type CharacterAttachmentSlot =
  | 'head'
  | 'back'
  | 'rightHand'
  | 'leftHand'
  | 'chest'
  | 'pet';

export type CharacterAttachmentSockets = Record<CharacterAttachmentSlot, THREE.Group>;

export interface SocketTransformConfig {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}

export interface ExternalBoneMapping {
  head?: string[];
  back?: string[];
  rightHand?: string[];
  leftHand?: string[];
  chest?: string[];
  torso?: string[];
  leftArm?: string[];
  rightArm?: string[];
  leftLeg?: string[];
  rightLeg?: string[];
  pet?: string[];
}

export interface ExternalAttachmentSetupResult {
  sockets: CharacterAttachmentSockets;
  resolvedBones: Partial<Record<keyof ExternalBoneMapping, THREE.Object3D>>;
  limbGroups: {
    head: THREE.Group;
    torso: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
  };
}

const DEFAULT_BONE_ALIASES: Record<keyof ExternalBoneMapping, string[]> = {
  head: [
    'Socket_Head',
    'Attach_Head',
    'HeadTop_End',
    'Head',
    'head',
    'mixamorigHead',
    'Bip01_Head',
    'J_Bip_C_Head',
  ],
  back: [
    'Socket_Back',
    'Attach_Back',
    'Back',
    'UpperChest',
    'Chest',
    'Spine2',
    'Spine_02',
    'spine.002',
    'Spine1',
    'Torso',
    'mixamorigSpine2',
    'mixamorigSpine1',
    'J_Bip_C_UpperChest',
  ],
  rightHand: [
    'Socket_RightHand',
    'Attach_RightHand',
    'RightHand',
    'Hand_R',
    'hand_r',
    'Hand.R',
    'mixamorigRightHand',
    'Bip01_R_Hand',
    'J_Bip_R_Hand',
    'RightWrist',
  ],
  leftHand: [
    'Socket_LeftHand',
    'Attach_LeftHand',
    'LeftHand',
    'Hand_L',
    'hand_l',
    'Hand.L',
    'mixamorigLeftHand',
    'Bip01_L_Hand',
    'J_Bip_L_Hand',
    'LeftWrist',
  ],
  chest: [
    'Socket_Chest',
    'Attach_Chest',
    'UpperChest',
    'Chest',
    'Spine2',
    'Spine1',
    'Torso',
    'mixamorigSpine2',
    'J_Bip_C_Chest',
  ],
  torso: [
    'Spine1',
    'Spine2',
    'Chest',
    'UpperChest',
    'Torso',
    'Hips',
    'mixamorigSpine1',
    'mixamorigHips',
    'J_Bip_C_Spine',
  ],
  leftArm: [
    'LeftUpperArm',
    'LeftArm',
    'UpperArm_L',
    'upperarm_l',
    'UpperArm.L',
    'mixamorigLeftArm',
    'J_Bip_L_UpperArm',
  ],
  rightArm: [
    'RightUpperArm',
    'RightArm',
    'UpperArm_R',
    'upperarm_r',
    'UpperArm.R',
    'mixamorigRightArm',
    'J_Bip_R_UpperArm',
  ],
  leftLeg: [
    'LeftUpperLeg',
    'LeftLeg',
    'LeftUpLeg',
    'Thigh_L',
    'thigh_l',
    'Thigh.L',
    'mixamorigLeftUpLeg',
    'J_Bip_L_UpperLeg',
  ],
  rightLeg: [
    'RightUpperLeg',
    'RightLeg',
    'RightUpLeg',
    'Thigh_R',
    'thigh_r',
    'Thigh.R',
    'mixamorigRightUpLeg',
    'J_Bip_R_UpperLeg',
  ],
  pet: ['Socket_Pet', 'Attach_Pet', 'Pet'],
};

function findNodeByAliases(
  root: THREE.Object3D,
  customAliases: string[] | undefined,
  defaultAliases: string[]
): THREE.Object3D | null {
  const candidates = [...(customAliases || []), ...defaultAliases];
  const exactMap = new Map<string, THREE.Object3D>();
  const lowerMap = new Map<string, THREE.Object3D>();

  root.traverse((obj) => {
    if (!obj.name) return;
    if (!exactMap.has(obj.name)) {
      exactMap.set(obj.name, obj);
    }
    const lower = obj.name.toLowerCase();
    if (!lowerMap.has(lower)) {
      lowerMap.set(lower, obj);
    }
  });

  for (const candidate of candidates) {
    const exact = exactMap.get(candidate);
    if (exact) return exact;
    const lower = lowerMap.get(candidate.toLowerCase());
    if (lower) return lower;
  }

  // Fuzzy suffix match (handles prefixed Mixamo/Blender namespaces like "Armature|Head")
  for (const candidate of candidates) {
    const needle = candidate.toLowerCase();
    for (const [nameLower, obj] of lowerMap.entries()) {
      if (nameLower.endsWith(needle) || nameLower.includes(`:${needle}`) || nameLower.includes(`|${needle}`)) {
        return obj;
      }
    }
  }

  return null;
}

function applySocketTransform(group: THREE.Group, cfg?: SocketTransformConfig) {
  if (!cfg) return;
  if (cfg.position) {
    group.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
  }
  if (cfg.rotation) {
    group.rotation.set(cfg.rotation[0], cfg.rotation[1], cfg.rotation[2]);
  }
  if (cfg.scale !== undefined) {
    if (typeof cfg.scale === 'number') {
      group.scale.setScalar(cfg.scale);
    } else {
      group.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
    }
  }
}

/**
 * Builds standardized attachment sockets (head, back, rightHand, leftHand, chest, pet)
 * and limb proxy groups on an external GLB/GLTF model hierarchy.
 * Compensates for parent world scale so attached tools, hats, and costumes maintain consistent sizing.
 */
export function createStandardSocketsForExternalModel(
  rigRoot: THREE.Group,
  modelRoot: THREE.Object3D,
  normalizedHeight: number,
  options: {
    boneMapping?: ExternalBoneMapping;
    socketTransforms?: Partial<Record<CharacterAttachmentSlot, SocketTransformConfig>>;
  } = {}
): ExternalAttachmentSetupResult {
  rigRoot.updateMatrixWorld(true);

  const resolvedBones: Partial<Record<keyof ExternalBoneMapping, THREE.Object3D>> = {};
  (Object.keys(DEFAULT_BONE_ALIASES) as Array<keyof ExternalBoneMapping>).forEach((key) => {
    const found = findNodeByAliases(
      modelRoot,
      options.boneMapping?.[key],
      DEFAULT_BONE_ALIASES[key]
    );
    if (found) {
      resolvedBones[key] = found;
    }
  });

  // Helper to create a socket attached either to a discovered bone or a calibrated fallback on rigRoot,
  // normalizing the local scale so world-space attachments stay 1:1 with BLOCKBUILDERS units.
  const buildSocketGroup = (
    name: string,
    bone: THREE.Object3D | undefined,
    fallbackPos: [number, number, number],
    boneLocalOffset: [number, number, number] = [0, 0, 0],
    override?: SocketTransformConfig
  ): THREE.Group => {
    const socket = new THREE.Group();
    socket.name = name;

    if (bone) {
      bone.add(socket);
      const worldScale = new THREE.Vector3(1, 1, 1);
      bone.getWorldScale(worldScale);
      const invX = Math.abs(worldScale.x) > 0.0001 ? 1 / worldScale.x : 1;
      const invY = Math.abs(worldScale.y) > 0.0001 ? 1 / worldScale.y : 1;
      const invZ = Math.abs(worldScale.z) > 0.0001 ? 1 / worldScale.z : 1;
      socket.scale.set(invX, invY, invZ);
      socket.position.set(
        boneLocalOffset[0] * invX,
        boneLocalOffset[1] * invY,
        boneLocalOffset[2] * invZ
      );
    } else {
      rigRoot.add(socket);
      socket.position.set(fallbackPos[0], fallbackPos[1], fallbackPos[2]);
    }

    if (override) {
      applySocketTransform(socket, override);
    }
    return socket;
  };

  const h = normalizedHeight;

  const headAnchor = buildSocketGroup(
    'BB_Limb_head',
    resolvedBones.head,
    [0, h * 0.78, 0]
  );
  const torsoAnchor = buildSocketGroup(
    'BB_Limb_torso',
    resolvedBones.torso || resolvedBones.chest,
    [0, h * 0.52, 0]
  );
  const leftArmAnchor = buildSocketGroup(
    'BB_Limb_leftArm',
    resolvedBones.leftArm,
    [0.58, h * 0.58, 0]
  );
  const rightArmAnchor = buildSocketGroup(
    'BB_Limb_rightArm',
    resolvedBones.rightArm,
    [-0.58, h * 0.58, 0]
  );
  const leftLegAnchor = buildSocketGroup(
    'BB_Limb_leftLeg',
    resolvedBones.leftLeg,
    [0.24, h * 0.28, 0]
  );
  const rightLegAnchor = buildSocketGroup(
    'BB_Limb_rightLeg',
    resolvedBones.rightLeg,
    [-0.24, h * 0.28, 0]
  );

  // Standardized gameplay/cosmetic sockets
  const headSocket = buildSocketGroup(
    'BB_Socket_head',
    resolvedBones.head,
    [0, h * 0.80, 0],
    [0, 0.14, 0],
    options.socketTransforms?.head
  );

  const backSocket = buildSocketGroup(
    'BB_Socket_back',
    resolvedBones.back || resolvedBones.torso,
    [0, h * 0.54, -0.34],
    [0, 0.05, -0.30],
    options.socketTransforms?.back
  );

  const rightHandSocket = buildSocketGroup(
    'BB_Socket_rightHand',
    resolvedBones.rightHand || resolvedBones.rightArm,
    [-0.64, h * 0.40, 0.22],
    [0, -0.06, 0.08],
    options.socketTransforms?.rightHand
  );

  const leftHandSocket = buildSocketGroup(
    'BB_Socket_leftHand',
    resolvedBones.leftHand || resolvedBones.leftArm,
    [0.64, h * 0.40, 0.22],
    [0, -0.06, 0.08],
    options.socketTransforms?.leftHand
  );

  const chestSocket = buildSocketGroup(
    'BB_Socket_chest',
    resolvedBones.chest || resolvedBones.torso,
    [0, h * 0.54, 0.28],
    [0, 0.05, 0.22],
    options.socketTransforms?.chest
  );

  const petSocket = buildSocketGroup(
    'BB_Socket_pet',
    resolvedBones.pet,
    [1.45, h * 0.72, -0.35],
    [0, 0, 0],
    options.socketTransforms?.pet
  );

  return {
    sockets: {
      head: headSocket,
      back: backSocket,
      rightHand: rightHandSocket,
      leftHand: leftHandSocket,
      chest: chestSocket,
      pet: petSocket,
    },
    resolvedBones,
    limbGroups: {
      head: headAnchor,
      torso: torsoAnchor,
      leftArm: leftArmAnchor,
      rightArm: rightArmAnchor,
      leftLeg: leftLegAnchor,
      rightLeg: rightLegAnchor,
    },
  };
}

/**
 * Exposes the exact same standardized socket map on existing procedural CharacterRig instances
 * without moving or altering any existing procedural geometry.
 */
export function attachStandardSocketsToProceduralRig(parts: {
  root: THREE.Group;
  head: THREE.Group;
  torso: THREE.Object3D;
  leftElbow: THREE.Group;
  toolMount: THREE.Group;
}): CharacterAttachmentSockets {
  const headSocket = new THREE.Group();
  headSocket.name = 'BB_Socket_head';
  parts.head.add(headSocket);

  const backSocket = new THREE.Group();
  backSocket.name = 'BB_Socket_back';
  backSocket.position.set(0, 0, -0.28);
  parts.torso.add(backSocket);

  const rightHandSocket = parts.toolMount;

  const leftHandSocket = new THREE.Group();
  leftHandSocket.name = 'BB_Socket_leftHand';
  leftHandSocket.position.set(0, -0.46, 0.14);
  parts.leftElbow.add(leftHandSocket);

  const chestSocket = new THREE.Group();
  chestSocket.name = 'BB_Socket_chest';
  chestSocket.position.set(0, 0.1, 0.28);
  parts.torso.add(chestSocket);

  const petSocket = new THREE.Group();
  petSocket.name = 'BB_Socket_pet';
  parts.root.add(petSocket);

  return {
    head: headSocket,
    back: backSocket,
    rightHand: rightHandSocket,
    leftHand: leftHandSocket,
    chest: chestSocket,
    pet: petSocket,
  };
}

export function disposeAttachedObject(object: THREE.Object3D) {
  object.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) mesh.geometry.dispose();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m?.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
}

export function clearCharacterSlot(
  sockets: CharacterAttachmentSockets | undefined,
  slot: CharacterAttachmentSlot,
  dispose = true
) {
  const container = sockets?.[slot];
  if (!container) return;
  while (container.children.length > 0) {
    const child = container.children[0];
    container.remove(child);
    if (dispose) {
      disposeAttachedObject(child);
    }
  }
}

export function attachToCharacterSlot(
  sockets: CharacterAttachmentSockets | undefined,
  slot: CharacterAttachmentSlot,
  object: THREE.Object3D,
  options: { clearExisting?: boolean; disposeCleared?: boolean } = {}
): boolean {
  const container = sockets?.[slot];
  if (!container) return false;
  if (options.clearExisting) {
    clearCharacterSlot(sockets, slot, options.disposeCleared !== false);
  }
  container.add(object);
  return true;
}
