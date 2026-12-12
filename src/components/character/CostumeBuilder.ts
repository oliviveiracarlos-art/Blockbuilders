/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { CharacterRig } from './CharacterMesh';

/**
 * 3D Costume Modeling Engine for BLOCK BUILDERS
 * Generates true 3D wearable geometry, hoods, animal ears, horns, tails, wings,
 * crowns, pauldrons and accessories attached to the Noob character rig.
 */

// Name identifier for costume group attached to character parts
const COSTUME_TAG = 'BLOCK_BUILDERS_SKIN_ATTACHMENT';

/**
 * Removes any currently equipped skin attachments from the character rig
 */
function getCostumeTargetNodes(rig: CharacterRig): THREE.Object3D[] {
  const candidates: Array<THREE.Object3D | undefined> = [
    rig.head,
    rig.torso,
    rig.leftArm,
    rig.rightArm,
    rig.leftLeg,
    rig.rightLeg,
    rig.attachmentSockets?.head,
    rig.attachmentSockets?.back,
    rig.attachmentSockets?.chest,
    rig.attachmentSockets?.rightHand,
    rig.attachmentSockets?.leftHand,
    rig.attachmentSockets?.pet,
  ];
  return Array.from(new Set(candidates.filter((n): n is THREE.Object3D => Boolean(n))));
}

/**
 * Removes any currently equipped skin attachments from the character rig
 */
export function removeSkinCostume(rig: CharacterRig) {
  const targets = getCostumeTargetNodes(rig);

  targets.forEach((target) => {
    const toRemove: THREE.Object3D[] = [];
    target.children.forEach((child) => {
      if (child.name === COSTUME_TAG) {
        toRemove.push(child);
      }
    });
    toRemove.forEach((child) => {
      target.remove(child);
      child.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          const mesh = node as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            mesh.material.dispose();
          }
        }
      });
    });
  });
}

/**
 * Applies one of the 24 official BLOCK BUILDERS 3D skins to the character rig
 */
export function applySkinCostume(rig: CharacterRig, skinId: string | null) {
  // Always clean previous costume first
  removeSkinCostume(rig);

  if (!skinId) return;

  // Material helpers
  const matStandard = (color: string | number, roughness = 0.4, metalness = 0.1) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness,
      metalness,
    });

  const matGlossy = (color: string | number) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.15,
      metalness: 0.25,
    });

  const matMetallic = (color: string | number, roughness = 0.25, metalness = 0.85) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness,
      metalness,
    });

  const matEmissive = (color: string | number, emissiveColor: string | number, intensity = 0.8) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      emissive: new THREE.Color(emissiveColor),
      emissiveIntensity: intensity,
      roughness: 0.2,
      metalness: 0.2,
    });

  const matGlass = (color: string | number, opacity = 0.6) =>
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.6,
      ior: 1.4,
    });

  const isExternal = Boolean(rig.isExternalModel);
  const headMount = isExternal ? (rig.attachmentSockets?.head || rig.head) : rig.head;
  const torsoMount = isExternal ? (rig.attachmentSockets?.back || rig.torso) : rig.torso;

  // Base attachment groups (calibrated to procedural proportions or external socket scale)
  const headCostume = new THREE.Group();
  headCostume.name = COSTUME_TAG;
  headCostume.scale.setScalar(isExternal ? 0.95 : 1.06);
  headCostume.position.set(0, isExternal ? 0.0 : 0.04, 0);
  headMount.add(headCostume);

  const torsoCostume = new THREE.Group();
  torsoCostume.name = COSTUME_TAG;
  torsoCostume.scale.set(0.58, 0.58, 0.65);
  if (isExternal) {
    // Compensate back socket Z offset so torso/wing attachments hug the external character back/shoulders
    torsoCostume.position.set(0, -0.05, 0.24);
  }
  torsoMount.add(torsoCostume);

  const leftArmCostume = new THREE.Group();
  leftArmCostume.name = COSTUME_TAG;
  leftArmCostume.scale.set(0.55, 0.54, 0.55);
  rig.leftArm.add(leftArmCostume);

  const rightArmCostume = new THREE.Group();
  rightArmCostume.name = COSTUME_TAG;
  rightArmCostume.scale.set(0.55, 0.54, 0.55);
  rig.rightArm.add(rightArmCostume);

  const leftLegCostume = new THREE.Group();
  leftLegCostume.name = COSTUME_TAG;
  leftLegCostume.scale.set(0.62, 0.86, 0.62);
  rig.leftLeg.add(leftLegCostume);

  const rightLegCostume = new THREE.Group();
  rightLegCostume.name = COSTUME_TAG;
  rightLegCostume.scale.set(0.62, 0.86, 0.62);
  rig.rightLeg.add(rightLegCostume);

  // Helper to add mesh with shadows
  const addMesh = (parent: THREE.Group, geom: THREE.BufferGeometry, mat: THREE.Material, pos?: THREE.Vector3, rot?: THREE.Euler, scale?: THREE.Vector3) => {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (pos) mesh.position.copy(pos);
    if (rot) mesh.rotation.copy(rot);
    if (scale) mesh.scale.copy(scale);
    parent.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. COMMON SKINS (500 MOEDAS)
  // =========================================================================

  if (skinId === 'pintinho') {
    // PINTINHO: Macacão amarelo de pintinho, bico laranja no capuz, asinhas, pés laranja
    const chickYellow = '#fde047';
    const chickOrange = '#f97316';

    // Chick Hood Cap
    addMesh(headCostume, new THREE.BoxGeometry(1.08, 0.35, 1.08), matStandard(chickYellow), new THREE.Vector3(0, 0.45, 0));
    // Orange Beak (3D Cone)
    const beak = addMesh(headCostume, new THREE.ConeGeometry(0.22, 0.45, 4), matStandard(chickOrange), new THREE.Vector3(0, 0.15, 0.65));
    beak.rotation.x = Math.PI / 2;
    beak.rotation.y = Math.PI / 4;
    // Eyes on Hood
    addMesh(headCostume, new THREE.SphereGeometry(0.1, 8, 8), matStandard('#18181b'), new THREE.Vector3(-0.25, 0.35, 0.55));
    addMesh(headCostume, new THREE.SphereGeometry(0.1, 8, 8), matStandard('#18181b'), new THREE.Vector3(0.25, 0.35, 0.55));
    // Tiny Feather Crest on Top
    addMesh(headCostume, new THREE.ConeGeometry(0.12, 0.35, 5), matStandard(chickOrange), new THREE.Vector3(0, 0.75, 0));

    // Chick Wings on Arms
    addMesh(leftArmCostume, new THREE.BoxGeometry(0.22, 0.9, 0.65), matStandard(chickYellow), new THREE.Vector3(0.4, -0.85, 0));
    addMesh(rightArmCostume, new THREE.BoxGeometry(0.22, 0.9, 0.65), matStandard(chickYellow), new THREE.Vector3(-0.4, -0.85, 0));

    // Orange Webbed Feet
    addMesh(leftLegCostume, new THREE.BoxGeometry(0.85, 0.22, 1.05), matStandard(chickOrange), new THREE.Vector3(0, -1.8, 0.15));
    addMesh(rightLegCostume, new THREE.BoxGeometry(0.85, 0.22, 1.05), matStandard(chickOrange), new THREE.Vector3(0, -1.8, 0.15));
  } else if (skinId === 'coelhinho') {
    // COELHINHO: Fantasia pastel de coelho, orelhas longas caídas, capuz fofo e rabinho
    const bunnyPastel = '#fbcfe8';
    const innerPink = '#f472b6';

    // Left Floppy Ear
    const leftEar = addMesh(headCostume, new THREE.CylinderGeometry(0.14, 0.18, 1.1, 8), matStandard(bunnyPastel), new THREE.Vector3(0.38, 0.95, -0.05));
    leftEar.rotation.z = -0.35;
    leftEar.rotation.x = -0.15;
    addMesh(leftEar as any, new THREE.CylinderGeometry(0.08, 0.12, 1.0, 8), matStandard(innerPink), new THREE.Vector3(0, 0, 0.08));

    // Right Floppy Ear
    const rightEar = addMesh(headCostume, new THREE.CylinderGeometry(0.14, 0.18, 1.1, 8), matStandard(bunnyPastel), new THREE.Vector3(-0.38, 0.95, -0.05));
    rightEar.rotation.z = 0.35;
    rightEar.rotation.x = -0.15;
    addMesh(rightEar as any, new THREE.CylinderGeometry(0.08, 0.12, 1.0, 8), matStandard(innerPink), new THREE.Vector3(0, 0, 0.08));

    // Cute Bunny Nose & Cheeks
    addMesh(headCostume, new THREE.SphereGeometry(0.12, 8, 8), matStandard(innerPink), new THREE.Vector3(0, 0.05, 0.58));

    // Fluffy Round Cotton Tail on Torso back
    addMesh(torsoCostume, new THREE.SphereGeometry(0.28, 12, 12), matStandard('#ffffff'), new THREE.Vector3(0, -0.7, -0.58));

    // Soft Belly Patch
    addMesh(torsoCostume, new THREE.BoxGeometry(1.1, 1.2, 0.1), matStandard('#ffffff'), new THREE.Vector3(0, -0.1, 0.48));
  } else if (skinId === 'gatinho') {
    // GATINHO: Macacão de gatinho, orelhas triangulares, bigodes, patinhas e cauda
    const catColor = '#fdba74';
    const catWhite = '#ffffff';

    // Pointed Cat Ears on Head
    const earGeom = new THREE.ConeGeometry(0.24, 0.45, 4);
    const earL = addMesh(headCostume, earGeom, matStandard(catColor), new THREE.Vector3(0.4, 0.72, 0));
    earL.rotation.y = Math.PI / 4;
    earL.rotation.z = -0.18;
    const earR = addMesh(headCostume, earGeom, matStandard(catColor), new THREE.Vector3(-0.4, 0.72, 0));
    earR.rotation.y = Math.PI / 4;
    earR.rotation.z = 0.18;

    // Cat Nose
    addMesh(headCostume, new THREE.ConeGeometry(0.08, 0.15, 3), matStandard('#fb7185'), new THREE.Vector3(0, 0.06, 0.56));

    // Feline Curving Tail on Back
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.7, -0.5);
    const tailSeg1 = addMesh(tailGroup as any, new THREE.CylinderGeometry(0.1, 0.1, 0.7, 8), matStandard(catColor), new THREE.Vector3(0, 0.25, -0.25));
    tailSeg1.rotation.x = -0.8;
    const tailSeg2 = addMesh(tailGroup as any, new THREE.CylinderGeometry(0.09, 0.1, 0.5, 8), matStandard(catWhite), new THREE.Vector3(0, 0.65, -0.45));
    tailSeg2.rotation.x = 0.4;
    torsoCostume.add(tailGroup);

    // Paw Pads on Limbs
    addMesh(leftArmCostume, new THREE.BoxGeometry(0.8, 0.25, 0.8), matStandard(catWhite), new THREE.Vector3(0, -1.75, 0));
    addMesh(rightArmCostume, new THREE.BoxGeometry(0.8, 0.25, 0.8), matStandard(catWhite), new THREE.Vector3(0, -1.75, 0));
  } else if (skinId === 'ursinho') {
    // URSINHO: Fantasia de urso marrom, orelhas redondas, textura e barriga clara
    const bearBrown = '#78350f';
    const bearBeige = '#fde68a';

    // Round Bear Ears
    addMesh(headCostume, new THREE.CylinderGeometry(0.25, 0.25, 0.12, 12), matStandard(bearBrown), new THREE.Vector3(0.48, 0.65, 0), new THREE.Euler(0, 0, Math.PI / 2));
    addMesh(headCostume, new THREE.CylinderGeometry(0.15, 0.15, 0.14, 12), matStandard(bearBeige), new THREE.Vector3(0.48, 0.65, 0.02), new THREE.Euler(0, 0, Math.PI / 2));
    addMesh(headCostume, new THREE.CylinderGeometry(0.25, 0.25, 0.12, 12), matStandard(bearBrown), new THREE.Vector3(-0.48, 0.65, 0), new THREE.Euler(0, 0, Math.PI / 2));
    addMesh(headCostume, new THREE.CylinderGeometry(0.15, 0.15, 0.14, 12), matStandard(bearBeige), new THREE.Vector3(-0.48, 0.65, 0.02), new THREE.Euler(0, 0, Math.PI / 2));

    // Bear Snout
    addMesh(headCostume, new THREE.BoxGeometry(0.5, 0.32, 0.25), matStandard(bearBeige), new THREE.Vector3(0, -0.05, 0.58));
    addMesh(headCostume, new THREE.SphereGeometry(0.09, 8, 8), matStandard('#1c1917'), new THREE.Vector3(0, 0.06, 0.7));

    // Plush Belly Oval
    addMesh(torsoCostume, new THREE.BoxGeometry(1.15, 1.3, 0.12), matStandard(bearBeige), new THREE.Vector3(0, -0.1, 0.48));
    // Little Bear Tail
    addMesh(torsoCostume, new THREE.SphereGeometry(0.2, 8, 8), matStandard(bearBrown), new THREE.Vector3(0, -0.7, -0.55));
  } else if (skinId === 'sapo') {
    // SAPO: Macacão de sapo verde, olhos saltados no capuz e patas com membranas
    const frogGreen = '#22c55e';
    const frogBelly = '#bbf7d0';

    // Elevated Frog Eyes on top of hood
    const eyeBaseL = addMesh(headCostume, new THREE.SphereGeometry(0.28, 12, 12), matStandard(frogGreen), new THREE.Vector3(0.38, 0.68, 0.25));
    addMesh(eyeBaseL as any, new THREE.SphereGeometry(0.2, 10, 10), matStandard('#ffffff'), new THREE.Vector3(0, 0.05, 0.14));
    addMesh(eyeBaseL as any, new THREE.SphereGeometry(0.11, 8, 8), matStandard('#000000'), new THREE.Vector3(0, 0.05, 0.26));

    const eyeBaseR = addMesh(headCostume, new THREE.SphereGeometry(0.28, 12, 12), matStandard(frogGreen), new THREE.Vector3(-0.38, 0.68, 0.25));
    addMesh(eyeBaseR as any, new THREE.SphereGeometry(0.2, 10, 10), matStandard('#ffffff'), new THREE.Vector3(0, 0.05, 0.14));
    addMesh(eyeBaseR as any, new THREE.SphereGeometry(0.11, 8, 8), matStandard('#000000'), new THREE.Vector3(0, 0.05, 0.26));

    // Frog Belly Patch
    addMesh(torsoCostume, new THREE.BoxGeometry(1.2, 1.4, 0.1), matStandard(frogBelly), new THREE.Vector3(0, -0.15, 0.48));

    // Webbed Feet
    addMesh(leftLegCostume, new THREE.BoxGeometry(1.1, 0.16, 1.15), matStandard(frogGreen), new THREE.Vector3(0.08, -1.82, 0.2));
    addMesh(rightLegCostume, new THREE.BoxGeometry(1.1, 0.16, 1.15), matStandard(frogGreen), new THREE.Vector3(-0.08, -1.82, 0.2));
  } else if (skinId === 'panda') {
    // PANDA: Fantasia preto e branco de panda, capuz arredondado, orelhas e barriga
    const pandaBlack = '#18181b';
    const pandaWhite = '#f8fafc';

    // Black Panda Ears
    addMesh(headCostume, new THREE.SphereGeometry(0.25, 10, 10), matStandard(pandaBlack), new THREE.Vector3(0.48, 0.62, 0));
    addMesh(headCostume, new THREE.SphereGeometry(0.25, 10, 10), matStandard(pandaBlack), new THREE.Vector3(-0.48, 0.62, 0));

    // Panda Eye Patches
    const patchL = addMesh(headCostume, new THREE.BoxGeometry(0.3, 0.35, 0.08), matStandard(pandaBlack), new THREE.Vector3(0.26, 0.08, 0.52));
    patchL.rotation.z = -0.2;
    const patchR = addMesh(headCostume, new THREE.BoxGeometry(0.3, 0.35, 0.08), matStandard(pandaBlack), new THREE.Vector3(-0.26, 0.08, 0.52));
    patchR.rotation.z = 0.2;

    // White Belly
    addMesh(torsoCostume, new THREE.BoxGeometry(1.25, 1.35, 0.1), matStandard(pandaWhite), new THREE.Vector3(0, -0.15, 0.48));
    // Black Tail
    addMesh(torsoCostume, new THREE.SphereGeometry(0.2, 8, 8), matStandard(pandaBlack), new THREE.Vector3(0, -0.7, -0.55));
  }

  // =========================================================================
  // 2. RARE SKINS (1.200 MOEDAS)
  // =========================================================================

  else if (skinId === 'dinossauro') {
    // DINOSSAURO: Macacão verde de dinossauro, espinhos dorsais, cauda longa e capuz com dentes
    const dinoGreen = '#15803d';
    const spikeYellow = '#facc15';

    // Dorsal Spikes on Head
    for (let i = 0; i < 3; i++) {
      const sp = addMesh(headCostume, new THREE.ConeGeometry(0.18, 0.4, 4), matStandard(spikeYellow), new THREE.Vector3(0, 0.65 - i * 0.15, -0.45 + i * 0.35));
      sp.rotation.x = -0.35 * i;
    }

    // Torso Spikes on Back
    for (let i = 0; i < 3; i++) {
      addMesh(torsoCostume, new THREE.ConeGeometry(0.18, 0.45, 4), matStandard(spikeYellow), new THREE.Vector3(0, 0.5 - i * 0.55, -0.65), new THREE.Euler(Math.PI / 2, 0, 0));
    }

    // Long Dinosaur Tail
    const dinoTail = new THREE.Group();
    dinoTail.position.set(0, -0.75, -0.5);
    addMesh(dinoTail as any, new THREE.ConeGeometry(0.35, 1.4, 6), matStandard(dinoGreen), new THREE.Vector3(0, -0.2, -0.65), new THREE.Euler(-Math.PI / 3, 0, 0));
    addMesh(dinoTail as any, new THREE.ConeGeometry(0.12, 0.3, 4), matStandard(spikeYellow), new THREE.Vector3(0, 0.2, -0.65), new THREE.Euler(Math.PI / 2, 0, 0));
    torsoCostume.add(dinoTail);

    // Teeth trim on Hood brow
    for (let i = -2; i <= 2; i++) {
      addMesh(headCostume, new THREE.ConeGeometry(0.06, 0.15, 3), matStandard('#ffffff'), new THREE.Vector3(i * 0.18, 0.38, 0.54), new THREE.Euler(Math.PI, 0, 0));
    }
  } else if (skinId === 'raposa') {
    // RAPOSA: Macacão laranja de raposa, barriguinha branca, orelhas pontudas e cauda felpuda
    const foxOrange = '#ea580c';
    const foxWhite = '#ffffff';

    // Large Pointed Fox Ears
    const earGeom = new THREE.ConeGeometry(0.28, 0.65, 4);
    const earL = addMesh(headCostume, earGeom, matStandard(foxOrange), new THREE.Vector3(0.42, 0.8, 0.05), new THREE.Euler(0, Math.PI / 4, -0.25));
    addMesh(earL as any, new THREE.ConeGeometry(0.16, 0.5, 4), matStandard(foxWhite), new THREE.Vector3(0, 0, 0.08));
    const earR = addMesh(headCostume, earGeom, matStandard(foxOrange), new THREE.Vector3(-0.42, 0.8, 0.05), new THREE.Euler(0, Math.PI / 4, 0.25));
    addMesh(earR as any, new THREE.ConeGeometry(0.16, 0.5, 4), matStandard(foxWhite), new THREE.Vector3(0, 0, 0.08));

    // White Chest Tuft
    addMesh(torsoCostume, new THREE.BoxGeometry(1.1, 1.2, 0.1), matStandard(foxWhite), new THREE.Vector3(0, 0.1, 0.48));

    // Huge Fluffy Tail with White Tip
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.7, -0.5);
    addMesh(tailGroup as any, new THREE.CylinderGeometry(0.32, 0.16, 1.1, 8), matStandard(foxOrange), new THREE.Vector3(0, 0.35, -0.45), new THREE.Euler(-0.85, 0, 0));
    addMesh(tailGroup as any, new THREE.ConeGeometry(0.32, 0.55, 8), matStandard(foxWhite), new THREE.Vector3(0, 0.85, -0.85), new THREE.Euler(-0.85, 0, 0));
    torsoCostume.add(tailGroup);
  } else if (skinId === 'abelhinha') {
    // ABELHINHA: Fantasia listrada amarela e preta de abelha, asas e anteninhas
    const beeYellow = '#eab308';
    const beeBlack = '#18181b';

    // Coiled Antennae
    const antL = addMesh(headCostume, new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), matStandard(beeBlack), new THREE.Vector3(0.3, 0.75, 0.2), new THREE.Euler(0.2, 0, -0.2));
    addMesh(antL as any, new THREE.SphereGeometry(0.12, 8, 8), matStandard(beeYellow), new THREE.Vector3(0, 0.3, 0));
    const antR = addMesh(headCostume, new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), matStandard(beeBlack), new THREE.Vector3(-0.3, 0.75, 0.2), new THREE.Euler(0.2, 0, 0.2));
    addMesh(antR as any, new THREE.SphereGeometry(0.12, 8, 8), matStandard(beeYellow), new THREE.Vector3(0, 0.3, 0));

    // Striped Abdomen bands on Torso
    addMesh(torsoCostume, new THREE.BoxGeometry(1.65, 0.35, 0.95), matStandard(beeBlack), new THREE.Vector3(0, 0.35, 0));
    addMesh(torsoCostume, new THREE.BoxGeometry(1.65, 0.35, 0.95), matStandard(beeYellow), new THREE.Vector3(0, 0, 0));
    addMesh(torsoCostume, new THREE.BoxGeometry(1.65, 0.35, 0.95), matStandard(beeBlack), new THREE.Vector3(0, -0.35, 0));
    addMesh(torsoCostume, new THREE.BoxGeometry(1.65, 0.35, 0.95), matStandard(beeYellow), new THREE.Vector3(0, -0.7, 0));

    // Translucent Wings on Back
    const wingMat = matGlass('#e0f2fe', 0.55);
    const wingL = addMesh(torsoCostume, new THREE.BoxGeometry(0.06, 1.2, 0.7), wingMat, new THREE.Vector3(0.45, 0.3, -0.75), new THREE.Euler(0.3, 0.4, -0.5));
    const wingR = addMesh(torsoCostume, new THREE.BoxGeometry(0.06, 1.2, 0.7), wingMat, new THREE.Vector3(-0.45, 0.3, -0.75), new THREE.Euler(0.3, -0.4, 0.5));

    // Stinger
    addMesh(torsoCostume, new THREE.ConeGeometry(0.16, 0.4, 6), matStandard(beeBlack), new THREE.Vector3(0, -0.75, -0.65), new THREE.Euler(Math.PI / 2, 0, 0));
  } else if (skinId === 'tubarao') {
    // TUBARÃO: Macacão azul de tubarão, barbatana dorsal, capuz com focinho e dentes
    const sharkBlue = '#0284c7';
    const sharkWhite = '#f1f5f9';

    // Snout Hood with Teeth Rim
    addMesh(headCostume, new THREE.BoxGeometry(1.08, 0.45, 0.6), matStandard(sharkBlue), new THREE.Vector3(0, 0.5, 0.35));
    // Teeth strip
    for (let i = -2; i <= 2; i++) {
      addMesh(headCostume, new THREE.ConeGeometry(0.07, 0.16, 3), matStandard(sharkWhite), new THREE.Vector3(i * 0.18, 0.32, 0.65), new THREE.Euler(Math.PI, 0, 0));
    }

    // Tall Dorsal Fin on Back
    const dorsalFin = addMesh(torsoCostume, new THREE.ConeGeometry(0.15, 1.1, 4), matStandard(sharkBlue), new THREE.Vector3(0, 0.15, -0.75), new THREE.Euler(Math.PI / 3, 0, 0));
    dorsalFin.scale.set(0.3, 1, 2.0);

    // Shark Tail Fin on Lower Torso
    addMesh(torsoCostume, new THREE.BoxGeometry(0.12, 0.75, 0.7), matStandard(sharkBlue), new THREE.Vector3(0, -0.85, -0.75), new THREE.Euler(-0.4, 0, 0));

    // Pectoral Fin cuffs on Arms
    addMesh(leftArmCostume, new THREE.BoxGeometry(0.15, 0.4, 0.55), matStandard(sharkBlue), new THREE.Vector3(0.42, -1.1, -0.15), new THREE.Euler(0, 0, -0.4));
    addMesh(rightArmCostume, new THREE.BoxGeometry(0.15, 0.4, 0.55), matStandard(sharkBlue), new THREE.Vector3(-0.42, -1.1, -0.15), new THREE.Euler(0, 0, 0.4));
  } else if (skinId === 'pinguim') {
    // PINGUIM: Macacão preto e branco de pinguim, bico laranja e nadadeiras
    const penguinBlack = '#0f172a';
    const penguinOrange = '#f97316';
    const penguinWhite = '#ffffff';

    // Orange Beak on Hood
    const beak = addMesh(headCostume, new THREE.ConeGeometry(0.2, 0.42, 4), matStandard(penguinOrange), new THREE.Vector3(0, 0.08, 0.65), new THREE.Euler(Math.PI / 2, Math.PI / 4, 0));

    // Penguin Tuxedo Chest
    addMesh(torsoCostume, new THREE.BoxGeometry(1.15, 1.45, 0.1), matStandard(penguinWhite), new THREE.Vector3(0, -0.1, 0.48));

    // Flipper Wings on Arms
    addMesh(leftArmCostume, new THREE.BoxGeometry(0.2, 1.4, 0.85), matStandard(penguinBlack), new THREE.Vector3(0.35, -0.9, 0));
    addMesh(rightArmCostume, new THREE.BoxGeometry(0.2, 1.4, 0.85), matStandard(penguinBlack), new THREE.Vector3(-0.35, -0.9, 0));

    // Orange Feet
    addMesh(leftLegCostume, new THREE.BoxGeometry(0.85, 0.2, 1.05), matStandard(penguinOrange), new THREE.Vector3(0, -1.82, 0.15));
    addMesh(rightLegCostume, new THREE.BoxGeometry(0.85, 0.2, 1.05), matStandard(penguinOrange), new THREE.Vector3(0, -1.82, 0.15));
  } else if (skinId === 'unicornio') {
    // UNICÓRNIO: Fantasia pastel arco-íris de unicórnio, chifre espiral, crina e cauda
    const unicornWhite = '#fdf4ff';
    const hornGold = '#f59e0b';

    // Golden Spiral Unicorn Horn
    const horn = addMesh(headCostume, new THREE.ConeGeometry(0.16, 0.95, 8), matMetallic(hornGold, 0.2, 0.9), new THREE.Vector3(0, 0.95, 0.3), new THREE.Euler(0.4, 0, 0));

    // Pastel Ears
    addMesh(headCostume, new THREE.ConeGeometry(0.2, 0.45, 4), matStandard(unicornWhite), new THREE.Vector3(0.4, 0.72, 0), new THREE.Euler(0, 0, -0.2));
    addMesh(headCostume, new THREE.ConeGeometry(0.2, 0.45, 4), matStandard(unicornWhite), new THREE.Vector3(-0.4, 0.72, 0), new THREE.Euler(0, 0, 0.2));

    // Rainbow Mane (Pink, Cyan, Purple ribbons on back of head)
    addMesh(headCostume, new THREE.BoxGeometry(0.3, 0.8, 0.35), matStandard('#f472b6'), new THREE.Vector3(0, 0.2, -0.55));
    addMesh(headCostume, new THREE.BoxGeometry(0.3, 0.6, 0.35), matStandard('#38bdf8'), new THREE.Vector3(0, -0.2, -0.55));
    addMesh(headCostume, new THREE.BoxGeometry(0.3, 0.4, 0.35), matStandard('#c084fc'), new THREE.Vector3(0, -0.5, -0.55));

    // Rainbow Bushy Tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.7, -0.5);
    addMesh(tailGroup as any, new THREE.CylinderGeometry(0.15, 0.25, 0.9, 8), matStandard('#f472b6'), new THREE.Vector3(0, 0.15, -0.3), new THREE.Euler(-0.8, 0, 0));
    addMesh(tailGroup as any, new THREE.CylinderGeometry(0.12, 0.22, 0.6, 8), matStandard('#38bdf8'), new THREE.Vector3(0, 0.45, -0.5), new THREE.Euler(-0.8, 0, 0));
    torsoCostume.add(tailGroup);
  }

  // =========================================================================
  // 3. EPIC SKINS (2.500 MOEDAS)
  // =========================================================================

  else if (skinId === 'dragao_mistico') {
    // DRAGÃO MÍSTICO: Fantasia de dragão roxo, chifres, asas de morcego, cauda e magia
    const dragonPurple = '#7e22ce';
    const dragonViolet = '#c084fc';
    const magicGold = '#fbbf24';

    // Dual Mystic Curved Horns
    const hornGeom = new THREE.ConeGeometry(0.18, 0.8, 6);
    const hornL = addMesh(headCostume, hornGeom, matGlossy(magicGold), new THREE.Vector3(0.45, 0.85, -0.1), new THREE.Euler(-0.3, 0, -0.5));
    const hornR = addMesh(headCostume, hornGeom, matGlossy(magicGold), new THREE.Vector3(-0.45, 0.85, -0.1), new THREE.Euler(-0.3, 0, 0.5));

    // Mystic Dragon Wings on Back
    const wingMat = matEmissive(dragonPurple, dragonViolet, 0.4);
    const wingL = addMesh(torsoCostume, new THREE.BoxGeometry(0.1, 1.4, 1.2), wingMat, new THREE.Vector3(0.85, 0.4, -0.7), new THREE.Euler(0.2, 0.6, -0.4));
    const wingR = addMesh(torsoCostume, new THREE.BoxGeometry(0.1, 1.4, 1.2), wingMat, new THREE.Vector3(-0.85, 0.4, -0.7), new THREE.Euler(0.2, -0.6, 0.4));

    // Spiked Dragon Tail
    const tail = new THREE.Group();
    tail.position.set(0, -0.75, -0.5);
    addMesh(tail as any, new THREE.ConeGeometry(0.3, 1.6, 6), matStandard(dragonPurple), new THREE.Vector3(0, -0.2, -0.7), new THREE.Euler(-Math.PI / 3, 0, 0));
    addMesh(tail as any, new THREE.ConeGeometry(0.18, 0.45, 4), matGlossy(magicGold), new THREE.Vector3(0, 0.35, -0.75), new THREE.Euler(Math.PI / 2, 0, 0));
    torsoCostume.add(tail);
  } else if (skinId === 'astronauta_cosmico') {
    // ASTRONAUTA CÓSMICO: Traje espacial futurista, capacete com viseira reflexiva e estrelas
    const spaceWhite = '#f8fafc';
    const visorGold = '#eab308';
    const techBlue = '#0284c7';

    // Helmet Dome Ring
    addMesh(headCostume, new THREE.BoxGeometry(1.25, 1.25, 1.25), matStandard(spaceWhite), new THREE.Vector3(0, 0, 0));

    // Large Reflective Gold Visor Dome
    const visor = addMesh(headCostume, new THREE.SphereGeometry(0.55, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), matMetallic(visorGold, 0.1, 0.95), new THREE.Vector3(0, 0.05, 0.52), new THREE.Euler(Math.PI / 2, 0, 0));
    visor.scale.set(1.0, 0.6, 0.85);

    // Dual Oxygen Tanks Backpack on Torso
    const tankMat = matMetallic('#e2e8f0', 0.3, 0.6);
    addMesh(torsoCostume, new THREE.CylinderGeometry(0.25, 0.25, 1.3, 12), tankMat, new THREE.Vector3(0.35, 0, -0.68));
    addMesh(torsoCostume, new THREE.CylinderGeometry(0.25, 0.25, 1.3, 12), tankMat, new THREE.Vector3(-0.35, 0, -0.68));
    // Tank Connector Module
    addMesh(torsoCostume, new THREE.BoxGeometry(0.9, 0.3, 0.4), matStandard(techBlue), new THREE.Vector3(0, 0.35, -0.68));

    // Heavy Astronaut Boots
    addMesh(leftLegCostume, new THREE.BoxGeometry(0.9, 0.4, 0.9), matStandard(spaceWhite), new THREE.Vector3(0, -1.65, 0.05));
    addMesh(rightLegCostume, new THREE.BoxGeometry(0.9, 0.4, 0.9), matStandard(spaceWhite), new THREE.Vector3(0, -1.65, 0.05));
  } else if (skinId === 'robo_divertido') {
    // ROBÔ DIVERTIDO: Robô mecânico colorido, engrenagens e olhos de neon brilhantes
    const robotSteel = '#475569';
    const neonCyan = '#06b6d4';
    const robotYellow = '#eab308';

    // Mechanical Antenna with Glowing Bulb on Head
    const ant = addMesh(headCostume, new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8), matMetallic('#cbd5e1'), new THREE.Vector3(0, 0.8, 0));
    addMesh(ant as any, new THREE.SphereGeometry(0.2, 10, 10), matEmissive(neonCyan, neonCyan, 1.2), new THREE.Vector3(0, 0.35, 0));

    // Glowing Neon Visor Eyes
    addMesh(headCostume, new THREE.BoxGeometry(0.85, 0.22, 0.12), matEmissive(neonCyan, neonCyan, 1.5), new THREE.Vector3(0, 0.1, 0.52));

    // Chest Meter & Dials
    addMesh(torsoCostume, new THREE.BoxGeometry(0.9, 0.65, 0.12), matStandard('#1e293b'), new THREE.Vector3(0, 0.1, 0.48));
    addMesh(torsoCostume, new THREE.SphereGeometry(0.12, 8, 8), matEmissive('#22c55e', '#22c55e', 1.0), new THREE.Vector3(-0.25, 0.15, 0.54));
    addMesh(torsoCostume, new THREE.SphereGeometry(0.12, 8, 8), matEmissive(robotYellow, robotYellow, 1.0), new THREE.Vector3(0, 0.15, 0.54));
    addMesh(torsoCostume, new THREE.SphereGeometry(0.12, 8, 8), matEmissive('#ef4444', '#ef4444', 1.0), new THREE.Vector3(0.25, 0.15, 0.54));

    // Exhaust Pipes on Back
    addMesh(torsoCostume, new THREE.CylinderGeometry(0.14, 0.14, 0.7, 8), matMetallic('#94a3b8'), new THREE.Vector3(0.4, 0.5, -0.6), new THREE.Euler(0.3, 0, 0));
    addMesh(torsoCostume, new THREE.CylinderGeometry(0.14, 0.14, 0.7, 8), matMetallic('#94a3b8'), new THREE.Vector3(-0.4, 0.5, -0.6), new THREE.Euler(0.3, 0, 0));
  } else if (skinId === 'abominavel_neve') {
    // ABOMINÁVEL DA NEVE: Traje felpudo de Yeti, detalhes azul-gelo e chifres
    const yetiFur = '#ffffff';
    const iceBlue = '#38bdf8';
    const yetiHorn = '#0284c7';

    // Curved Ram-like Ice Horns on Head
    const hornL = addMesh(headCostume, new THREE.TorusGeometry(0.35, 0.12, 8, 12, Math.PI * 0.8), matGlossy(yetiHorn), new THREE.Vector3(0.55, 0.35, 0), new THREE.Euler(0, Math.PI / 2, 0.3));
    const hornR = addMesh(headCostume, new THREE.TorusGeometry(0.35, 0.12, 8, 12, Math.PI * 0.8), matGlossy(yetiHorn), new THREE.Vector3(-0.55, 0.35, 0), new THREE.Euler(0, -Math.PI / 2, -0.3));

    // Massive Furry Shoulder Pads on Torso
    addMesh(torsoCostume, new THREE.SphereGeometry(0.48, 8, 8), matStandard(yetiFur), new THREE.Vector3(1.1, 0.7, 0));
    addMesh(torsoCostume, new THREE.SphereGeometry(0.48, 8, 8), matStandard(yetiFur), new THREE.Vector3(-1.1, 0.7, 0));

    // Ice Blue Face Mask
    addMesh(headCostume, new THREE.BoxGeometry(0.8, 0.65, 0.1), matStandard(iceBlue), new THREE.Vector3(0, 0.05, 0.5));

    // Snow Monster Claw Cuffs
    addMesh(leftArmCostume, new THREE.BoxGeometry(0.9, 0.45, 0.9), matStandard(yetiFur), new THREE.Vector3(0, -1.6, 0));
    addMesh(rightArmCostume, new THREE.BoxGeometry(0.9, 0.45, 0.9), matStandard(yetiFur), new THREE.Vector3(0, -1.6, 0));
  } else if (skinId === 'polvo_maluco') {
    // POLVO MALUCO: Fantasia de polvo roxo, olhos e tentáculos decorativos
    const octoPurple = '#a855f7';
    const suctionPink = '#f472b6';

    // Big Bulbous Cephalopod Head Dome
    const dome = addMesh(headCostume, new THREE.SphereGeometry(0.75, 14, 14), matStandard(octoPurple), new THREE.Vector3(0, 0.45, 0));
    dome.scale.set(1.1, 0.9, 1.1);

    // Large Cartoon Eyes
    const eyeL = addMesh(headCostume, new THREE.SphereGeometry(0.22, 10, 10), matStandard('#ffffff'), new THREE.Vector3(0.32, 0.3, 0.55));
    addMesh(eyeL as any, new THREE.SphereGeometry(0.12, 8, 8), matStandard('#000000'), new THREE.Vector3(0, 0, 0.14));
    const eyeR = addMesh(headCostume, new THREE.SphereGeometry(0.22, 10, 10), matStandard('#ffffff'), new THREE.Vector3(-0.32, 0.3, 0.55));
    addMesh(eyeR as any, new THREE.SphereGeometry(0.12, 8, 8), matStandard('#000000'), new THREE.Vector3(0, 0, 0.14));

    // 6 Wavy Tentacles dangling around waist
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const tentGroup = new THREE.Group();
      tentGroup.position.set(Math.sin(angle) * 0.9, -0.65, Math.cos(angle) * 0.55);
      const tentSeg = addMesh(tentGroup as any, new THREE.CylinderGeometry(0.14, 0.08, 0.9, 8), matStandard(octoPurple), new THREE.Vector3(0, -0.35, 0), new THREE.Euler(0.2, 0, 0.2));
      // Suction cup
      addMesh(tentSeg as any, new THREE.SphereGeometry(0.08, 6, 6), matStandard(suctionPink), new THREE.Vector3(0, 0, 0.1));
      torsoCostume.add(tentGroup);
    }
  } else if (skinId === 'pirata_fantasma') {
    // PIRATA FANTASMA: Pirata ectoplásmico verde/ciano, tricorne com caveira, tapa-olho e gancho
    const ectoGreen = '#2dd4bf';
    const pirateBlack = '#0f172a';
    const skullWhite = '#ffffff';

    // Pirate Tricorne Hat
    const hatBase = addMesh(headCostume, new THREE.BoxGeometry(1.6, 0.22, 1.5), matStandard(pirateBlack), new THREE.Vector3(0, 0.62, 0));
    // Upturned Tricorne Edges
    addMesh(headCostume, new THREE.BoxGeometry(1.5, 0.45, 0.15), matStandard(pirateBlack), new THREE.Vector3(0, 0.8, -0.6));
    addMesh(headCostume, new THREE.BoxGeometry(0.15, 0.45, 1.4), matStandard(pirateBlack), new THREE.Vector3(0.65, 0.8, 0.1));
    addMesh(headCostume, new THREE.BoxGeometry(0.15, 0.45, 1.4), matStandard(pirateBlack), new THREE.Vector3(-0.65, 0.8, 0.1));

    // Jolly Roger Skull Emblem on Hat Front
    addMesh(headCostume, new THREE.SphereGeometry(0.16, 8, 8), matStandard(skullWhite), new THREE.Vector3(0, 0.78, 0.62));

    // Glowing Ectoplasmic Eye Patch
    addMesh(headCostume, new THREE.BoxGeometry(0.32, 0.32, 0.08), matEmissive('#14b8a6', '#5eead4', 1.0), new THREE.Vector3(-0.25, 0.1, 0.52));

    // Spectral Hook Hand on Left Arm
    const hook = addMesh(leftArmCostume, new THREE.TorusGeometry(0.25, 0.08, 8, 12, Math.PI * 1.4), matMetallic('#e2e8f0', 0.2, 0.9), new THREE.Vector3(0, -1.9, 0), new THREE.Euler(0, 0, Math.PI / 2));
  }

  // =========================================================================
  // 4. LEGENDARY SKINS (5.000 MOEDAS)
  // =========================================================================

  else if (skinId === 'rei_leao') {
    // REI LEÃO: Fantasia dourada de leão, juba majestosa, capuz felino e coroa real dourada
    const lionGold = '#d97706';
    const maneAmber = '#78350f';
    const crownGold = '#fbbf24';

    // Massive Ring Mane around Head
    const mane = addMesh(headCostume, new THREE.TorusGeometry(0.75, 0.35, 10, 16), matStandard(maneAmber, 0.6), new THREE.Vector3(0, 0, -0.15));
    mane.scale.set(1.1, 1.25, 0.8);

    // Royal Crown with Gem studs on top of head
    const crownBase = addMesh(headCostume, new THREE.CylinderGeometry(0.48, 0.42, 0.35, 8), matMetallic(crownGold, 0.15, 0.9), new THREE.Vector3(0, 0.72, 0));
    // Crown Spikes
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      addMesh(crownBase as any, new THREE.ConeGeometry(0.1, 0.3, 4), matMetallic(crownGold, 0.15, 0.9), new THREE.Vector3(Math.sin(angle) * 0.4, 0.3, Math.cos(angle) * 0.4));
      // Ruby jewel
      addMesh(crownBase as any, new THREE.SphereGeometry(0.06, 6, 6), matGlossy('#ef4444'), new THREE.Vector3(Math.sin(angle) * 0.42, 0.15, Math.cos(angle) * 0.42));
    }

    // Lion Tail with Furry Tuft
    const lionTail = new THREE.Group();
    lionTail.position.set(0, -0.75, -0.5);
    addMesh(lionTail as any, new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8), matStandard(lionGold), new THREE.Vector3(0, 0.25, -0.5), new THREE.Euler(-0.9, 0, 0));
    addMesh(lionTail as any, new THREE.SphereGeometry(0.24, 8, 8), matStandard(maneAmber), new THREE.Vector3(0, 0.75, -0.85));
    torsoCostume.add(lionTail);
  } else if (skinId === 'dragao_fogo') {
    // DRAGÃO DE FOGO: Fantasia de dragão flamejante, asas detalhadas, chifres de lava e adornos
    const flameRed = '#dc2626';
    const flameOrange = '#ea580c';
    const lavaGold = '#fbbf24';

    // Magma Horns
    const hornL = addMesh(headCostume, new THREE.ConeGeometry(0.22, 1.1, 6), matEmissive(flameRed, lavaGold, 0.8), new THREE.Vector3(0.5, 0.9, -0.15), new THREE.Euler(-0.4, 0, -0.6));
    const hornR = addMesh(headCostume, new THREE.ConeGeometry(0.22, 1.1, 6), matEmissive(flameRed, lavaGold, 0.8), new THREE.Vector3(-0.5, 0.9, -0.15), new THREE.Euler(-0.4, 0, 0.6));

    // Large Fiery Dragon Wings on Back
    const wingMat = matEmissive(flameOrange, lavaGold, 0.6);
    const wingL = addMesh(torsoCostume, new THREE.BoxGeometry(0.12, 1.8, 1.5), wingMat, new THREE.Vector3(1.1, 0.5, -0.7), new THREE.Euler(0.25, 0.7, -0.45));
    const wingR = addMesh(torsoCostume, new THREE.BoxGeometry(0.12, 1.8, 1.5), wingMat, new THREE.Vector3(-1.1, 0.5, -0.7), new THREE.Euler(0.25, -0.7, 0.45));

    // Spiked Fiery Tail with Flame Tip
    const tail = new THREE.Group();
    tail.position.set(0, -0.75, -0.5);
    addMesh(tail as any, new THREE.ConeGeometry(0.35, 1.7, 6), matStandard(flameRed), new THREE.Vector3(0, -0.25, -0.8), new THREE.Euler(-Math.PI / 3, 0, 0));
    addMesh(tail as any, new THREE.ConeGeometry(0.25, 0.6, 4), matEmissive(lavaGold, lavaGold, 1.2), new THREE.Vector3(0, 0.45, -0.9), new THREE.Euler(Math.PI / 2, 0, 0));
    torsoCostume.add(tail);
  } else if (skinId === 'guardiao_galactico') {
    // GUARDIÃO GALÁCTICO: Traje cósmico futurista, viseira luminosa e padrões estelares
    const cosmicNavy = '#030712';
    const electricCyan = '#06b6d4';
    const cosmicPurple = '#8b5cf6';

    // Halo Ring above Head
    const halo = addMesh(headCostume, new THREE.TorusGeometry(0.65, 0.08, 8, 24), matEmissive(electricCyan, electricCyan, 1.5), new THREE.Vector3(0, 0.85, 0), new THREE.Euler(Math.PI / 2, 0, 0));

    // Luminous Cybernetic Visor Plate
    addMesh(headCostume, new THREE.BoxGeometry(1.05, 0.35, 0.2), matEmissive(electricCyan, electricCyan, 1.8), new THREE.Vector3(0, 0.12, 0.5));

    // Futuristic Floating Pauldrons on Torso
    addMesh(torsoCostume, new THREE.BoxGeometry(0.6, 0.45, 0.75), matMetallic(cosmicNavy, 0.2, 0.8), new THREE.Vector3(1.15, 0.85, 0));
    addMesh(torsoCostume, new THREE.BoxGeometry(0.65, 0.1, 0.8), matEmissive(electricCyan, electricCyan, 1.2), new THREE.Vector3(1.15, 0.9, 0));

    addMesh(torsoCostume, new THREE.BoxGeometry(0.6, 0.45, 0.75), matMetallic(cosmicNavy, 0.2, 0.8), new THREE.Vector3(-1.15, 0.85, 0));
    addMesh(torsoCostume, new THREE.BoxGeometry(0.65, 0.1, 0.8), matEmissive(electricCyan, electricCyan, 1.2), new THREE.Vector3(-1.15, 0.9, 0));

    // Star Core on Chest
    addMesh(torsoCostume, new THREE.OctahedronGeometry(0.25), matEmissive(electricCyan, electricCyan, 2.0), new THREE.Vector3(0, 0.15, 0.55));
  } else if (skinId === 'rei_gelado') {
    // REI GELADO: Fantasia azul e branca de rei do gelo, coroa de cristais congelados
    const iceWhite = '#f8fafc';
    const frostCyan = '#38bdf8';
    const crystalBlue = '#0284c7';

    // Tall Crystalline Crown of Ice
    const crown = new THREE.Group();
    crown.position.set(0, 0.65, 0);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const h = 0.5 + (i % 2) * 0.4;
      addMesh(crown as any, new THREE.ConeGeometry(0.12, h, 4), matGlass(frostCyan, 0.75), new THREE.Vector3(Math.sin(angle) * 0.45, h / 2, Math.cos(angle) * 0.45));
    }
    headCostume.add(crown);

    // Frosted Crystal Shoulder Mantle
    addMesh(torsoCostume, new THREE.ConeGeometry(0.2, 0.75, 4), matGlass(frostCyan, 0.7), new THREE.Vector3(0.95, 0.9, 0), new THREE.Euler(0, 0, -0.5));
    addMesh(torsoCostume, new THREE.ConeGeometry(0.2, 0.75, 4), matGlass(frostCyan, 0.7), new THREE.Vector3(-0.95, 0.9, 0), new THREE.Euler(0, 0, 0.5));

    // Ice Scepter Aura / Frosted Spine on Back
    for (let i = 0; i < 4; i++) {
      addMesh(torsoCostume, new THREE.OctahedronGeometry(0.18), matGlass(frostCyan, 0.8), new THREE.Vector3(0, 0.6 - i * 0.4, -0.6));
    }
  }

  // =========================================================================
  // 5. MYTHIC SKINS (9.000 MOEDAS)
  // =========================================================================

  else if (skinId === 'fenix_suprema') {
    // FÊNIX SUPREMA: Pássaro de fogo espetacular, asas flamejantes, penas luminescentes
    const phoenixGold = '#f59e0b';
    const phoenixOrange = '#ea580c';
    const phoenixFire = '#dc2626';

    // Fiery Feather Crest on Head
    const crest = new THREE.Group();
    crest.position.set(0, 0.65, 0);
    for (let i = 0; i < 5; i++) {
      const angle = (i - 2) * 0.28;
      const h = 0.8 - Math.abs(i - 2) * 0.15;
      const f = addMesh(crest as any, new THREE.ConeGeometry(0.12, h, 4), matEmissive(phoenixGold, phoenixOrange, 1.2), new THREE.Vector3(0, h / 2, -0.15));
      f.rotation.z = angle;
      f.rotation.x = -0.3;
    }
    headCostume.add(crest);

    // Majestic Multi-Layered Flame Wings on Back
    const wingMatOuter = matEmissive(phoenixFire, phoenixGold, 1.4);
    const wingMatInner = matEmissive(phoenixOrange, phoenixGold, 1.0);

    const wingL = addMesh(torsoCostume, new THREE.BoxGeometry(0.14, 2.2, 1.8), wingMatOuter, new THREE.Vector3(1.35, 0.65, -0.75), new THREE.Euler(0.2, 0.75, -0.4));
    addMesh(wingL as any, new THREE.BoxGeometry(0.12, 1.8, 1.4), wingMatInner, new THREE.Vector3(0, 0, 0.1));

    const wingR = addMesh(torsoCostume, new THREE.BoxGeometry(0.14, 2.2, 1.8), wingMatOuter, new THREE.Vector3(-1.35, 0.65, -0.75), new THREE.Euler(0.2, -0.75, 0.4));
    addMesh(wingR as any, new THREE.BoxGeometry(0.12, 1.8, 1.4), wingMatInner, new THREE.Vector3(0, 0, 0.1));

    // Long Flowing Phoenix Tail Feathers
    const tail = new THREE.Group();
    tail.position.set(0, -0.85, -0.5);
    for (let i = -1; i <= 1; i++) {
      addMesh(tail as any, new THREE.CylinderGeometry(0.08, 0.18, 1.9, 6), matEmissive(phoenixGold, phoenixFire, 1.1), new THREE.Vector3(i * 0.28, -0.45, -0.65), new THREE.Euler(-1.1, i * 0.2, 0));
    }
    torsoCostume.add(tail);

    // Golden Talon Cuffs
    addMesh(leftLegCostume, new THREE.BoxGeometry(0.9, 0.35, 1.1), matMetallic(phoenixGold, 0.2, 0.85), new THREE.Vector3(0, -1.8, 0.15));
    addMesh(rightLegCostume, new THREE.BoxGeometry(0.9, 0.35, 1.1), matMetallic(phoenixGold, 0.2, 0.85), new THREE.Vector3(0, -1.8, 0.15));
  } else if (skinId === 'guardiao_sombras') {
    // GUARDIÃO DAS SOMBRAS: Fantasia sombria, detalhes roxos cósmicos, capuz misterioso com olhos
    const shadowObsidian = '#020617';
    const voidPurple = '#7c3aed';
    const cosmicNeon = '#c084fc';

    // Deep Shadow Cowl Hood
    addMesh(headCostume, new THREE.BoxGeometry(1.28, 1.28, 1.28), matStandard(shadowObsidian, 0.3), new THREE.Vector3(0, 0.05, -0.05));

    // Piercing Glowing Violet Eyes within Shadow
    addMesh(headCostume, new THREE.BoxGeometry(0.24, 0.1, 0.1), matEmissive(cosmicNeon, voidPurple, 2.2), new THREE.Vector3(0.24, 0.1, 0.55));
    addMesh(headCostume, new THREE.BoxGeometry(0.24, 0.1, 0.1), matEmissive(cosmicNeon, voidPurple, 2.2), new THREE.Vector3(-0.24, 0.1, 0.55));

    // Dark Spiked Mantle on Torso Shoulders
    addMesh(torsoCostume, new THREE.BoxGeometry(2.1, 0.35, 1.2), matStandard(shadowObsidian), new THREE.Vector3(0, 0.85, 0));
    addMesh(torsoCostume, new THREE.ConeGeometry(0.18, 0.75, 4), matEmissive(shadowObsidian, voidPurple, 0.7), new THREE.Vector3(1.15, 1.1, 0), new THREE.Euler(0, 0, -0.4));
    addMesh(torsoCostume, new THREE.ConeGeometry(0.18, 0.75, 4), matEmissive(shadowObsidian, voidPurple, 0.7), new THREE.Vector3(-1.15, 1.1, 0), new THREE.Euler(0, 0, 0.4));

    // Jagged Void Wings on Back
    const wingMat = matEmissive(shadowObsidian, voidPurple, 0.9);
    const wingL = addMesh(torsoCostume, new THREE.BoxGeometry(0.12, 1.9, 1.4), wingMat, new THREE.Vector3(1.1, 0.5, -0.75), new THREE.Euler(0.2, 0.65, -0.45));
    const wingR = addMesh(torsoCostume, new THREE.BoxGeometry(0.12, 1.9, 1.4), wingMat, new THREE.Vector3(-1.1, 0.5, -0.75), new THREE.Euler(0.2, -0.65, 0.45));

    // Floating Dark Energy Orbs
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      addMesh(torsoCostume, new THREE.SphereGeometry(0.16, 8, 8), matEmissive(voidPurple, cosmicNeon, 1.8), new THREE.Vector3(Math.sin(angle) * 1.3, 0.2, Math.cos(angle) * 0.9));
    }
  }
}
