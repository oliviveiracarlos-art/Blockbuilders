import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { AvatarConfig, OfficialCharacterId } from '../../types/game';
import { createFaceTexture } from '../../textures/proceduralTextures';
import { applySkinCostume } from './CostumeBuilder';
import {
  attachStandardSocketsToProceduralRig,
  CharacterAttachmentSockets,
} from './CharacterAttachments';

export interface CharacterRig {
  root: THREE.Group;
  head: THREE.Group;
  torso: THREE.Object3D;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  hatGroup: THREE.Group;
  accessoryGroup: THREE.Group;
  petGroup: THREE.Group | null;
  toolMount: THREE.Group;
  coilMount: THREE.Group;
  equippedToolMesh: THREE.Group | null;
  shatterParts: THREE.Mesh[];
  isShattered: boolean;
  isExternalModel?: boolean;
  attachmentSockets?: CharacterAttachmentSockets;
  updateAnimation: (
    time: number,
    isMoving: boolean,
    isJumping: boolean,
    isEmoting: string | null,
    isAttacking: boolean,
    moveSpeedRatio?: number
  ) => void;
  triggerAttack: () => void;
  shatter: (parent: THREE.Object3D) => void;
  rebuild: (parent: THREE.Object3D) => void;
  updateConfig: (newConfig: AvatarConfig) => void;
  setEquippedTool: (toolId: string | null, accentColorHex?: number) => void;
  setEquippedSkin: (skinId: string | null) => void;
  setInkBackpack: (enabled: boolean, colorHex?: number, fillRatio?: number) => void;
  setFlashlight: (enabled: boolean) => void;
  setDrivingPose?: (isDriving: boolean) => void;
  setLocomotionSpeed?: (speedRatio: number) => void;
  dispose?: () => void;
}

const TORSO_BASE_Y = 2.02;

function getOfficialBaseColors(charId: OfficialCharacterId) {
  switch (charId) {
    case 'char1': // Zoe
      return {
        head: '#ffcb9a',
        torso: '#1d4ed8',
        leftArm: '#1d4ed8',
        rightArm: '#1d4ed8',
        leftLeg: '#1f2937',
        rightLeg: '#1f2937',
      };
    case 'char2': // Beto
      return {
        head: '#ffcb9a',
        torso: '#f97316',
        leftArm: '#2563eb',
        rightArm: '#2563eb',
        leftLeg: '#1e3a5f',
        rightLeg: '#1e3a5f',
      };
    case 'char3': // Lara
      return {
        head: '#ffcb9a',
        torso: '#f472b6',
        leftArm: '#f472b6',
        rightArm: '#f472b6',
        leftLeg: '#6b21a8',
        rightLeg: '#6b21a8',
      };
    case 'char4': // Mia
      return {
        head: '#ffcb9a',
        torso: '#7cc242',
        leftArm: '#7cc242',
        rightArm: '#7cc242',
        leftLeg: '#3b6ca8',
        rightLeg: '#3b6ca8',
      };
    case 'char5': // Theo
      return {
        head: '#ffcb9a',
        torso: '#49b928',
        leftArm: '#49b928',
        rightArm: '#49b928',
        leftLeg: '#5c3c22',
        rightLeg: '#5c3c22',
      };
    case 'char6': // Lucas
      return {
        head: '#ffcb9a',
        torso: '#0284c7',
        leftArm: '#0284c7',
        rightArm: '#0284c7',
        leftLeg: '#b89668',
        rightLeg: '#b89668',
      };
    case 'char7': // Kael
      return {
        head: '#ffcb9a',
        torso: '#7e3af2',
        leftArm: '#7e3af2',
        rightArm: '#7e3af2',
        leftLeg: '#1e3a5f',
        rightLeg: '#1e3a5f',
      };
    default:
      return {
        head: '#ffcb9a',
        torso: '#49b928',
        leftArm: '#49b928',
        rightArm: '#49b928',
        leftLeg: '#5c3c22',
        rightLeg: '#5c3c22',
      };
  }
}

// ---------------------------------------------------------------------------
// SIGNATURE BLOCKBUILDERS SOFTLY-BEVELED BLOCK GEOMETRY HELPERS
// ---------------------------------------------------------------------------

function createBlockHeadGeometry(): THREE.BufferGeometry {
  return new RoundedBoxGeometry(1.16, 1.04, 1.02, 4, 0.08);
}

function createBlockFaceOverlayGeometry(): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(1.02, 0.94, 4, 4);
  geom.translate(0, 0, 0.514);
  return geom;
}

function createBlockTorsoGeometry(charId: OfficialCharacterId): THREE.BufferGeometry {
  const isSlim = charId === 'char1' || charId === 'char3' || charId === 'char4';
  const w = isSlim ? 0.84 : 0.92;
  return new RoundedBoxGeometry(w, 0.92, 0.56, 3, 0.06);
}

function createBlockLimbGeometry(w: number, h: number, d: number, yShift = 0): THREE.BufferGeometry {
  const geom = new RoundedBoxGeometry(w, h, d, 3, 0.045);
  geom.translate(0, -h * 0.5 + yShift, 0);
  return geom;
}

function createCurvedHairLockGeom(
  length: number,
  width: number,
  thickness: number,
  bendZ: number,
  bendX: number,
  tipRatio = 0.08
): THREE.BufferGeometry {
  const segsY = 7;
  const segsR = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const t = iy / segsY;
    const taper = t < 0.2 ? 0.85 + t : Math.max(tipRatio, Math.pow(1 - (t - 0.15) / 0.85, 0.85));
    const w = width * 0.5 * taper;
    const th = thickness * 0.5 * taper;
    const cy = -t * length;
    const cz = bendZ * t * t;
    const cx = bendX * t * t;

    for (let ir = 0; ir <= segsR; ir++) {
      const a = (ir / segsR) * Math.PI * 2;
      const vx = cx + Math.cos(a) * w;
      const vz = cz + Math.sin(a) * th;
      positions.push(vx, cy, vz);
    }
  }

  const stride = segsR + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ir = 0; ir < segsR; ir++) {
      const a = iy * stride + ir;
      const b = a + 1;
      const c = (iy + 1) * stride + ir;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createBlockHandMesh(
  skinMat: THREE.Material,
  isLeft: boolean,
  gloveMat?: THREE.Material
): THREE.Group {
  const hand = new THREE.Group();
  const palmMat = gloveMat || skinMat;
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.22, 0.20, 3, 0.04), palmMat);
  palm.castShadow = true;
  hand.add(palm);

  // Sculpted block thumb on inner side
  const dir = isLeft ? -1 : 1;
  const thumb = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.13, 0.09, 2, 0.02), skinMat);
  thumb.position.set(dir * 0.11, -0.02, 0.06);
  thumb.rotation.z = dir * -0.3;
  hand.add(thumb);

  return hand;
}

function createWorkBootMesh(bootColor: number, trimColor: number, soleColor = 0x3b2314): THREE.Group {
  const boot = new THREE.Group();
  const upperMat = new THREE.MeshStandardMaterial({ color: bootColor, roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.55 });
  const soleMat = new THREE.MeshStandardMaterial({ color: soleColor, roughness: 0.8 });

  // Thick lug sole (anchors at y = -0.18 so total leg = -1.52..0 touches y = 0!)
  const sole = new THREE.Mesh(new RoundedBoxGeometry(0.39, 0.10, 0.52, 2, 0.025), soleMat);
  sole.position.set(0, -0.14, 0.06);
  sole.castShadow = true;
  boot.add(sole);

  // Main boot body
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.37, 0.24, 0.49, 3, 0.045), upperMat);
  body.position.set(0, -0.02, 0.05);
  body.castShadow = true;
  boot.add(body);

  // Collar cuff
  const cuff = new THREE.Mesh(new RoundedBoxGeometry(0.39, 0.11, 0.40, 2, 0.03), trimMat);
  cuff.position.set(0, 0.13, 0.01);
  boot.add(cuff);

  // Front lace straps
  const lace = new THREE.Mesh(new RoundedBoxGeometry(0.20, 0.12, 0.06, 2, 0.015), soleMat);
  lace.position.set(0, 0.06, 0.22);
  boot.add(lace);

  return boot;
}

// ---------------------------------------------------------------------------
// MAIN CHARACTER BUILDER
// ---------------------------------------------------------------------------

export function createCharacter(config: AvatarConfig): CharacterRig {
  const root = new THREE.Group();
  root.name = 'ClimbieCharacter';

  const officialId: OfficialCharacterId = config.officialCharacterId || 'char1';
  const baseColors = getOfficialBaseColors(officialId);

  const createSkinOrClothMat = (color: string, roughness = 0.48) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness,
      metalness: 0.06,
    });

  // 1. Beveled Block Torso Core (pivot at y = TORSO_BASE_Y so boots touch y = 0)
  let torsoGeom = createBlockTorsoGeometry(officialId);
  const torsoMat = createSkinOrClothMat(
    config.officialCharacterId ? baseColors.torso : config.torsoColor,
    0.70
  );
  const torso = new THREE.Mesh(torsoGeom, torsoMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torso.position.y = TORSO_BASE_Y;
  root.add(torso);

  // Neck joint
  const skinColor = config.officialCharacterId ? baseColors.head : config.headColor;
  const neckMat = createSkinOrClothMat(skinColor, 0.44);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.22, 16), neckMat);
  neckMesh.position.set(0, 0.50, 0);
  neckMesh.castShadow = true;
  torso.add(neckMesh);

  // 2. Signature Softly-Beveled Block Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.06, 0);
  torso.add(headGroup);

  const headGeom = createBlockHeadGeometry();
  const headMat = createSkinOrClothMat(skinColor, 0.42);
  const headMesh = new THREE.Mesh(headGeom, headMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Rounded Block Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.24, 0.18, 2, 0.04), headMat);
    ear.position.set(side * 0.59, -0.05, 0);
    headGroup.add(ear);
  });

  // Crisp Conformal Front Face Overlay (eyes, brows, blush/freckles, big smile)
  const faceTexture = createFaceTexture(config.face, officialId);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.3,
    metalness: 0.02,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const faceOverlayGeom = createBlockFaceOverlayGeometry();
  const faceOverlayMesh = new THREE.Mesh(faceOverlayGeom, faceMat);
  headGroup.add(faceOverlayMesh);

  // Signature Hair & Headgear Group
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);
  buildClimbieHair(hairGroup, config.hat, officialId);

  // Hat Group attached to head
  const hatGroup = new THREE.Group();
  hatGroup.scale.setScalar(0.95);
  hatGroup.position.y = 0.08;
  headGroup.add(hatGroup);

  // Accessory Group attached to torso
  const accessoryGroup = new THREE.Group();
  torso.add(accessoryGroup);

  // 3. Articulated Block Arms (Shoulder -> Sleeve -> Elbow -> Forearm -> Block Hand)
  const leftArmMat = createSkinOrClothMat(
    config.officialCharacterId ? baseColors.leftArm : config.leftArmColor,
    0.58
  );
  const rightArmMat = createSkinOrClothMat(
    config.officialCharacterId ? baseColors.rightArm : config.rightArmColor,
    0.58
  );
  const skinArmMat = createSkinOrClothMat(skinColor, 0.44);

  const buildArticulatedArm = (isLeft: boolean, armMat: THREE.MeshStandardMaterial) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(isLeft ? 0.62 : -0.62, 0.32, 0);

    // Upper sleeve block
    const upperGeom = createBlockLimbGeometry(0.32, 0.44, 0.32, 0.14);
    const upperMesh = new THREE.Mesh(upperGeom, armMat);
    upperMesh.castShadow = true;
    shoulder.add(upperMesh);

    // Elbow joint
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.34, 0);
    shoulder.add(elbow);

    // Forearm skin block
    const foreGeom = createBlockLimbGeometry(0.26, 0.38, 0.26, 0.04);
    const foreMesh = new THREE.Mesh(foreGeom, skinArmMat);
    foreMesh.castShadow = true;
    elbow.add(foreMesh);

    // Block hand at wrist
    const hand = createBlockHandMesh(skinArmMat, isLeft);
    hand.position.set(0, -0.44, 0);
    elbow.add(hand);

    return { shoulder, elbow, upperMesh, foreMesh, hand };
  };

  const leftArmBuilt = buildArticulatedArm(true, leftArmMat);
  const rightArmBuilt = buildArticulatedArm(false, rightArmMat);
  const leftArmGroup = leftArmBuilt.shoulder;
  const rightArmGroup = rightArmBuilt.shoulder;
  const leftElbowGroup = leftArmBuilt.elbow;
  const rightElbowGroup = rightArmBuilt.elbow;
  torso.add(leftArmGroup);
  torso.add(rightArmGroup);

  // Tool Mount attached to right hand/wrist so bending elbow moves the tool naturally
  const toolMount = new THREE.Group();
  toolMount.position.set(0, -0.46, 0.14);
  rightElbowGroup.add(toolMount);

  // 4. Articulated Block Legs (Hip -> Thigh -> Knee -> Lower Leg -> Work Boot)
  const leftLegMat = createSkinOrClothMat(
    config.officialCharacterId ? baseColors.leftLeg : config.leftLegColor,
    0.78
  );
  const rightLegMat = createSkinOrClothMat(
    config.officialCharacterId ? baseColors.rightLeg : config.rightLegColor,
    0.78
  );

  const buildArticulatedLeg = (isLeft: boolean) => {
    const hip = new THREE.Group();
    hip.position.set(isLeft ? 0.23 : -0.23, -0.46, 0);

    const thighHolder = new THREE.Group();
    hip.add(thighHolder);

    const knee = new THREE.Group();
    knee.position.set(0, -0.70, 0);
    hip.add(knee);

    const shinHolder = new THREE.Group();
    knee.add(shinHolder);

    return { hip, knee, thighHolder, shinHolder };
  };

  const leftLegBuilt = buildArticulatedLeg(true);
  const rightLegBuilt = buildArticulatedLeg(false);
  const leftLegGroup = leftLegBuilt.hip;
  const rightLegGroup = rightLegBuilt.hip;
  const leftKneeGroup = leftLegBuilt.knee;
  const rightKneeGroup = rightLegBuilt.knee;
  torso.add(leftLegGroup);
  torso.add(rightLegGroup);

  // 5. Official BLOCKBUILDERS Outfit & Signature Props Container
  const officialOutfitGroups = {
    torso: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftElbow: new THREE.Group(),
    rightElbow: new THREE.Group(),
    leftLeg: leftLegBuilt.thighHolder,
    rightLeg: rightLegBuilt.thighHolder,
    leftShin: leftLegBuilt.shinHolder,
    rightShin: rightLegBuilt.shinHolder,
    rootProps: new THREE.Group(),
  };
  torso.add(officialOutfitGroups.torso);
  leftArmGroup.add(officialOutfitGroups.leftArm);
  rightArmGroup.add(officialOutfitGroups.rightArm);
  leftElbowGroup.add(officialOutfitGroups.leftElbow);
  rightElbowGroup.add(officialOutfitGroups.rightElbow);
  root.add(officialOutfitGroups.rootProps);

  let animateOfficialProps: ((time: number) => void) | null = buildOfficialClimbieOutfit(
    officialOutfitGroups,
    officialId,
    leftLegMat,
    rightLegMat,
    skinArmMat
  );

  // Coil Mount (around torso)
  const coilMount = new THREE.Group();
  torso.add(coilMount);

  // Pet Group
  let petGroup: THREE.Group | null = null;
  if (config.pet !== 'none') {
    petGroup = buildPet(config.pet);
    root.add(petGroup);
  }

  // Build Hat & Back Accessory
  buildHat(hatGroup, config.hat);
  buildAccessory(accessoryGroup, config.accessory);

  let equippedToolMesh: THREE.Group | null = null;
  let activeToolId: string | null = null;
  const shatterParts: THREE.Mesh[] = [];
  let isShattered = false;

  // 6. Ink Backpack Group attached cleanly to sculpted torso back (for Splash Arena)
  const inkPackRig = createInkBackpackRig();
  torso.add(inkPackRig.group);

  // 7. Flashlight / Chest Lantern (for Zombie Zone night forest)
  const flashlightRig = createFlashlightRig();
  torso.add(flashlightRig.group);

  const setInkBackpack = (enabled: boolean, colorHex: number = 0xf97316, fillRatio: number = 1) => {
    inkPackRig.update(enabled, colorHex, fillRatio);
  };

  const setFlashlight = (enabled: boolean) => {
    flashlightRig.setEnabled(enabled);
  };

  const setEquippedTool = (toolId: string | null, accentColorHex: number = 0xf97316) => {
    while (toolMount.children.length > 0) {
      toolMount.remove(toolMount.children[0]);
    }
    while (coilMount.children.length > 0) {
      coilMount.remove(coilMount.children[0]);
    }
    equippedToolMesh = null;
    activeToolId = toolId;

    if (!toolId) return;

    const built = buildEquippedToolGroup(toolId, accentColorHex);
    if (!built) return;
    if (built.mount === 'coil') {
      coilMount.add(built.mesh);
    } else {
      toolMount.add(built.mesh);
    }
    equippedToolMesh = built.mesh;
  };

  // Ragdoll shatter on death
  const shatter = (parent: THREE.Object3D) => {
    if (isShattered) return;
    isShattered = true;
    torso.visible = false;

    const partsData = [
      { geom: headGeom, mat: headMat, pos: new THREE.Vector3(0, 3.25, 0) },
      { geom: torsoGeom, mat: torsoMat, pos: new THREE.Vector3(0, TORSO_BASE_Y, 0) },
      { geom: new THREE.SphereGeometry(0.18, 10, 10), mat: leftArmMat, pos: new THREE.Vector3(0.55, 2.2, 0) },
      { geom: new THREE.SphereGeometry(0.18, 10, 10), mat: rightArmMat, pos: new THREE.Vector3(-0.55, 2.2, 0) },
      { geom: new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), mat: leftLegMat, pos: new THREE.Vector3(0.25, 0.9, 0) },
      { geom: new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), mat: rightLegMat, pos: new THREE.Vector3(-0.25, 0.9, 0) },
    ];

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
    torso.visible = true;
    shatterParts.forEach((m) => {
      parent.remove(m);
    });
    shatterParts.length = 0;
  };

  const updateConfig = (newCfg: AvatarConfig) => {
    const nextOfficialId: OfficialCharacterId = newCfg.officialCharacterId || 'char1';
    const nextBase = getOfficialBaseColors(nextOfficialId);
    const nextSkin = newCfg.officialCharacterId ? nextBase.head : newCfg.headColor;

    // Update beveled block torso geometry proportions
    torso.geometry.dispose();
    torsoGeom = createBlockTorsoGeometry(nextOfficialId);
    torso.geometry = torsoGeom;

    torsoMat.color.set(newCfg.officialCharacterId ? nextBase.torso : newCfg.torsoColor);
    headMat.color.set(nextSkin);
    neckMat.color.set(nextSkin);
    skinArmMat.color.set(nextSkin);
    leftArmMat.color.set(newCfg.officialCharacterId ? nextBase.leftArm : newCfg.leftArmColor);
    rightArmMat.color.set(newCfg.officialCharacterId ? nextBase.rightArm : newCfg.rightArmColor);
    leftLegMat.color.set(newCfg.officialCharacterId ? nextBase.leftLeg : newCfg.leftLegColor);
    rightLegMat.color.set(newCfg.officialCharacterId ? nextBase.rightLeg : newCfg.rightLegColor);

    faceMat.map = createFaceTexture(newCfg.face, nextOfficialId);
    faceMat.needsUpdate = true;

    buildHat(hatGroup, newCfg.hat);
    buildClimbieHair(hairGroup, newCfg.hat, nextOfficialId);
    animateOfficialProps = buildOfficialClimbieOutfit(
      officialOutfitGroups,
      nextOfficialId,
      leftLegMat,
      rightLegMat,
      skinArmMat
    );
    buildAccessory(accessoryGroup, newCfg.accessory);

    if (petGroup) {
      root.remove(petGroup);
      petGroup = null;
    }
    if (newCfg.pet !== 'none') {
      petGroup = buildPet(newCfg.pet);
      root.add(petGroup);
    }

    setEquippedSkin(newCfg.equippedSkinId || null);
  };

  // Glowing Slash Trail Mesh
  const slashGeom = new THREE.RingGeometry(1.4, 2.3, 16, 1, 0, Math.PI * 0.75);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeom, slashMat);
  slashArc.position.set(0, 1.8, 1.1);
  slashArc.rotation.x = Math.PI / 3;
  root.add(slashArc);

  // Articulated Multi-Joint Animation State (Matches CORRER, PULAR, DANÇAR, COMEMORAR, SENTAR)
  let swingPhase = 0;
  let attackTimer = 0;
  const attackDuration = 0.32;

  const triggerAttack = () => {
    attackTimer = attackDuration;
  };

  const resetJointsSmooth = (k = 0.25) => {
    torso.position.y = THREE.MathUtils.lerp(torso.position.y, TORSO_BASE_Y, k);
    torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, k);
    torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, k);
    torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, 0, k);
    headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0, k);
    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0, k);
  };

  const updateAnimation = (
    time: number,
    isMoving: boolean,
    isJumping: boolean,
    isEmoting: string | null,
    isAttacking: boolean,
    _moveSpeedRatio?: number
  ) => {
    if (isAttacking) {
      attackTimer = attackDuration;
    }

    if (isShattered) {
      slashArc.visible = false;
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

    // Pet floating bobbing animation
    if (petGroup) {
      petGroup.position.set(
        Math.sin(time * 2) * 0.35 + 1.45,
        Math.cos(time * 3) * 0.18 + 2.75,
        Math.cos(time * 2) * 0.35 - 0.35
      );
      petGroup.rotation.y = Math.sin(time * 2) * 0.3;
    }

    if (coilMount.children.length > 0) {
      coilMount.rotation.y = time * 5;
    }

    if (animateOfficialProps) {
      animateOfficialProps(time);
    }

    // SWORD ATTACK ANIMATION (Multi-phase articulated shoulder + elbow slash)
    if (attackTimer > 0) {
      attackTimer -= 0.016;
      const progress = 1 - Math.max(0, attackTimer / attackDuration);

      if (progress < 0.25) {
        const p1 = progress / 0.25;
        rightArmGroup.rotation.x = THREE.MathUtils.lerp(0, -2.4, p1);
        rightArmGroup.rotation.y = THREE.MathUtils.lerp(0, 0.5, p1);
        rightArmGroup.rotation.z = THREE.MathUtils.lerp(0, -0.45, p1);
        rightElbowGroup.rotation.x = THREE.MathUtils.lerp(-0.2, -0.5, p1);

        leftArmGroup.rotation.x = THREE.MathUtils.lerp(0, -0.55, p1);
        leftArmGroup.rotation.z = THREE.MathUtils.lerp(0, 0.35, p1);
        leftElbowGroup.rotation.x = -0.6;
        torso.rotation.y = THREE.MathUtils.lerp(0, 0.25, p1);
        slashMat.opacity = 0;
      } else if (progress < 0.75) {
        const p2 = (progress - 0.25) / 0.5;
        rightArmGroup.rotation.x = THREE.MathUtils.lerp(-2.4, 0.15, p2);
        rightArmGroup.rotation.y = THREE.MathUtils.lerp(0.5, -0.75, p2);
        rightArmGroup.rotation.z = THREE.MathUtils.lerp(-0.45, 0.8, p2);
        rightElbowGroup.rotation.x = -0.25;

        leftArmGroup.rotation.x = THREE.MathUtils.lerp(-0.55, 0.7, p2);
        leftArmGroup.rotation.z = 0.25;
        torso.rotation.y = THREE.MathUtils.lerp(0.25, -0.4, p2);

        slashArc.visible = true;
        slashMat.opacity = Math.sin(p2 * Math.PI) * 0.85;
        slashArc.rotation.z = THREE.MathUtils.lerp(-0.8, 1.2, p2);
      } else {
        const p3 = (progress - 0.75) / 0.25;
        rightArmGroup.rotation.x = THREE.MathUtils.lerp(0.15, 0, p3);
        rightArmGroup.rotation.y = THREE.MathUtils.lerp(-0.75, 0, p3);
        rightArmGroup.rotation.z = THREE.MathUtils.lerp(0.8, 0, p3);
        rightElbowGroup.rotation.x = -0.2;

        leftArmGroup.rotation.x = THREE.MathUtils.lerp(0.7, 0, p3);
        leftArmGroup.rotation.z = THREE.MathUtils.lerp(0.25, 0.14, p3);
        torso.rotation.y = THREE.MathUtils.lerp(-0.4, 0, p3);
        slashMat.opacity = THREE.MathUtils.lerp(0.4, 0, p3);
      }
      return;
    } else {
      slashMat.opacity = 0;
      slashArc.visible = false;
    }

    // EMOTES: DANÇAR, ACENAR, COMEMORAR, SENTAR (matching reference strip!)
    if (isEmoting === 'dance') {
      const d = Math.sin(time * 8);
      const bounce = Math.abs(d);
      torso.position.y = TORSO_BASE_Y - 0.08 + bounce * 0.22;
      torso.rotation.x = 0.06;
      torso.rotation.y = Math.sin(time * 4) * 0.42;
      torso.rotation.z = Math.cos(time * 4) * 0.06;

      leftArmGroup.rotation.set(Math.cos(time * 8) * 0.5, 0, 1.0 + d * 0.5);
      rightArmGroup.rotation.set(-Math.cos(time * 8) * 0.5, 0, -1.0 - d * 0.5);
      leftElbowGroup.rotation.x = -0.75;
      rightElbowGroup.rotation.x = -0.75;

      leftLegGroup.rotation.set(-d * 0.35, 0, 0.06);
      rightLegGroup.rotation.set(d * 0.35, 0, -0.06);
      leftKneeGroup.rotation.x = Math.max(0, d * 0.65);
      rightKneeGroup.rotation.x = Math.max(0, -d * 0.65);
      headGroup.rotation.set(0, Math.sin(time * 4) * 0.25, 0);
      return;
    } else if (isEmoting === 'wave') {
      resetJointsSmooth();
      leftArmGroup.rotation.set(0.05, 0, 0.18);
      leftElbowGroup.rotation.x = -0.22;
      rightArmGroup.rotation.set(-2.55, 0, -0.35 + Math.sin(time * 12) * 0.35);
      rightElbowGroup.rotation.x = -0.35;
      leftLegGroup.rotation.set(0, 0, 0.04);
      rightLegGroup.rotation.set(0, 0, -0.04);
      leftKneeGroup.rotation.x = 0;
      rightKneeGroup.rotation.x = 0;
      headGroup.rotation.set(-0.04, 0.25, 0.06);
      return;
    } else if (isEmoting === 'cheer') {
      // COMEMORAR: Both arms high in celebratory V + joyful jump hop
      const hop = Math.abs(Math.sin(time * 9)) * 0.36;
      torso.position.y = TORSO_BASE_Y + hop;
      torso.rotation.set(-0.06, Math.sin(time * 4.5) * 0.12, 0);
      leftArmGroup.rotation.set(-2.65 + Math.sin(time * 9) * 0.15, 0, 0.48);
      rightArmGroup.rotation.set(-2.65 - Math.sin(time * 9) * 0.15, 0, -0.48);
      leftElbowGroup.rotation.x = -0.28;
      rightElbowGroup.rotation.x = -0.28;
      leftLegGroup.rotation.set(-hop * 0.4, 0, 0.08);
      rightLegGroup.rotation.set(-hop * 0.4, 0, -0.08);
      leftKneeGroup.rotation.x = hop * 0.9;
      rightKneeGroup.rotation.x = hop * 0.9;
      headGroup.rotation.set(-0.1, 0, 0);
      return;
    } else if (isEmoting === 'sit') {
      // SENTAR: Grounded seated anime posture matching reference image bottom-right!
      torso.position.y = 1.02;
      torso.rotation.set(-0.08, 0, 0);
      leftArmGroup.rotation.set(-0.62, 0, 0.22);
      rightArmGroup.rotation.set(-0.62, 0, -0.22);
      leftElbowGroup.rotation.x = -0.42;
      rightElbowGroup.rotation.x = -0.42;
      leftLegGroup.rotation.set(-1.38, -0.18, 0.08);
      rightLegGroup.rotation.set(-1.38, 0.18, -0.08);
      leftKneeGroup.rotation.x = 1.38;
      rightKneeGroup.rotation.x = 1.38;
      headGroup.rotation.set(0.06, Math.sin(time * 1.4) * 0.08, 0);
      return;
    }

    // JUMPING: Athletic airborne hero pose (PULAR)
    if (isJumping) {
      torso.position.y = TORSO_BASE_Y;
      torso.rotation.set(0.10, 0, 0);
      leftArmGroup.rotation.set(-1.95, 0, 0.42);
      leftElbowGroup.rotation.x = -0.45;
      rightArmGroup.rotation.set(activeToolId === 'paint_hose' ? -1.15 : -0.65, 0, -0.55);
      rightElbowGroup.rotation.x = -0.55;

      // Dynamic bent-knee air split
      leftLegGroup.rotation.set(-0.72, 0, 0.06);
      leftKneeGroup.rotation.x = 1.15;
      rightLegGroup.rotation.set(0.42, 0, -0.06);
      rightKneeGroup.rotation.x = 0.65;
      headGroup.rotation.set(-0.08, 0, 0);
      return;
    }

    // RUNNING / WALKING: Articulated sprint with hip, knee, shoulder & bent elbow swing (CORRER)
    if (isMoving) {
      swingPhase += 0.22;
      const swing = Math.sin(swingPhase);
      const stride = swing * 0.92;
      const liftL = Math.max(0, -Math.cos(swingPhase));
      const liftR = Math.max(0, Math.cos(swingPhase));

      torso.position.y = TORSO_BASE_Y - 0.05 + Math.abs(Math.sin(swingPhase * 2)) * 0.11;
      torso.rotation.x = 0.20;
      torso.rotation.y = swing * 0.12;
      torso.rotation.z = 0;

      // Opposite arm swing with athletic bent elbows
      leftArmGroup.rotation.set(-stride * 0.95, 0, 0.16);
      leftElbowGroup.rotation.x = -0.85 - Math.max(0, -stride) * 0.35;

      if (activeToolId === 'paint_hose' || activeToolId === 'paintball') {
        rightArmGroup.rotation.set(-1.12 + swing * 0.12, 0, -0.14);
        rightElbowGroup.rotation.x = -0.35;
      } else {
        rightArmGroup.rotation.set(stride * 0.95, 0, -0.16);
        rightElbowGroup.rotation.x = -0.85 - Math.max(0, stride) * 0.35;
      }

      // Articulated hip + knee gait (no stiff pegs!)
      leftLegGroup.rotation.set(stride * 0.88, 0, 0.04);
      rightLegGroup.rotation.set(-stride * 0.88, 0, -0.04);
      leftKneeGroup.rotation.x = 0.22 + liftL * 1.05;
      rightKneeGroup.rotation.x = 0.22 + liftR * 1.05;

      headGroup.rotation.set(-0.12, -swing * 0.06, 0);
      return;
    }

    // IDLE BREATHING (Natural relaxed stance)
    const breath = Math.sin(time * 2.4);
    torso.position.y = TORSO_BASE_Y + breath * 0.02;
    torso.rotation.set(0, 0, 0);

    leftArmGroup.rotation.set(breath * 0.04, 0, 0.18);
    leftElbowGroup.rotation.x = -0.22 + breath * 0.03;

    if (activeToolId === 'paint_hose' || activeToolId === 'paintball') {
      rightArmGroup.rotation.set(-1.08, 0, -0.15);
      rightElbowGroup.rotation.x = -0.32;
    } else {
      rightArmGroup.rotation.set(-breath * 0.04, 0, -0.18);
      rightElbowGroup.rotation.x = -0.22 - breath * 0.03;
    }

    leftLegGroup.rotation.set(-0.04, 0, 0.05);
    rightLegGroup.rotation.set(0.04, 0, -0.05);
    leftKneeGroup.rotation.x = 0.06;
    rightKneeGroup.rotation.x = 0.04;
    headGroup.rotation.set(breath * 0.025, Math.sin(time * 0.9) * 0.04, 0);
  };

  const setEquippedSkin = (skinId: string | null) => {
    officialOutfitGroups.rootProps.visible = !skinId;
    applySkinCostume(rig, skinId);
  };

  const attachmentSockets = attachStandardSocketsToProceduralRig({
    root,
    head: headGroup,
    torso,
    leftElbow: leftElbowGroup,
    toolMount,
  });

  const rig: CharacterRig = {
    root,
    head: headGroup,
    torso,
    leftArm: leftArmGroup,
    rightArm: rightArmGroup,
    leftElbow: leftElbowGroup,
    rightElbow: rightElbowGroup,
    leftLeg: leftLegGroup,
    rightLeg: rightLegGroup,
    leftKnee: leftKneeGroup,
    rightKnee: rightKneeGroup,
    hatGroup,
    accessoryGroup,
    petGroup,
    toolMount,
    coilMount,
    equippedToolMesh,
    shatterParts,
    isShattered,
    isExternalModel: false,
    attachmentSockets,
    updateAnimation,
    triggerAttack,
    shatter,
    rebuild,
    updateConfig,
    setEquippedTool,
    setEquippedSkin,
    setInkBackpack,
    setFlashlight,
  };

  if (config.equippedSkinId) {
    applySkinCostume(rig, config.equippedSkinId);
  }

  return rig;
}

function clearGroupChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

// ---------------------------------------------------------------------------
// OFFICIAL BLOCKBUILDERS HAIR, HEADGEAR & FACIAL FEATURES
// ---------------------------------------------------------------------------
function createHardHatBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 122, 58);
    ctx.fillStyle = '#78350f';
    ctx.font = '900 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BB', 64, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrickGridTexture(baseHex: string, lineHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 3;
    const rows = 4;
    const rowH = 128 / rows;
    for (let r = 0; r <= rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
      const offset = r % 2 === 0 ? 0 : 24;
      for (let x = offset; x < 128; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlueprintPaperTexture(isCyan = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isCyan ? '#0891b2' : '#1d4ed8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = isCyan ? 'rgba(224,242,254,0.85)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (let i = 16; i < 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 8);
      ctx.lineTo(i, 120);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, i);
      ctx.lineTo(120, i);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 28, 76, 56);
    ctx.strokeRect(42, 42, 34, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildClimbieHair(
  container: THREE.Group,
  hatType: AvatarConfig['hat'],
  officialId: OfficialCharacterId = 'char1'
) {
  clearGroupChildren(container);
  if (hatType === 'dominus') return;

  const hairColors: Record<OfficialCharacterId, number> = {
    char1: 0x3b2116, // Zoe curly dark brown
    char2: 0x4b2e1b, // Beto brown hair & beard
    char3: 0x6b3e26, // Lara brown ponytail
    char4: 0xa04b24, // Mia wavy auburn brown
    char5: 0xfacc15, // Theo spiky golden blonde
    char6: 0x6e3b1e, // Lucas spiky brown
    char7: 0x18181b, // Kael spiky black
  };

  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColors[officialId],
    roughness: 0.65,
    metalness: 0.06,
  });

  // Top & back block hair crown fitting cleanly around beveled block head (1.16 x 1.04 x 1.02)
  const topCrown = new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.24, 1.08, 3, 0.06), hairMat);
  topCrown.position.set(0, 0.49, -0.02);
  topCrown.castShadow = true;
  container.add(topCrown);

  const backHair = new THREE.Mesh(new RoundedBoxGeometry(1.20, 0.92, 0.26, 3, 0.06), hairMat);
  backHair.position.set(0, 0.04, -0.45);
  backHair.castShadow = true;
  container.add(backHair);

  // Side temples
  [-0.56, 0.56].forEach((sx) => {
    const temple = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.56, 0.66, 2, 0.04), hairMat);
    temple.position.set(sx, 0.24, -0.14);
    container.add(temple);
  });

  if (officialId === 'char1') {
    // ZOE: Curly dark-brown high bun + curly bangs + yellow forehead goggles w/ cyan lenses
    const bunOffsets = [
      [0, 0.78, -0.26, 0.24],
      [-0.16, 0.70, -0.32, 0.18],
      [0.16, 0.72, -0.30, 0.18],
      [0, 0.92, -0.20, 0.18],
      [0.12, 0.84, -0.12, 0.16],
    ];
    bunOffsets.forEach(([bx, by, bz, r]) => {
      const puff = new THREE.Mesh(new RoundedBoxGeometry(r * 1.9, r * 1.8, r * 1.8, 3, r * 0.45), hairMat);
      puff.position.set(bx, by, bz);
      puff.castShadow = true;
      container.add(puff);
    });

    // Yellow scrunchy band under bun
    const scrunchy = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.055, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    scrunchy.position.set(0, 0.64, -0.26);
    scrunchy.rotation.x = Math.PI / 2.2;
    container.add(scrunchy);

    // Curly forehead curls & side ringlets
    [-0.42, -0.18, 0.08, 0.34].forEach((fx, i) => {
      const curl = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.18, 0.18, 2, 0.06), hairMat);
      curl.position.set(fx, 0.44 + (i % 2) * 0.04, 0.50);
      curl.rotation.z = (i - 1.5) * 0.18;
      container.add(curl);
    });
    [-0.58, 0.58].forEach((sx) => {
      const ringlet = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.42, 0.20, 2, 0.05), hairMat);
      ringlet.position.set(sx, 0.02, 0.22);
      container.add(ringlet);
    });

    // Iconic Yellow Square Tech Goggles on forehead
    const goggleGoldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.25 });
    const goggleStrapMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.35,
    });

    const strap = new THREE.Mesh(new RoundedBoxGeometry(1.26, 0.14, 1.12, 2, 0.03), goggleStrapMat);
    strap.position.set(0, 0.42, -0.02);
    container.add(strap);

    const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.10, 0.12, 2, 0.02), goggleGoldMat);
    bridge.position.set(0, 0.46, 0.56);
    container.add(bridge);

    [-0.27, 0.27].forEach((gx) => {
      const frame = new THREE.Mesh(new RoundedBoxGeometry(0.40, 0.30, 0.14, 2, 0.04), goggleGoldMat);
      frame.position.set(gx, 0.46, 0.56);
      frame.rotation.x = -0.14;
      container.add(frame);

      const lens = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.20, 0.04, 2, 0.02), lensMat);
      lens.position.set(gx, 0.46, 0.625);
      lens.rotation.x = -0.14;
      container.add(lens);
    });
  } else if (officialId === 'char2') {
    // BETO: Full sculpted brown beard + yellow safety hard hat with "BB" badge + yellow/black earmuffs
    const beardSideMat = hairMat;
    const chinBeard = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.22, 0.16, 2, 0.04), beardSideMat);
    chinBeard.position.set(0, -0.42, 0.48);
    container.add(chinBeard);

    [-0.44, 0.44].forEach((bx) => {
      const cheekBeard = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.50, 0.16, 2, 0.04), beardSideMat);
      cheekBeard.position.set(bx, -0.24, 0.48);
      container.add(cheekBeard);
    });

    const mustache = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.12, 0.14, 2, 0.03), beardSideMat);
    mustache.position.set(0, -0.05, 0.51);
    container.add(mustache);

    // Yellow Safety Hard Hat
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.15 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });

    const dome = new THREE.Mesh(new RoundedBoxGeometry(1.28, 0.46, 1.18, 4, 0.14), hatMat);
    dome.position.set(0, 0.56, -0.02);
    dome.castShadow = true;
    container.add(dome);

    const ridge = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.12, 1.06, 2, 0.04), hatMat);
    ridge.position.set(0, 0.78, -0.02);
    container.add(ridge);

    const visor = new THREE.Mesh(new RoundedBoxGeometry(1.30, 0.08, 0.42, 2, 0.03), hatMat);
    visor.position.set(0, 0.36, 0.54);
    visor.rotation.x = 0.08;
    container.add(visor);

    const badge = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.24, 0.08, 2, 0.02),
      new THREE.MeshStandardMaterial({ map: createHardHatBadgeTexture(), roughness: 0.3 })
    );
    badge.position.set(0, 0.56, 0.57);
    container.add(badge);

    // Over-helmet hearing protection earmuffs
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.06, 8, 24, Math.PI), blackMat);
    band.position.set(0, 0.18, -0.02);
    container.add(band);

    [-0.68, 0.68].forEach((ex) => {
      const cushion = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.36, 0.32, 2, 0.05), blackMat);
      cushion.position.set(ex, 0.04, 0);
      container.add(cushion);
      const cup = new THREE.Mesh(new RoundedBoxGeometry(0.10, 0.26, 0.24, 2, 0.04), hatMat);
      cup.position.set(ex + (ex > 0 ? 0.08 : -0.08), 0.04, 0);
      container.add(cup);
    });
  } else if (officialId === 'char3') {
    // LARA: Parted warm-brown bangs + voluminous segmented brown ponytail at back
    const bangLeft = new THREE.Mesh(new RoundedBoxGeometry(0.50, 0.22, 0.18, 2, 0.04), hairMat);
    bangLeft.position.set(-0.28, 0.40, 0.48);
    bangLeft.rotation.z = 0.18;
    container.add(bangLeft);

    const bangRight = new THREE.Mesh(new RoundedBoxGeometry(0.50, 0.22, 0.18, 2, 0.04), hairMat);
    bangRight.position.set(0.28, 0.40, 0.48);
    bangRight.rotation.z = -0.18;
    container.add(bangRight);

    // Ponytail hair tie & layered block segments cascading down back
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.045, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 })
    );
    tie.position.set(0, 0.28, -0.60);
    tie.rotation.x = Math.PI / 3;
    container.add(tie);

    const ponySegs = [
      { y: 0.12, z: -0.70, w: 0.42, h: 0.44, d: 0.32, rx: 0.35 },
      { y: -0.26, z: -0.82, w: 0.50, h: 0.52, d: 0.34, rx: 0.22 },
      { y: -0.72, z: -0.86, w: 0.38, h: 0.48, d: 0.28, rx: 0.10 },
    ];
    ponySegs.forEach((s) => {
      const seg = new THREE.Mesh(new RoundedBoxGeometry(s.w, s.h, s.d, 3, 0.07), hairMat);
      seg.position.set(0, s.y, s.z);
      seg.rotation.x = s.rx;
      seg.castShadow = true;
      container.add(seg);
    });
  } else if (officialId === 'char4') {
    // MIA: Wavy auburn-brown flaring hair + knotted green bandana headband
    [-0.58, 0.58].forEach((sx, idx) => {
      const wave = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.62, 0.44, 3, 0.06), hairMat);
      wave.position.set(sx * 1.05, -0.02, -0.12);
      wave.rotation.z = idx === 0 ? -0.18 : 0.18;
      wave.castShadow = true;
      container.add(wave);

      const flareTip = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.22, 0.24, 2, 0.05), hairMat);
      flareTip.position.set(sx * 1.24, -0.20, 0.05);
      flareTip.rotation.z = idx === 0 ? 0.35 : -0.35;
      container.add(flareTip);
    });

    // Parted wavy front bangs
    [-0.28, 0.28].forEach((bx, idx) => {
      const bang = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.20, 0.20, 2, 0.05), hairMat);
      bang.position.set(bx, 0.38, 0.48);
      bang.rotation.z = idx === 0 ? 0.22 : -0.22;
      container.add(bang);
    });

    // Green bandana headband + top bunny knot
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x4ca626, roughness: 0.5 });
    const bandana = new THREE.Mesh(new RoundedBoxGeometry(1.26, 0.18, 1.12, 2, 0.04), bandMat);
    bandana.position.set(0, 0.45, 0.0);
    bandana.rotation.x = 0.28;
    container.add(bandana);

    const knot = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.16, 0.16, 2, 0.04), bandMat);
    knot.position.set(-0.22, 0.60, 0.28);
    container.add(knot);

    [-0.34, -0.10].forEach((kx, idx) => {
      const ear = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.30, 0.09, 2, 0.03), bandMat);
      ear.position.set(kx, 0.72, 0.26);
      ear.rotation.z = idx === 0 ? 0.45 : -0.25;
      container.add(ear);
    });
  } else if (officialId === 'char5') {
    // THEO: Spiky golden-blonde signature block hair
    const spikes = [
      { pos: [-0.26, 0.68, 0.22], size: [0.36, 0.34, 0.38], rot: [0.25, 0, 0.38] },
      { pos: [0.10, 0.72, 0.16], size: [0.38, 0.36, 0.40], rot: [0.18, 0, -0.25] },
      { pos: [0.36, 0.62, 0.04], size: [0.32, 0.30, 0.34], rot: [0.12, 0, -0.45] },
      { pos: [-0.36, 0.58, -0.14], size: [0.34, 0.30, 0.36], rot: [-0.15, 0, 0.42] },
      { pos: [0.02, 0.64, -0.26], size: [0.42, 0.32, 0.38], rot: [-0.28, 0, 0.08] },
    ];
    spikes.forEach((s) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(s.size[0], s.size[1], s.size[2], 2, 0.05), hairMat);
      mesh.position.set(s.pos[0], s.pos[1], s.pos[2]);
      mesh.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      mesh.castShadow = true;
      container.add(mesh);
    });
    // Forehead tuft bangs
    [-0.24, 0.18].forEach((bx, i) => {
      const tuft = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.20, 0.20, 2, 0.04), hairMat);
      tuft.position.set(bx, 0.44, 0.48);
      tuft.rotation.z = i === 0 ? 0.25 : -0.20;
      container.add(tuft);
    });
  } else if (officialId === 'char6') {
    // LUCAS: Spiky chestnut-brown hair + backwards orange cap
    const capOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const capTrimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });

    // Spiky brown hair sticking forward in front of backwards cap
    const frontSpikes = [
      { pos: [-0.26, 0.62, 0.34], size: [0.36, 0.32, 0.36], rot: [0.42, 0.1, 0.32] },
      { pos: [0.06, 0.68, 0.30], size: [0.38, 0.34, 0.38], rot: [0.35, -0.1, -0.16] },
      { pos: [-0.42, 0.48, 0.36], size: [0.28, 0.24, 0.28], rot: [0.30, 0, 0.45] },
      { pos: [0.28, 0.46, 0.42], size: [0.30, 0.22, 0.24], rot: [0.25, 0, -0.25] },
    ];
    frontSpikes.forEach((s) => {
      const spike = new THREE.Mesh(new RoundedBoxGeometry(s.size[0], s.size[1], s.size[2], 2, 0.05), hairMat);
      spike.position.set(s.pos[0], s.pos[1], s.pos[2]);
      spike.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      spike.castShadow = true;
      container.add(spike);
    });

    // Backwards orange baseball cap dome + strap + rear visor
    const capDome = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.44, 1.02, 4, 0.14), capOrangeMat);
    capDome.position.set(0, 0.56, -0.12);
    capDome.castShadow = true;
    container.add(capDome);

    const capButton = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), capTrimMat);
    capButton.position.set(0, 0.80, -0.14);
    container.add(capButton);

    const snapStrap = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.10, 0.08, 2, 0.02), capTrimMat);
    snapStrap.position.set(0, 0.46, 0.40);
    container.add(snapStrap);

    const backVisor = new THREE.Mesh(new RoundedBoxGeometry(1.14, 0.08, 0.50, 2, 0.03), capOrangeMat);
    backVisor.position.set(0, 0.34, -0.70);
    backVisor.rotation.x = -0.16;
    container.add(backVisor);
  } else if (officialId === 'char7') {
    // KAEL: Spiky black hair + purple over-ear headphones
    const spikes = [
      { pos: [-0.24, 0.68, 0.18], size: [0.34, 0.34, 0.36], rot: [0.22, 0, 0.35] },
      { pos: [0.12, 0.72, 0.14], size: [0.36, 0.36, 0.36], rot: [0.18, 0, -0.25] },
      { pos: [-0.38, 0.56, -0.08], size: [0.30, 0.28, 0.34], rot: [0.05, 0, 0.48] },
      { pos: [0.34, 0.56, -0.10], size: [0.30, 0.28, 0.34], rot: [0.05, 0, -0.45] },
      { pos: [0.0, 0.62, -0.26], size: [0.40, 0.32, 0.36], rot: [-0.25, 0, 0] },
    ];
    spikes.forEach((s) => {
      const spike = new THREE.Mesh(new RoundedBoxGeometry(s.size[0], s.size[1], s.size[2], 2, 0.05), hairMat);
      spike.position.set(s.pos[0], s.pos[1], s.pos[2]);
      spike.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      spike.castShadow = true;
      container.add(spike);
    });
    [-0.22, 0.22].forEach((bx, i) => {
      const bang = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.18, 0.20, 2, 0.04), hairMat);
      bang.position.set(bx, 0.44, 0.48);
      bang.rotation.z = i === 0 ? 0.20 : -0.20;
      container.add(bang);
    });

    // Purple Over-Ear Headphones
    const hpPurple = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.28, metalness: 0.25 });
    const hpDark = new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.5 });

    const headband = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.14, 0.22, 3, 0.05), hpPurple);
    headband.position.set(0, 0.60, 0);
    container.add(headband);

    [-0.65, 0.65].forEach((hx) => {
      const armBand = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.58, 0.20, 2, 0.04), hpPurple);
      armBand.position.set(hx, 0.32, 0);
      container.add(armBand);

      const earCup = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.42, 0.42, 3, 0.06), hpPurple);
      earCup.position.set(hx * 1.05, 0.0, 0);
      container.add(earCup);

      const earPad = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.34, 0.34, 2, 0.04), hpDark);
      earPad.position.set(hx * 0.94, 0.0, 0);
      container.add(earPad);
    });
  }
}

// ---------------------------------------------------------------------------
// OFFICIAL 7 BLOCKBUILDERS OUTFITS, CARGO PANTS, BOOTS & ANIMATED PROPS
// ---------------------------------------------------------------------------
function buildOfficialClimbieOutfit(
  groups: {
    torso: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    leftElbow: THREE.Group;
    rightElbow: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    leftShin: THREE.Group;
    rightShin: THREE.Group;
    rootProps: THREE.Group;
  },
  officialId: OfficialCharacterId,
  leftLegMat: THREE.MeshStandardMaterial,
  rightLegMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial
): ((time: number) => void) | null {
  Object.values(groups).forEach((g) => clearGroupChildren(g));

  const brownLeather = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.62 });
  const darkCharcoal = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.8, roughness: 0.22 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.7 });

  const buildCargoPantsAndBoots = (
    bootColor: number,
    trimColor: number,
    kneeColor?: number,
    shortMode = false
  ) => {
    [
      { thigh: groups.leftLeg, shin: groups.leftShin, mat: leftLegMat, isLeft: true },
      { thigh: groups.rightLeg, shin: groups.rightShin, mat: rightLegMat, isLeft: false },
    ].forEach(({ thigh, shin, mat, isLeft }) => {
      const side = isLeft ? 0.20 : -0.20;
      const thighMesh = new THREE.Mesh(
        createBlockLimbGeometry(0.36, shortMode ? 0.56 : 0.72, 0.36, 0.02),
        mat
      );
      thighMesh.castShadow = true;
      thigh.add(thighMesh);

      if (shortMode) {
        // Denim cuff + leaf decal + bare lower leg
        const cuff = new THREE.Mesh(new RoundedBoxGeometry(0.39, 0.12, 0.39, 2, 0.03), mat);
        cuff.position.set(0, -0.52, 0);
        thigh.add(cuff);
        const leaf = new THREE.Mesh(
          new RoundedBoxGeometry(0.08, 0.12, 0.03, 1, 0.01),
          new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.5 })
        );
        leaf.position.set(side * 0.4, -0.36, 0.19);
        leaf.rotation.z = 0.4;
        thigh.add(leaf);

        const bareShin = new THREE.Mesh(createBlockLimbGeometry(0.28, 0.60, 0.28, 0.04), skinMat);
        bareShin.castShadow = true;
        shin.add(bareShin);
      } else {
        // Side cargo pocket
        const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.26, 0.22, 2, 0.02), mat);
        pocket.position.set(side, -0.38, 0);
        thigh.add(pocket);

        const shinMesh = new THREE.Mesh(createBlockLimbGeometry(0.35, 0.62, 0.35, 0.04), mat);
        shinMesh.castShadow = true;
        shin.add(shinMesh);

        if (kneeColor !== undefined) {
          const pad = new THREE.Mesh(
            new RoundedBoxGeometry(0.28, 0.24, 0.10, 2, 0.03),
            new THREE.MeshStandardMaterial({ color: kneeColor, roughness: 0.35, metalness: 0.25 })
          );
          pad.position.set(0, 0.0, 0.19);
          shin.add(pad);
        }
      }

      // Chunky work boot sitting cleanly at y = -0.68 (sole at -0.82 -> world y = 0)
      const boot = createWorkBootMesh(bootColor, trimColor);
      boot.position.set(0, -0.68, 0);
      shin.add(boot);
    });
  };

  const addToolBelt = (beltColor = 0x7c4a26, addWrenches = false, addTapeAndPencils = false) => {
    const belt = new THREE.Mesh(
      new RoundedBoxGeometry(0.95, 0.14, 0.62, 2, 0.03),
      new THREE.MeshStandardMaterial({ color: beltColor, roughness: 0.6 })
    );
    belt.position.set(0, -0.40, 0);
    groups.torso.add(belt);

    const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.16, 0.08, 2, 0.02), silverMat);
    buckle.position.set(0, -0.40, 0.32);
    groups.torso.add(buckle);

    if (addWrenches) {
      [-0.44, 0.44].forEach((wx) => {
        const pouch = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.22, 0.22, 2, 0.02), brownLeather);
        pouch.position.set(wx, -0.46, 0.10);
        groups.torso.add(pouch);

        const wrench = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.30, 0.04, 1, 0.01), silverMat);
        wrench.position.set(wx * 1.08, -0.52, 0.18);
        wrench.rotation.z = wx > 0 ? -0.2 : 0.2;
        groups.torso.add(wrench);
      });
    }

    if (addTapeAndPencils) {
      const tape = new THREE.Mesh(
        new RoundedBoxGeometry(0.14, 0.16, 0.14, 2, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
      );
      tape.position.set(-0.46, -0.44, 0.16);
      groups.torso.add(tape);

      const pouch = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.22, 0.20, 2, 0.02), brownLeather);
      pouch.position.set(0.46, -0.46, 0.12);
      groups.torso.add(pouch);
    }
  };

  if (officialId === 'char1') {
    // ZOE: Open blue jacket w/ yellow checkered shoulders, dark inner tee, wrenches, yellow kneepads, holo tablet + mini drone
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const blueJacketMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });

    const innerTee = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.88, 0.59, 2, 0.02), darkCharcoal);
    innerTee.position.set(0, 0.01, 0.02);
    groups.torso.add(innerTee);

    [-0.27, 0.27].forEach((sx) => {
      const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.86, 0.61, 2, 0.03), blueJacketMat);
      lapel.position.set(sx, 0.01, 0);
      groups.torso.add(lapel);

      const shoulderPad = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.26, 0.62, 2, 0.03), yellowMat);
      shoulderPad.position.set(sx, 0.34, 0);
      groups.torso.add(shoulderPad);
    });

    addToolBelt(0x7c4a26, true, false);

    [groups.leftElbow, groups.rightElbow].forEach((el) => {
      const guard = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.14, 0.28, 2, 0.03), yellowMat);
      guard.position.set(0, -0.35, 0);
      el.add(guard);
    });

    buildCargoPantsAndBoots(0xf59e0b, 0x3b2314, 0xfacc15);

    // Holographic Cyan Blueprint Tablet in RIGHT hand
    const holoFrame = new THREE.Mesh(
      new RoundedBoxGeometry(0.56, 0.52, 0.05, 2, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.78,
        map: createBlueprintPaperTexture(true),
      })
    );
    holoFrame.position.set(-0.08, -0.44, 0.28);
    holoFrame.rotation.set(-0.35, 0.25, 0);
    groups.rightElbow.add(holoFrame);

    // Animated Floating Mini Hover-Drone above LEFT side
    const drone = new THREE.Group();
    const droneBodyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const droneEyeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
    });
    const dBody = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.24, 0.38, 3, 0.05), droneBodyMat);
    drone.add(dBody);
    const dScreen = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.14, 0.04, 2, 0.02), darkCharcoal);
    dScreen.position.set(0, 0, 0.19);
    drone.add(dScreen);
    [-0.07, 0.07].forEach((ex) => {
      const eye = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.08, 0.03, 1, 0.01), droneEyeMat);
      eye.position.set(ex, 0, 0.205);
      drone.add(eye);
    });
    const rotors: THREE.Mesh[] = [];
    [
      [-0.30, 0.18, 0.22],
      [0.30, 0.18, 0.22],
      [-0.30, 0.18, -0.22],
      [0.30, 0.18, -0.22],
    ].forEach(([rx, ry, rz]) => {
      const arm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.06, 1, 0.01), darkCharcoal);
      arm.position.set(rx * 0.75, ry - 0.06, rz * 0.75);
      drone.add(arm);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.02, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.45 })
      );
      blade.position.set(rx, ry, rz);
      drone.add(blade);
      rotors.push(blade);
    });
    drone.position.set(1.22, 3.05, 0.30);
    groups.rootProps.add(drone);

    return (time: number) => {
      drone.position.y = 3.05 + Math.sin(time * 3.4) * 0.18;
      drone.rotation.y = Math.sin(time * 1.4) * 0.24 - 0.25;
      drone.rotation.z = Math.cos(time * 2.1) * 0.08;
      rotors.forEach((b, idx) => {
        b.rotation.y = time * (idx % 2 === 0 ? 22 : -22);
      });
    };
  } else if (officialId === 'char2') {
    // BETO: Orange reflective vest over blue shirt, mechanical power gauntlet on right arm, timber beam on left shoulder
    const reflectMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.35 });
    const vestOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 });

    const vest = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.86, 0.62, 3, 0.04), vestOrangeMat);
    vest.position.set(0, 0.01, 0);
    groups.torso.add(vest);

    // Silver reflective safety stripes
    [-0.18, 0.18].forEach((rx) => {
      const vStripe = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.87, 0.64, 1, 0.01), reflectMat);
      vStripe.position.set(rx, 0.01, 0);
      groups.torso.add(vStripe);
    });
    const hStripe = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.11, 0.64, 1, 0.01), reflectMat);
    hStripe.position.set(0, -0.02, 0);
    groups.torso.add(hStripe);

    addToolBelt(0x5c3c22, false, false);

    // Cyber-mechanical heavy power gauntlet on RIGHT forearm
    const gauntlet = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.44, 0.38, 3, 0.05), yellowMat);
    gauntlet.position.set(0, -0.28, 0);
    groups.rightElbow.add(gauntlet);

    const fistPlates = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.24, 0.34, 2, 0.04), steelMat);
    fistPlates.position.set(0, -0.48, 0.02);
    groups.rightElbow.add(fistPlates);

    const coreGlow = new THREE.Mesh(
      new RoundedBoxGeometry(0.10, 0.14, 0.06, 1, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85 })
    );
    coreGlow.position.set(-0.20, -0.24, 0);
    groups.rightElbow.add(coreGlow);

    // Heavy wooden timber beam resting over LEFT shoulder
    const timber = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.24, 0.26, 2, 0.03), woodMat);
    timber.position.set(0.26, 0.56, -0.08);
    timber.rotation.set(0.08, 0.28, -0.22);
    timber.castShadow = true;
    groups.torso.add(timber);

    buildCargoPantsAndBoots(0x7c4a26, 0x3b2314, 0x64748b);
  } else if (officialId === 'char3') {
    // LARA: Pink architect collared shirt, black sleeve cuff bands, brown belt w/ tape & pencils, purple pants, clipboard
    const collar = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.10, 0.34, 2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.45 })
    );
    collar.position.set(0, 0.45, 0.12);
    groups.torso.add(collar);

    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
    [groups.leftArm, groups.rightArm].forEach((arm) => {
      const band = new THREE.Mesh(new RoundedBoxGeometry(0.35, 0.10, 0.35, 2, 0.02), cuffMat);
      band.position.set(0, -0.26, 0);
      arm.add(band);
    });

    addToolBelt(0x7c4a26, false, true);
    buildCargoPantsAndBoots(0x6d3c1e, 0x3b2314);

    // Architectural Blueprint Clipboard held in LEFT hand
    const board = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.56, 0.05, 2, 0.02), woodMat);
    board.position.set(0.08, -0.44, 0.26);
    board.rotation.set(-0.45, -0.20, 0);
    groups.leftElbow.add(board);

    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.44),
      new THREE.MeshStandardMaterial({ map: createBlueprintPaperTexture(false), roughness: 0.4 })
    );
    paper.position.set(0.08, -0.42, 0.295);
    paper.rotation.set(-0.45, -0.20, 0);
    groups.leftElbow.add(paper);
  } else if (officialId === 'char4') {
    // MIA: Light-green explorer shirt w/ pockets, leather satchel, denim shorts, silver shovel
    const shirtPocketMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.55 });
    [-0.22, 0.22].forEach((px) => {
      const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.20, 0.20, 0.06, 2, 0.02), shirtPocketMat);
      pocket.position.set(px, 0.12, 0.29);
      groups.torso.add(pocket);
    });

    // Crossbody satchel strap + hip pouch
    const strap = new THREE.Mesh(new RoundedBoxGeometry(0.10, 1.08, 0.62, 2, 0.02), brownLeather);
    strap.position.set(0, -0.02, 0);
    strap.rotation.z = 0.66;
    groups.torso.add(strap);

    const satchel = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.30, 0.34, 3, 0.04), brownLeather);
    satchel.position.set(-0.52, -0.44, 0.04);
    groups.torso.add(satchel);

    addToolBelt(0x7c4a26, false, false);

    [groups.leftElbow, groups.rightElbow].forEach((el) => {
      const wrist = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.11, 0.28, 2, 0.02), brownLeather);
      wrist.position.set(0, -0.35, 0);
      el.add(wrist);
    });

    buildCargoPantsAndBoots(0x7c4a26, 0x451a03, undefined, true);

    // Silver Shovel held in RIGHT hand
    const shovel = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.96, 10), woodMat);
    shaft.position.set(0, 0.24, 0);
    shovel.add(shaft);
    const blade = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.38, 0.05, 2, 0.02), silverMat);
    blade.position.set(0, 0.78, 0);
    shovel.add(blade);
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.024, 6, 12), darkCharcoal);
    grip.position.set(0, -0.26, 0);
    shovel.add(grip);

    shovel.position.set(-0.02, -0.44, 0.16);
    shovel.rotation.set(0.35, 0, 0.12);
    groups.rightElbow.add(shovel);
  } else if (officialId === 'char5') {
    // THEO: Green brick-grid tee w/ dark green cuff bands, brown cargo pants, holding green 2-stud brick
    const brickTex = createBrickGridTexture('#49b928', '#2d7a16');
    const brickPanelMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.55 });
    const darkGreenMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55 });

    const frontPanel = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.90, 0.58, 2, 0.05), brickPanelMat);
    groups.torso.add(frontPanel);

    [groups.leftArm, groups.rightArm].forEach((arm) => {
      const cuff = new THREE.Mesh(new RoundedBoxGeometry(0.35, 0.10, 0.35, 2, 0.02), darkGreenMat);
      cuff.position.set(0, -0.26, 0);
      arm.add(cuff);
    });
    [groups.leftElbow, groups.rightElbow].forEach((el) => {
      const wrist = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.12, 0.28, 2, 0.02), darkCharcoal);
      wrist.position.set(0, -0.34, 0);
      el.add(wrist);
    });

    buildCargoPantsAndBoots(0x784421, 0x3b2314);

    // Classic Green 2-Stud Building Block in RIGHT hand
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.35 });
    const brick = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.28, 0.30, 2, 0.03), brickMat);
    brick.position.set(0.18, -0.46, 0.24);
    groups.rightElbow.add(brick);
    [-0.11, 0.11].forEach((sx) => {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 12), brickMat);
      stud.position.set(0.18 + sx, -0.28, 0.24);
      groups.rightElbow.add(stud);
    });
  } else if (officialId === 'char6') {
    // LUCAS: Open teal/orange vest over white tee, tan cargo pants w/ knee patches, glowing golden energy cube + silver wrench
    const tealVestMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });
    const orangeTrimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });

    const whiteCenter = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.88, 0.59, 2, 0.02), whiteMat);
    whiteCenter.position.set(0, 0.01, 0.02);
    groups.torso.add(whiteCenter);

    [-0.28, 0.28].forEach((sx) => {
      const side = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.84, 0.60, 2, 0.03), tealVestMat);
      side.position.set(sx, 0.02, 0);
      groups.torso.add(side);

      const trim = new THREE.Mesh(new RoundedBoxGeometry(0.33, 0.12, 0.61, 2, 0.02), orangeTrimMat);
      trim.position.set(sx, -0.34, 0);
      groups.torso.add(trim);

      const shoulderTrim = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.14, 0.61, 2, 0.02), orangeTrimMat);
      shoulderTrim.position.set(sx, 0.40, 0);
      groups.torso.add(shoulderTrim);
    });

    addToolBelt(0x7c4a26, false, false);
    [groups.leftElbow, groups.rightElbow].forEach((el) => {
      const wrist = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.11, 0.28, 2, 0.02), brownLeather);
      wrist.position.set(0, -0.35, 0);
      el.add(wrist);
    });

    buildCargoPantsAndBoots(0x7c4a26, 0x3b2314, 0x9c7b52);

    // Silver Wrench held in LEFT hand
    const wrench = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.52, 0.05, 2, 0.02), silverMat);
    wrench.position.set(0, -0.46, 0.16);
    wrench.rotation.x = Math.PI / 2.6;
    groups.leftElbow.add(wrench);

    // Glowing Translucent Golden-Orange Energy Cube floating above RIGHT hand
    const cubeGroup = new THREE.Group();
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.68,
      roughness: 0.1,
    });
    const core = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.24, 0.24, 2, 0.04), coreMat);
    const outer = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.06), outerMat);
    cubeGroup.add(core);
    cubeGroup.add(outer);
    cubeGroup.position.set(0, -0.42, 0.34);
    groups.rightElbow.add(cubeGroup);

    return (time: number) => {
      cubeGroup.position.y = -0.38 + Math.sin(time * 3.8) * 0.08;
      cubeGroup.rotation.y = time * 1.6;
      cubeGroup.rotation.x = Math.sin(time * 1.9) * 0.25;
    };
  } else if (officialId === 'char7') {
    // KAEL: Purple brick-grid tee, purple wristbands, tool belt w/ wrench & screwdriver, dark navy cargo pants, crate on right shoulder
    const purpleGrid = createBrickGridTexture('#7e3af2', '#5b21b6');
    const purpleTeeMesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.92, 0.90, 0.58, 2, 0.05),
      new THREE.MeshStandardMaterial({ map: purpleGrid, roughness: 0.55 })
    );
    groups.torso.add(purpleTeeMesh);

    const purpleAccent = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.5 });
    [groups.leftElbow, groups.rightElbow].forEach((el) => {
      const wrist = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.12, 0.28, 2, 0.02), purpleAccent);
      wrist.position.set(0, -0.34, 0);
      el.add(wrist);
    });

    addToolBelt(0x7c4a26, true, false);

    // Wooden Logistics Crate resting on RIGHT shoulder
    const crate = new THREE.Group();
    const crateFrame = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.52, 0.56, 2, 0.04), woodMat);
    crateFrame.castShadow = true;
    crate.add(crateFrame);
    const crateInner = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.44, 0.58, 1, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xc28a3a, roughness: 0.72 })
    );
    crate.add(crateInner);
    crate.position.set(-0.60, 0.64, -0.04);
    crate.rotation.set(0.08, 0.15, 0.12);
    groups.torso.add(crate);

    buildCargoPantsAndBoots(0x1e293b, 0x3b2314);
  }

  return null;
}

// ---------------------------------------------------------------------------
// PROCEDURAL HATS, ACCESSORIES, PETS & TOOLS (3-12 PARTS)
// ---------------------------------------------------------------------------
export function buildHat(container: THREE.Group, hatType: AvatarConfig['hat']) {
  clearGroupChildren(container);
  if (hatType === 'none') return;

  if (hatType === 'fedora') {
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.07, 24), feltMat);
    brim.position.y = 0.52;
    container.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.52, 24), feltMat);
    crown.position.y = 0.78;
    container.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.1, 24), bandMat);
    band.position.y = 0.60;
    container.add(band);
  } else if (hatType === 'dominus') {
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85 });
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.76, 20, 16), hoodMat);
    hood.scale.set(1.0, 1.08, 1.08);
    hood.position.y = 0.04;
    container.add(hood);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    [-0.20, 0.20].forEach((ex, i) => {
      const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), eyeMat);
      eye.rotation.z = Math.PI / 2 + (i === 0 ? 0.2 : -0.2);
      eye.position.set(ex, 0.08, 0.76);
      container.add(eye);
    });

    const wingMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });
    [-0.74, 0.74].forEach((side) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 16), wingMat);
      ring.position.set(side, 0.08, 0);
      ring.rotation.y = Math.PI / 2;
      container.add(ring);
    });
  } else if (hatType === 'valkyrie') {
    const helmMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 });
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      helmMat
    );
    helm.position.y = 0.12;
    container.add(helm);

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
    [-0.68, 0.68].forEach((side, idx) => {
      const wing = new THREE.Mesh(createCurvedHairLockGeom(0.75, 0.26, 0.08, -0.2, side * 0.2), goldMat);
      wing.position.set(side, 0.45, -0.05);
      wing.rotation.z = idx === 0 ? 2.4 : -2.4;
      container.add(wing);
    });
  } else if (hatType === 'tophat') {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.86, 0.07, 24),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3 })
    );
    brim.position.y = 0.52;
    container.add(brim);

    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.54, 0.95, 24),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.6, roughness: 0.2 })
    );
    pipe.position.y = 0.98;
    container.add(pipe);
  } else if (hatType === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.65 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat
    );
    dome.position.y = 0.26;
    container.add(dome);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.05, 16, 1, false, -1.0, 2.0), capMat);
    visor.position.set(0, 0.28, 0.35);
    visor.rotation.x = 0.18;
    container.add(visor);
  } else if (hatType === 'antlers') {
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.4 });
    [-0.42, 0.42].forEach((x, i) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72), antlerMat);
      base.position.set(x, 0.72, 0);
      base.rotation.z = i === 0 ? -0.4 : 0.4;
      container.add(base);
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.44), antlerMat);
      branch.position.set(x * 1.45, 0.95, 0.08);
      branch.rotation.z = i === 0 ? -0.8 : 0.8;
      container.add(branch);
    });
  } else if (hatType === 'samurai') {
    const kabuto = new THREE.Mesh(
      new THREE.SphereGeometry(0.66, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.3 })
    );
    kabuto.position.y = 0.24;
    container.add(kabuto);

    const crest = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.045, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.15 })
    );
    crest.position.set(0, 0.75, 0.46);
    crest.rotation.z = Math.PI;
    container.add(crest);
  }
}

export function buildAccessory(container: THREE.Group, accType: AvatarConfig['accessory']) {
  clearGroupChildren(container);
  if (accType === 'none') return;

  if (accType === 'sword_back') {
    const scabbard = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.06, 1.65, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
    );
    scabbard.position.set(0, 0, -0.38);
    scabbard.rotation.z = 0.6;
    container.add(scabbard);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8 })
    );
    handle.position.set(-0.52, 0.85, -0.38);
    handle.rotation.z = 0.6;
    container.add(handle);
  } else if (accType === 'wings_angel') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.15,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0.3,
    });
    [-1, 1].forEach((dir) => {
      const wing = new THREE.Mesh(
        createCurvedHairLockGeom(1.3, 0.55, 0.1, -0.25, dir * 0.35, 0.15),
        wingMat
      );
      wing.position.set(dir * 0.25, 0.35, -0.35);
      wing.rotation.z = dir * 1.15;
      wing.rotation.y = dir * 0.25;
      container.add(wing);
    });
  } else if (accType === 'wings_demon') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.65,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.25,
    });
    [-1, 1].forEach((dir) => {
      const wing = new THREE.Mesh(
        createCurvedHairLockGeom(1.3, 0.58, 0.1, -0.28, dir * 0.35, 0.1),
        wingMat
      );
      wing.position.set(dir * 0.25, 0.38, -0.35);
      wing.rotation.z = dir * 1.25;
      wing.rotation.y = dir * 0.3;
      container.add(wing);
    });
  }
}

export function buildPet(petType: AvatarConfig['pet']): THREE.Group {
  const pet = new THREE.Group();
  if (petType === 'doge') {
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 })
    );
    head.scale.set(1.05, 0.92, 1.0);
    pet.add(head);

    const snout = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
    );
    snout.position.set(0, -0.08, 0.30);
    pet.add(snout);

    [-0.22, 0.22].forEach((x) => {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xb45309 })
      );
      ear.position.set(x, 0.30, -0.06);
      pet.add(ear);
    });
  } else if (petType === 'dragon') {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.35, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35 })
    );
    body.rotation.x = Math.PI / 2;
    pet.add(body);

    const wings = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3 })
    );
    wings.scale.set(1.4, 0.1, 0.6);
    wings.position.set(0, 0.20, 0);
    pet.add(wings);
  } else if (petType === 'robot') {
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.2 })
    );
    pet.add(head);

    const visor = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.26, 4, 8),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
    );
    visor.rotation.z = Math.PI / 2;
    visor.position.set(0, 0.06, 0.30);
    pet.add(visor);
  }
  return pet;
}

function buildSwordMesh(): THREE.Group {
  const sword = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.55, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 })
  );
  handle.rotation.x = Math.PI / 2;
  sword.add(handle);

  const guard = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.06, 0.38, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.2 })
  );
  guard.rotation.z = Math.PI / 2;
  guard.position.z = 0.30;
  sword.add(guard);

  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 1.75, 4),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.1 })
  );
  blade.scale.set(1.0, 1.0, 0.25);
  blade.rotation.x = Math.PI / 2;
  blade.position.z = 1.18;
  sword.add(blade);
  return sword;
}

function buildCoilMesh(colorHex: string): THREE.Group {
  const coil = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.7,
    roughness: 0.2,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.6,
  });
  [0, 0.28, -0.28].forEach((y, idx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(idx === 0 ? 0.95 : 0.80, 0.08, 8, 24), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    coil.add(ring);
  });
  return coil;
}

function buildBlasterMesh(): THREE.Group {
  const blaster = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.55, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 })
  );
  body.rotation.x = Math.PI / 2;
  blaster.add(body);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 })
  );
  barrel.position.z = 0.52;
  barrel.rotation.x = Math.PI / 2;
  blaster.add(barrel);

  const tank = new THREE.Mesh(
    new THREE.SphereGeometry(0.20, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.2 })
  );
  tank.position.set(0, 0.28, 0.08);
  blaster.add(tank);

  return blaster;
}

function buildBloxiColaMesh(): THREE.Group {
  const can = new THREE.Group();
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.48, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5, roughness: 0.3 })
  );
  cylinder.rotation.x = Math.PI / 2;
  can.add(cylinder);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
  );
  lid.position.z = 0.24;
  lid.rotation.x = Math.PI / 2;
  can.add(lid);
  return can;
}

function buildBuildToolMesh(): THREE.Group {
  const hammer = new THREE.Group();
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.7, 10),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6 })
  );
  rod.rotation.x = Math.PI / 2;
  hammer.add(rod);

  const head = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.22, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.4 })
  );
  head.rotation.z = Math.PI / 2;
  head.position.z = 0.38;
  hammer.add(head);
  return hammer;
}

function buildPaintHoseMesh(colorHex: number = 0xf97316): THREE.Group {
  const hoseGroup = new THREE.Group();
  const darkGripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.8 });
  const paintAccentMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.36, 10), darkGripMat);
  grip.position.set(0, -0.06, 0.04);
  hoseGroup.add(grip);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.72, 12), darkGripMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.06, 0.34);
  hoseGroup.add(barrel);

  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.095, 0.22, 14), paintAccentMat);
  tip.rotation.x = Math.PI / 2;
  tip.position.set(0, 0.06, 0.75);
  hoseGroup.add(tip);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), metalMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.06, 0.62);
  hoseGroup.add(collar);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.04, -0.04),
    new THREE.Vector3(0.18, -0.06, -0.38),
    new THREE.Vector3(0.36, 0.22, -0.78),
    new THREE.Vector3(0.42, 0.62, -0.95),
  ]);
  const tubeGeom = new THREE.TubeGeometry(curve, 14, 0.06, 8, false);
  const tube = new THREE.Mesh(tubeGeom, paintAccentMat);
  hoseGroup.add(tube);

  return hoseGroup;
}

export function buildEquippedToolGroup(
  toolId: string | null,
  accentColorHex: number = 0xf97316
): { mesh: THREE.Group; mount: 'hand' | 'coil' } | null {
  if (!toolId) return null;
  if (toolId === 'sword') {
    return { mesh: buildSwordMesh(), mount: 'hand' };
  }
  if (toolId === 'speed_coil') {
    return { mesh: buildCoilMesh('#06b6d4'), mount: 'coil' };
  }
  if (toolId === 'gravity_coil') {
    return { mesh: buildCoilMesh('#d946ef'), mount: 'coil' };
  }
  if (toolId === 'paintball') {
    return { mesh: buildBlasterMesh(), mount: 'hand' };
  }
  if (toolId === 'paint_hose') {
    return { mesh: buildPaintHoseMesh(accentColorHex), mount: 'hand' };
  }
  if (toolId === 'cola') {
    return { mesh: buildBloxiColaMesh(), mount: 'hand' };
  }
  if (toolId === 'build_tool') {
    return { mesh: buildBuildToolMesh(), mount: 'hand' };
  }
  return null;
}

export function createInkBackpackRig() {
  const group = new THREE.Group();
  group.visible = false;

  const inkPackLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const inkPackNozzleMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.3,
  });

  const packShellMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
  const packGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.35,
    roughness: 0.15,
    metalness: 0.2,
  });

  [-0.25, 0.25].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16, Math.PI), packShellMat);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(sx, 0.12, -0.02);
    group.add(strap);
  });

  const packPlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 0.42, 4, 12), packShellMat);
  packPlate.scale.set(1.15, 1.0, 0.35);
  packPlate.position.set(0, 0.08, -0.34);
  group.add(packPlate);

  const packGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.96, 16), packGlassMat);
  packGlass.position.set(0, 0.12, -0.58);
  group.add(packGlass);

  const packCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.12, 16), packShellMat);
  packCapTop.position.set(0, 0.62, -0.58);
  group.add(packCapTop);

  const packCapBot = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.12, 16), packShellMat);
  packCapBot.position.set(0, -0.38, -0.58);
  group.add(packCapBot);

  const inkLiquidGeom = new THREE.CylinderGeometry(0.24, 0.24, 0.84, 14);
  inkLiquidGeom.translate(0, 0.42, 0);
  const inkLiquidMesh = new THREE.Mesh(inkLiquidGeom, inkPackLiquidMat);
  inkLiquidMesh.position.set(0, -0.31, -0.58);
  group.add(inkLiquidMesh);

  const packValve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 10), inkPackNozzleMat);
  packValve.rotation.z = Math.PI / 2;
  packValve.position.set(-0.34, -0.20, -0.52);
  group.add(packValve);

  const update = (enabled: boolean, colorHex: number = 0xf97316, fillRatio: number = 1) => {
    group.visible = enabled;
    if (!enabled) return;
    inkPackLiquidMat.color.setHex(colorHex);
    inkPackLiquidMat.emissive.setHex(colorHex);
    inkPackNozzleMat.color.setHex(colorHex);
    const clamped = Math.max(0.02, Math.min(1, fillRatio));
    inkLiquidMesh.scale.y = clamped;
    inkLiquidMesh.visible = fillRatio > 0.01;
  };

  return { group, update };
}

export function createFlashlightRig() {
  const group = new THREE.Group();
  group.visible = false;

  const lanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 })
  );
  lanternBody.rotation.x = Math.PI / 2;
  lanternBody.position.set(0.24, 0.22, 0.34);
  group.add(lanternBody);

  const lanternSpot = new THREE.SpotLight(0xfff7ed, 28, 38, Math.PI / 4.2, 0.45, 1.3);
  lanternSpot.position.set(0.24, 0.22, 0.42);
  const lanternTarget = new THREE.Object3D();
  lanternTarget.position.set(0.24, -0.35, 14);
  group.add(lanternTarget);
  lanternSpot.target = lanternTarget;
  group.add(lanternSpot);

  const setEnabled = (enabled: boolean) => {
    group.visible = enabled;
  };

  return { group, setEnabled };
}
