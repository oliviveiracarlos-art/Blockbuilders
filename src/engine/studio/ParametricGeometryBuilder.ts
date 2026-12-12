import * as THREE from 'three';
import {
  BridgeParams,
  CarVariant,
  DoorWindowParams,
  FenceParams,
  FloorParams,
  FurnitureKind,
  FurnitureParams,
  ParametricParams,
  ParametricType,
  PillarParams,
  RoofParams,
  StairsParams,
  StudioMaterialType,
  TowerParams,
  VehicleParams,
  WallParams,
} from '../../types/studio';
import { createHazardTexture, createRobloxStudTexture } from '../../textures/proceduralTextures';

let sharedStudTex: THREE.CanvasTexture | null = null;
let sharedHazardTex: THREE.CanvasTexture | null = null;

function getStudTexture(): THREE.CanvasTexture {
  if (!sharedStudTex) {
    sharedStudTex = createRobloxStudTexture();
    sharedStudTex.wrapS = THREE.RepeatWrapping;
    sharedStudTex.wrapT = THREE.RepeatWrapping;
  }
  return sharedStudTex;
}

export function getSharedHazardTexture(): THREE.CanvasTexture {
  if (!sharedHazardTex) {
    sharedHazardTex = createHazardTexture();
    sharedHazardTex.wrapS = THREE.RepeatWrapping;
    sharedHazardTex.wrapT = THREE.RepeatWrapping;
  }
  return sharedHazardTex;
}

function safeColor(colorHex?: string, fallback = '#94a3b8'): THREE.Color {
  try {
    return new THREE.Color(colorHex || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

/**
 * Creates an optimized Three.js Material for a given studio material type and color
 */
export function createStudioMaterial(
  matType: StudioMaterialType,
  colorHex: string
): THREE.Material {
  const color = safeColor(colorHex);

  switch (matType) {
    case 'neon':
      return new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.1,
      });

    case 'glass':
      return new THREE.MeshStandardMaterial({
        color: safeColor(colorHex, '#7dd3fc'),
        transparent: true,
        opacity: 0.4,
        roughness: 0.08,
        metalness: 0.25,
      });

    case 'water':
      return new THREE.MeshStandardMaterial({
        color: safeColor(colorHex, '#0284c7'),
        transparent: true,
        opacity: 0.68,
        roughness: 0.12,
        metalness: 0.2,
      });

    case 'lava':
      return new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xf97316),
        emissiveIntensity: 0.9,
        roughness: 0.4,
      });

    case 'metal':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.82,
      });

    case 'marble':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.22,
        metalness: 0.05,
      });

    case 'wood':
    case 'planks':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.78,
        metalness: 0.02,
      });

    case 'sand':
      return new THREE.MeshStandardMaterial({
        color: safeColor(colorHex, '#eab308'),
        roughness: 0.92,
        metalness: 0.0,
      });

    case 'brick':
    case 'stone':
    case 'obsidian':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.85,
        metalness: 0.05,
      });

    case 'grass':
    default:
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.68,
        metalness: 0.04,
        map: matType === 'grass' ? getStudTexture() : undefined,
      });
  }
}

function tagMeshCollider(mesh: THREE.Object3D, isCollider: boolean) {
  mesh.userData.isCollider = isCollider;
}

/**
 * Parametric Geometry Builder: Builds multi-part 3D groups with walkable openings,
 * operable hinged doors, detailed furniture/appliances, and drivable vehicles with interiors.
 */
export class ParametricGeometryBuilder {
  public static buildObjectGroup(
    type: ParametricType,
    params: ParametricParams,
    materialType: StudioMaterialType,
    color: string
  ): THREE.Group {
    const group = new THREE.Group();
    group.name = `Parametric_${type}`;
    const safeParams = params || {};

    switch (type) {
      case 'wall':
        this.buildWall(group, safeParams as WallParams, materialType, color);
        break;
      case 'floor':
        this.buildFloor(group, safeParams as FloorParams, materialType, color);
        break;
      case 'roof':
        this.buildRoof(group, safeParams as RoofParams, materialType, color);
        break;
      case 'stairs':
        this.buildStairs(group, safeParams as StairsParams, materialType, color);
        break;
      case 'tower':
        this.buildTower(group, safeParams as TowerParams, materialType, color);
        break;
      case 'door':
      case 'window':
        this.buildDoorOrWindow(group, type, safeParams as DoorWindowParams, materialType, color);
        break;
      case 'pillar':
        this.buildPillar(group, safeParams as PillarParams, materialType, color);
        break;
      case 'bridge':
        this.buildBridge(group, safeParams as BridgeParams, materialType, color);
        break;
      case 'fence':
        this.buildFence(group, safeParams as FenceParams, materialType, color);
        break;
      case 'furniture':
      case 'appliance':
        this.buildFurniture(group, safeParams as FurnitureParams, materialType, color);
        break;
      case 'vehicle':
        this.buildVehiclePreview(group, safeParams as VehicleParams, color);
        break;
      case 'light':
        this.buildLightFixture(group, safeParams, color);
        break;
      case 'spawn':
        this.buildSpawnPad(group, color);
        break;
      case 'block':
      default:
        this.buildSimpleBlock(group, safeParams, materialType, color);
        break;
    }

    return group;
  }

  // --- 1. WALL BUILDER (Per-segment colliders so doorways are genuinely walkable!) ---
  private static buildWall(
    group: THREE.Group,
    params: WallParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const length = Math.max(1, Number(params.length) || 8);
    const height = Math.max(1, Number(params.height) || 4);
    const thickness = Math.max(0.2, Number(params.thickness) || 0.6);
    const mat = createStudioMaterial(matType, color);

    if (params.hasDoorway) {
      const doorWidth = Math.min(3.4, Math.max(2.0, length * 0.36));
      const doorHeight = Math.min(height - 0.5, Math.max(2.8, height * 0.78));
      const sideWidth = Math.max(0.4, (length - doorWidth) / 2);

      const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(sideWidth, height, thickness), mat);
      leftMesh.position.set(-doorWidth / 2 - sideWidth / 2, height / 2, 0);
      leftMesh.castShadow = true;
      leftMesh.receiveShadow = true;
      tagMeshCollider(leftMesh, true);
      group.add(leftMesh);

      const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(sideWidth, height, thickness), mat);
      rightMesh.position.set(doorWidth / 2 + sideWidth / 2, height / 2, 0);
      rightMesh.castShadow = true;
      rightMesh.receiveShadow = true;
      tagMeshCollider(rightMesh, true);
      group.add(rightMesh);

      const topHeight = Math.max(0.3, height - doorHeight);
      const topMesh = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, topHeight, thickness), mat);
      topMesh.position.set(0, doorHeight + topHeight / 2, 0);
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;
      tagMeshCollider(topMesh, true);
      group.add(topMesh);
    } else if (params.hasWindow) {
      const winWidth = Math.min(3.2, length * 0.42);
      const winHeight = Math.min(2.2, height * 0.45);
      const sillHeight = Math.max(0.5, height * 0.28);
      const sideWidth = Math.max(0.4, (length - winWidth) / 2);

      const btmMesh = new THREE.Mesh(new THREE.BoxGeometry(length, sillHeight, thickness), mat);
      btmMesh.position.set(0, sillHeight / 2, 0);
      btmMesh.castShadow = true;
      btmMesh.receiveShadow = true;
      tagMeshCollider(btmMesh, true);
      group.add(btmMesh);

      const topY = sillHeight + winHeight;
      const topHeight = Math.max(0.3, height - topY);
      const topMesh = new THREE.Mesh(new THREE.BoxGeometry(length, topHeight, thickness), mat);
      topMesh.position.set(0, topY + topHeight / 2, 0);
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;
      tagMeshCollider(topMesh, true);
      group.add(topMesh);

      const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(sideWidth, winHeight, thickness), mat);
      leftMesh.position.set(-winWidth / 2 - sideWidth / 2, sillHeight + winHeight / 2, 0);
      leftMesh.castShadow = true;
      leftMesh.receiveShadow = true;
      tagMeshCollider(leftMesh, true);
      group.add(leftMesh);

      const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(sideWidth, winHeight, thickness), mat);
      rightMesh.position.set(winWidth / 2 + sideWidth / 2, sillHeight + winHeight / 2, 0);
      rightMesh.castShadow = true;
      rightMesh.receiveShadow = true;
      tagMeshCollider(rightMesh, true);
      group.add(rightMesh);

      // Decorative glass pane (non-blocking extra or collider handled by surrounding wall)
      const glassMat = createStudioMaterial('glass', '#7dd3fc');
      const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(winWidth, winHeight, thickness * 0.25), glassMat);
      glassMesh.position.set(0, sillHeight + winHeight / 2, 0);
      tagMeshCollider(glassMesh, true);
      group.add(glassMesh);
    } else {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, height, thickness), mat);
      mesh.position.y = height / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tagMeshCollider(mesh, true);
      group.add(mesh);
    }
  }

  // --- 2. FLOOR BUILDER ---
  private static buildFloor(
    group: THREE.Group,
    params: FloorParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const length = Math.max(1, Number(params.length) || 10);
    const width = Math.max(1, Number(params.width) || 10);
    const thickness = Math.max(0.1, Number(params.thickness) || 0.4);

    const mat = createStudioMaterial(matType, color);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, thickness, width), mat);
    mesh.position.y = thickness / 2;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    tagMeshCollider(mesh, true);
    group.add(mesh);
  }

  // --- 3. ROOF BUILDER ---
  private static buildRoof(
    group: THREE.Group,
    params: RoofParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const length = Math.max(1, Number(params.length) || 10);
    const width = Math.max(1, Number(params.width) || 8);
    const height = Math.max(0.3, Number(params.height) || 3);
    const style = params.roofType || 'gable';
    const mat = createStudioMaterial(matType, color);

    if (style === 'pyramid') {
      const geom = new THREE.ConeGeometry(Math.hypot(length, width) / 2, height, 4);
      geom.rotateY(Math.PI / 4);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.scale.set((length / Math.hypot(length, width)) * 1.414, 1, (width / Math.hypot(length, width)) * 1.414);
      mesh.position.y = height / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tagMeshCollider(mesh, true);
      group.add(mesh);
    } else if (style === 'curved') {
      const radius = width / 2;
      const geom = new THREE.CylinderGeometry(radius, radius, length, 16, 1, false, 0, Math.PI);
      geom.rotateZ(Math.PI / 2);
      geom.rotateY(Math.PI / 2);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.scale.set(1, height / radius, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tagMeshCollider(mesh, true);
      group.add(mesh);
    } else if (style === 'sloped') {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(width / 2, height);
      shape.closePath();

      const geom = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
      geom.rotateY(Math.PI / 2);
      geom.translate(-length / 2, 0, 0);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tagMeshCollider(mesh, true);
      group.add(mesh);
    } else if (style === 'flat') {
      const overhang = Number(params.overhang) || 0.6;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(length + overhang * 2, Math.max(0.35, height), width + overhang * 2), mat);
      mesh.position.y = Math.max(0.35, height) / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tagMeshCollider(mesh, true);
      group.add(mesh);
    } else {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(0, height);
      shape.closePath();

      const geom = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
      geom.rotateY(Math.PI / 2);
      geom.translate(-length / 2, 0, 0);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tagMeshCollider(mesh, true);
      group.add(mesh);
    }
  }

  // --- 4. STAIRS BUILDER (Each step has collider so player walks smoothly up!) ---
  private static buildStairs(
    group: THREE.Group,
    params: StairsParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const totalHeight = Math.max(1, Number(params.height) || 4);
    const width = Math.max(1, Number(params.width) || 3);
    const stepCount = Math.max(2, Math.min(24, Number(params.stepCount) || 8));
    const stepHeight = totalHeight / stepCount;
    const stepDepth = Number(params.stepDepth) || 0.7;
    const mat = createStudioMaterial(matType, color);

    for (let i = 0; i < stepCount; i++) {
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(width, stepHeight, stepDepth), mat);
      const y = (i + 0.5) * stepHeight;
      const z = (i + 0.5) * stepDepth - (stepCount * stepDepth) / 2;
      stepMesh.position.set(0, y, z);
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      tagMeshCollider(stepMesh, true);
      group.add(stepMesh);
    }

    if (params.hasRailings) {
      const railMat = createStudioMaterial('wood', '#78350f');
      const totalRun = stepDepth * stepCount;
      const railLen = Math.hypot(totalHeight, totalRun);
      const railGeom = new THREE.BoxGeometry(0.12, 0.14, railLen);
      const slopeAngle = Math.atan2(totalHeight, totalRun);

      const leftRail = new THREE.Mesh(railGeom, railMat);
      leftRail.rotation.x = -slopeAngle;
      leftRail.position.set(-width / 2 + 0.12, totalHeight / 2 + 0.9, 0);
      tagMeshCollider(leftRail, false);
      group.add(leftRail);

      const rightRail = new THREE.Mesh(railGeom, railMat);
      rightRail.rotation.x = -slopeAngle;
      rightRail.position.set(width / 2 - 0.12, totalHeight / 2 + 0.9, 0);
      tagMeshCollider(rightRail, false);
      group.add(rightRail);
    }
  }

  // --- 5. TOWER BUILDER ---
  private static buildTower(
    group: THREE.Group,
    params: TowerParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const height = Math.max(2, Number(params.height) || 10);
    const radius = Math.max(1, Number(params.radius) || 2.5);
    const style = params.towerType || 'round';
    const mat = createStudioMaterial(matType, color);

    const segments = style === 'round' ? 20 : style === 'octagonal' ? 8 : 4;
    const geom = new THREE.CylinderGeometry(radius * 0.94, radius, height, segments);
    if (style === 'square') geom.rotateY(Math.PI / 4);

    const towerMesh = new THREE.Mesh(geom, mat);
    towerMesh.position.y = height / 2;
    towerMesh.castShadow = true;
    towerMesh.receiveShadow = true;
    tagMeshCollider(towerMesh, true);
    group.add(towerMesh);

    if (params.hasBattlements !== false) {
      const battleMat = createStudioMaterial(matType, color);
      const count = style === 'square' ? 8 : 12;
      const rimRadius = radius * 0.92;
      for (let i = 0; i < count; i += 2) {
        const angle = (i / count) * Math.PI * 2;
        const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.65), battleMat);
        bMesh.position.set(Math.cos(angle) * rimRadius, height + 0.42, Math.sin(angle) * rimRadius);
        bMesh.castShadow = true;
        tagMeshCollider(bMesh, true);
        group.add(bMesh);
      }
    }

    if (params.hasRoof) {
      const roofMat = createStudioMaterial('brick', '#b91c1c');
      const roofHeight = radius * 1.4;
      const roofGeom = new THREE.ConeGeometry(radius * 1.15, roofHeight, segments);
      if (style === 'square') roofGeom.rotateY(Math.PI / 4);
      const roofMesh = new THREE.Mesh(roofGeom, roofMat);
      roofMesh.position.y = height + roofHeight / 2 + (params.hasBattlements !== false ? 0.85 : 0);
      roofMesh.castShadow = true;
      tagMeshCollider(roofMesh, false);
      group.add(roofMesh);
    }
  }

  // --- 6. OPERABLE DOOR & WINDOW BUILDER ---
  private static buildDoorOrWindow(
    group: THREE.Group,
    type: 'door' | 'window',
    params: DoorWindowParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const width = Math.max(0.8, Number(params.width) || (type === 'door' ? 2.2 : 1.8));
    const height = Math.max(0.9, Number(params.height) || (type === 'door' ? 3.2 : 1.8));
    const frameThick = Number(params.frameThickness) || 0.16;
    const depth = 0.4;

    const frameColor = type === 'door' ? (params.doorStyle === 'glass' || params.doorStyle === 'garage' || params.doorStyle === 'cell' ? '#334155' : '#451a03') : (color || '#475569');
    const frameMat = createStudioMaterial(params.doorStyle === 'cell' || params.doorStyle === 'garage' ? 'metal' : 'wood', frameColor);

    const leftM = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, depth), frameMat);
    leftM.position.set(-width / 2 + frameThick / 2, height / 2, 0);
    tagMeshCollider(leftM, true);
    group.add(leftM);

    const rightM = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, depth), frameMat);
    rightM.position.set(width / 2 - frameThick / 2, height / 2, 0);
    tagMeshCollider(rightM, true);
    group.add(rightM);

    const topM = new THREE.Mesh(new THREE.BoxGeometry(width, frameThick, depth), frameMat);
    topM.position.set(0, height - frameThick / 2, 0);
    tagMeshCollider(topM, true);
    group.add(topM);

    if (type === 'door') {
      const style = params.doorStyle || (matType === 'glass' ? 'glass' : matType === 'metal' ? 'garage' : 'wood');
      const doorW = Math.max(0.4, width - frameThick * 2);
      const doorH = Math.max(0.6, height - frameThick);
      const isOpen = Boolean(params.isOpen);

      const doorPivot = new THREE.Group();
      doorPivot.name = 'DoorPivot';

      if (style === 'garage') {
        // Overhead rolling / tilting garage door pivoted at the top lintel
        doorPivot.position.set(0, height - frameThick, 0);
        const garageMat = createStudioMaterial('metal', color || '#e2e8f0');
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, depth * 0.45), garageMat);
        leaf.position.set(0, -doorH / 2, 0);
        leaf.castShadow = true;
        leaf.userData.isDoorLeaf = true;
        tagMeshCollider(leaf, !isOpen);
        doorPivot.add(leaf);

        // Horizontal ribs on garage door
        const ribMat = createStudioMaterial('metal', '#64748b');
        for (let r = 1; r <= 3; r++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.94, 0.08, depth * 0.55), ribMat);
          rib.position.set(0, -doorH * (r / 4), 0);
          tagMeshCollider(rib, false);
          doorPivot.add(rib);
        }

        doorPivot.rotation.x = isOpen ? -Math.PI * 0.48 : 0;
        group.userData.isGarageDoor = true;
      } else {
        // Hinged swinging door pivoted on the left frame post
        doorPivot.position.set(-width / 2 + frameThick, 0, 0);

        if (style === 'cell') {
          // Prison / Police cell barred gate
          const barMat = createStudioMaterial('metal', '#334155');
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.14, 0.14), barMat);
          topBar.position.set(doorW / 2, doorH - 0.1, 0);
          topBar.userData.isDoorLeaf = true;
          tagMeshCollider(topBar, !isOpen);
          doorPivot.add(topBar);

          const botBar = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.14, 0.14), barMat);
          botBar.position.set(doorW / 2, 0.15, 0);
          tagMeshCollider(botBar, false);
          doorPivot.add(botBar);

          const numBars = Math.max(3, Math.floor(doorW / 0.35));
          for (let b = 0; b < numBars; b++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, doorH, 8), barMat);
            bar.position.set((b + 0.5) * (doorW / numBars), doorH / 2, 0);
            bar.userData.isDoorLeaf = true;
            tagMeshCollider(bar, !isOpen);
            doorPivot.add(bar);
          }
        } else {
          const leafMat =
            style === 'glass'
              ? createStudioMaterial('glass', '#bae6fd')
              : createStudioMaterial(style === 'gate' ? 'metal' : 'wood', color || '#92400e');
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, depth * 0.42), leafMat);
          leaf.position.set(doorW / 2, doorH / 2, 0);
          leaf.castShadow = true;
          leaf.receiveShadow = true;
          leaf.userData.isDoorLeaf = true;
          tagMeshCollider(leaf, !isOpen);
          doorPivot.add(leaf);

          // Decorative panel / window inset
          if (style === 'wood' || style === 'gate') {
            const insetMat = createStudioMaterial(style === 'gate' ? 'metal' : 'wood', style === 'gate' ? '#1e293b' : '#78350f');
            const inset = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.7, doorH * 0.32, depth * 0.5), insetMat);
            inset.position.set(doorW / 2, doorH * 0.65, 0);
            tagMeshCollider(inset, false);
            doorPivot.add(inset);
          }
        }

        // Door Handle / Push Bar
        const hMat = createStudioMaterial('metal', '#facc15');
        const hM = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), hMat);
        hM.position.set(doorW * 0.85, doorH * 0.45, depth * 0.28);
        tagMeshCollider(hM, false);
        doorPivot.add(hM);

        const hMBack = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), hMat);
        hMBack.position.set(doorW * 0.85, doorH * 0.45, -depth * 0.28);
        tagMeshCollider(hMBack, false);
        doorPivot.add(hMBack);

        doorPivot.rotation.y = isOpen ? Math.PI * 0.48 : 0;
      }

      group.add(doorPivot);
      group.userData.isOperableDoor = true;
      group.userData.doorPivot = doorPivot;
      group.userData.isOpen = isOpen;
      group.userData.doorStyle = style;
    } else {
      const sillM = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, frameThick, depth * 1.2), frameMat);
      sillM.position.set(0, frameThick / 2, 0);
      tagMeshCollider(sillM, true);
      group.add(sillM);

      const glassMat = createStudioMaterial('glass', params.paneColor || '#7dd3fc');
      const glassM = new THREE.Mesh(new THREE.BoxGeometry(width - frameThick * 2, height - frameThick * 2, 0.08), glassMat);
      glassM.position.set(0, height / 2, 0);
      tagMeshCollider(glassM, true);
      group.add(glassM);
    }
  }

  // --- 7. PILLAR / COLUMN BUILDER ---
  private static buildPillar(
    group: THREE.Group,
    params: PillarParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const height = Math.max(1, Number(params.height) || 6);
    const radius = Math.max(0.2, Number(params.radius) || 0.5);
    const style = params.pillarType || 'round';
    const mat = createStudioMaterial(matType, color);

    const segments = style === 'round' ? 16 : 4;
    const shaftH = height * 0.88;
    const shaftG = new THREE.CylinderGeometry(radius * 0.9, radius, shaftH, segments);
    if (style === 'square') shaftG.rotateY(Math.PI / 4);
    const shaftM = new THREE.Mesh(shaftG, mat);
    shaftM.position.y = height / 2;
    shaftM.castShadow = true;
    shaftM.receiveShadow = true;
    tagMeshCollider(shaftM, true);
    group.add(shaftM);

    const baseSize = radius * 2.4;
    const baseH = height * 0.06;
    const baseM = new THREE.Mesh(new THREE.BoxGeometry(baseSize, baseH, baseSize), mat);
    baseM.position.y = baseH / 2;
    tagMeshCollider(baseM, true);
    group.add(baseM);

    const capM = new THREE.Mesh(new THREE.BoxGeometry(baseSize * 1.1, baseH * 1.2, baseSize * 1.1), mat);
    capM.position.y = height - (baseH * 1.2) / 2;
    tagMeshCollider(capM, true);
    group.add(capM);
  }

  // --- 8. BRIDGE BUILDER ---
  private static buildBridge(
    group: THREE.Group,
    params: BridgeParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const length = Math.max(2, Number(params.length) || 12);
    const width = Math.max(1, Number(params.width) || 3.5);
    const mat = createStudioMaterial(matType, color);

    const deckM = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, length), mat);
    deckM.position.y = 0.2;
    deckM.castShadow = true;
    deckM.receiveShadow = true;
    tagMeshCollider(deckM, true);
    group.add(deckM);

    const railMat = createStudioMaterial('wood', '#78350f');
    const railG = new THREE.BoxGeometry(0.15, 0.9, length);

    const leftR = new THREE.Mesh(railG, railMat);
    leftR.position.set(-width / 2 + 0.1, 0.75, 0);
    tagMeshCollider(leftR, true);
    group.add(leftR);

    const rightR = new THREE.Mesh(railG, railMat);
    rightR.position.set(width / 2 - 0.1, 0.75, 0);
    tagMeshCollider(rightR, true);
    group.add(rightR);
  }

  // --- 9. FENCE BUILDER ---
  private static buildFence(
    group: THREE.Group,
    params: FenceParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const length = Math.max(1, Number(params.length) || 6);
    const height = Math.max(0.6, Number(params.height) || 1.3);
    const postCount = Math.max(2, Number(params.postCount) || 4);
    const mat = createStudioMaterial(matType, color);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.08), mat);
    topRail.position.set(0, height * 0.8, 0);
    tagMeshCollider(topRail, true);
    group.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.08), mat);
    midRail.position.set(0, height * 0.35, 0);
    tagMeshCollider(midRail, false);
    group.add(midRail);

    const step = length / (postCount - 1);
    for (let i = 0; i < postCount; i++) {
      const pM = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, 0.14), mat);
      pM.position.set(-length / 2 + i * step, height / 2, 0);
      tagMeshCollider(pM, false);
      group.add(pM);
    }
  }

  // --- 10. FURNITURE & APPLIANCES BUILDER ---
  private static buildFurniture(
    group: THREE.Group,
    params: FurnitureParams,
    matType: StudioMaterialType,
    color: string
  ) {
    const kind: FurnitureKind = params.kind || 'sofa';
    const mainMat = createStudioMaterial(matType === 'grass' ? 'wood' : matType, color || '#3b82f6');
    const woodMat = createStudioMaterial('wood', '#78350f');
    const darkMat = createStudioMaterial('metal', '#1e293b');
    const cushionMat = new THREE.MeshStandardMaterial({ color: safeColor(params.accentColor || color, '#6366f1'), roughness: 0.85 });

    if (kind === 'sofa') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.3), cushionMat);
      base.position.set(0, 0.4, 0);
      tagMeshCollider(base, true);
      group.add(base);

      const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.3), cushionMat);
      back.position.set(0, 0.95, -0.5);
      tagMeshCollider(back, true);
      group.add(back);

      [-1.45, 1.45].forEach((x) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 1.3), cushionMat);
        arm.position.set(x, 0.65, 0);
        group.add(arm);
      });
      [[-1.35, -0.5], [1.35, -0.5], [-1.35, 0.5], [1.35, 0.5]].forEach(([x, z]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.25, 8), woodMat);
        leg.position.set(x, 0.12, z);
        group.add(leg);
      });
    } else if (kind === 'bed') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 3.4), woodMat);
      frame.position.set(0, 0.3, 0);
      tagMeshCollider(frame, true);
      group.add(frame);

      const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.2), woodMat);
      headboard.position.set(0, 0.75, -1.65);
      tagMeshCollider(headboard, true);
      group.add(headboard);

      const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 3.1), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 }));
      mattress.position.set(0, 0.62, 0.05);
      group.add(mattress);

      const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.36, 2.0), cushionMat);
      blanket.position.set(0, 0.63, 0.6);
      group.add(blanket);

      [-0.55, 0.55].forEach((px) => {
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }));
        pillow.position.set(px, 0.85, -1.15);
        group.add(pillow);
      });
    } else if (kind === 'table') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.6), mainMat);
      top.position.set(0, 1.05, 0);
      tagMeshCollider(top, true);
      group.add(top);

      [[-1.1, -0.65], [1.1, -0.65], [-1.1, 0.65], [1.1, 0.65]].forEach(([x, z]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), woodMat);
        leg.position.set(x, 0.5, z);
        tagMeshCollider(leg, true);
        group.add(leg);
      });
    } else if (kind === 'chair') {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.85), mainMat);
      seat.position.set(0, 0.65, 0);
      tagMeshCollider(seat, true);
      group.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.12), mainMat);
      back.position.set(0, 1.1, -0.36);
      tagMeshCollider(back, true);
      group.add(back);

      [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].forEach(([x, z]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.65, 0.09), darkMat);
        leg.position.set(x, 0.32, z);
        group.add(leg);
      });
    } else if (kind === 'desk' || kind === 'computer') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.2), woodMat);
      top.position.set(0, 1.05, 0);
      tagMeshCollider(top, true);
      group.add(top);

      const pedL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.0, 1.1), mainMat);
      pedL.position.set(-0.85, 0.5, 0);
      tagMeshCollider(pedL, true);
      group.add(pedL);

      const pedR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.0, 1.1), darkMat);
      pedR.position.set(1.05, 0.5, 0);
      tagMeshCollider(pedR, true);
      group.add(pedR);

      if (kind === 'computer') {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.12), darkMat);
        stand.position.set(0, 1.24, -0.3);
        group.add(stand);

        const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 0.08), darkMat);
        bezel.position.set(0, 1.56, -0.32);
        group.add(bezel);

        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(1.0, 0.58, 0.02),
          new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: new THREE.Color('#0284c7'), emissiveIntensity: 0.7 })
        );
        screen.position.set(0, 1.56, -0.27);
        group.add(screen);

        const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.25), darkMat);
        keyboard.position.set(0, 1.13, 0.22);
        group.add(keyboard);
      }
    } else if (kind === 'fridge') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.7, 1.2), createStudioMaterial('metal', color || '#e2e8f0'));
      body.position.set(0, 1.35, 0);
      tagMeshCollider(body, true);
      group.add(body);

      const gap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.05, 1.24), darkMat);
      gap.position.set(0, 1.8, 0);
      group.add(gap);

      const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.1), darkMat);
      handle1.position.set(-0.45, 2.2, 0.64);
      group.add(handle1);

      const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.1), darkMat);
      handle2.position.set(-0.45, 1.15, 0.64);
      group.add(handle2);
    } else if (kind === 'stove') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 1.2), createStudioMaterial('metal', color || '#cbd5e1'));
      body.position.set(0, 0.65, 0);
      tagMeshCollider(body, true);
      group.add(body);

      const ovenGlass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 0.06), createStudioMaterial('glass', '#0f172a'));
      ovenGlass.position.set(0, 0.58, 0.6);
      group.add(ovenGlass);

      [[-0.35, -0.25], [0.35, -0.25], [-0.35, 0.25], [0.35, 0.25]].forEach(([bx, bz]) => {
        const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 12), darkMat);
        burner.position.set(bx, 1.32, bz);
        group.add(burner);
      });
    } else if (kind === 'tv') {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.8), woodMat);
      stand.position.set(0, 0.375, 0);
      tagMeshCollider(stand, true);
      group.add(stand);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.3, 0.12), darkMat);
      panel.position.set(0, 1.55, -0.1);
      tagMeshCollider(panel, true);
      group.add(panel);

      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 1.15, 0.03),
        new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: new THREE.Color('#38bdf8'), emissiveIntensity: 0.45 })
      );
      screen.position.set(0, 1.55, -0.02);
      group.add(screen);
    } else if (kind === 'bookshelf') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.65), woodMat);
      frame.position.set(0, 1.4, 0);
      tagMeshCollider(frame, true);
      group.add(frame);

      const bookColors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'];
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 5; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.48, 0.4),
            new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length] })
          );
          bk.position.set(-0.75 + b * 0.36, 0.65 + row * 0.75, 0.2);
          group.add(bk);
        }
      }
    } else if (kind === 'counter') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 1.1), mainMat);
      body.position.set(0, 0.625, 0);
      tagMeshCollider(body, true);
      group.add(body);

      const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 1.3), createStudioMaterial('marble', '#f8fafc'));
      top.position.set(0, 1.3, 0);
      tagMeshCollider(top, true);
      group.add(top);

      const register = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.45), darkMat);
      register.position.set(0.9, 1.55, 0);
      group.add(register);
    } else if (kind === 'cell_bars') {
      const width = Number(params.width) || 4.0;
      const height = Number(params.height) || 4.2;
      const barMat = createStudioMaterial('metal', '#334155');
      const topR = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, 0.22), barMat);
      topR.position.set(0, height - 0.1, 0);
      tagMeshCollider(topR, true);
      group.add(topR);

      const botR = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, 0.22), barMat);
      botR.position.set(0, 0.1, 0);
      tagMeshCollider(botR, true);
      group.add(botR);

      const count = Math.max(4, Math.floor(width / 0.45));
      for (let i = 0; i < count; i++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height, 8), barMat);
        bar.position.set(-width / 2 + (i + 0.5) * (width / count), height / 2, 0);
        tagMeshCollider(bar, true);
        group.add(bar);
      }
    } else if (kind === 'locker') {
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 0.9), createStudioMaterial('metal', color || '#64748b'));
      cabinet.position.set(0, 1.4, 0);
      tagMeshCollider(cabinet, true);
      group.add(cabinet);

      const split = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.7, 0.92), darkMat);
      split.position.set(0, 1.4, 0);
      group.add(split);
    } else if (kind === 'lamp') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.12, 12), darkMat);
      base.position.set(0, 0.06, 0);
      tagMeshCollider(base, true);
      group.add(base);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), darkMat);
      pole.position.set(0, 1.0, 0);
      group.add(pole);

      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.52, 0.55, 14),
        new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: new THREE.Color('#facc15'), emissiveIntensity: 0.75 })
      );
      shade.position.set(0, 2.05, 0);
      group.add(shade);
    } else if (kind === 'machinery') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 2.2), createStudioMaterial('metal', color || '#f59e0b'));
      base.position.set(0, 0.7, 0);
      tagMeshCollider(base, true);
      group.add(base);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 1.3), darkMat);
      belt.position.set(0, 1.5, 0);
      tagMeshCollider(belt, true);
      group.add(belt);

      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.2, 12), createStudioMaterial('metal', '#475569'));
      stack.position.set(-1.1, 2.5, -0.5);
      tagMeshCollider(stack, true);
      group.add(stack);

      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.5, 0.1),
        new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: new THREE.Color('#22c55e'), emissiveIntensity: 0.75 })
      );
      panel.position.set(1.2, 1.1, 1.12);
      group.add(panel);
    } else if (kind === 'hydrant') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.25, 12), createStudioMaterial('metal', '#dc2626'));
      body.position.set(0, 0.625, 0);
      tagMeshCollider(body, true);
      group.add(body);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), createStudioMaterial('metal', '#cbd5e1'));
      cap.position.set(0, 1.25, 0);
      group.add(cap);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.85, 8), createStudioMaterial('metal', '#cbd5e1'));
      nozzle.rotation.z = Math.PI / 2;
      nozzle.position.set(0, 0.88, 0);
      group.add(nozzle);
    }
  }

  // --- 11. DRIVABLE VEHICLE CHASSIS & INTERIOR BUILDER ---
  public static buildVehicleChassis(
    variant: CarVariant,
    colorHex: string
  ): {
    bodyGroup: THREE.Group;
    chassisMesh: THREE.Mesh;
    driverSeatLocalPos: THREE.Vector3;
    wheelSpecs: { x: number; y: number; z: number; radius: number; width: number }[];
    defaultColor: string;
    maxSpeed: number;
  } {
    const bodyGroup = new THREE.Group();
    const defaultPalette: Record<CarVariant, string> = {
      sedan: '#3b82f6',
      police: '#0f172a',
      firetruck: '#dc2626',
      sport: '#f97316',
      suv: '#16a34a',
      buggy: '#ef4444',
    };
    const resolvedColor = colorHex || defaultPalette[variant] || '#3b82f6';
    const bodyMat = new THREE.MeshStandardMaterial({
      color: safeColor(resolvedColor, defaultPalette[variant]),
      roughness: 0.3,
      metalness: 0.45,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.6, metalness: 0.3 });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.2 });

    const isFiretruck = variant === 'firetruck';
    const isBuggy = variant === 'buggy';
    const isSport = variant === 'sport';
    const isSUV = variant === 'suv';

    const bodyW = isFiretruck ? 3.8 : 3.4;
    const bodyL = isFiretruck ? 8.2 : isSport ? 6.2 : 5.8;
    const chassisY = isBuggy ? 1.15 : isSUV || isFiretruck ? 1.35 : 1.1;

    // 1. Lower Floor & Chassis Bed
    const chassisMesh = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 0.55, bodyL), darkMat);
    chassisMesh.position.set(0, chassisY - 0.25, 0);
    chassisMesh.castShadow = true;
    chassisMesh.receiveShadow = true;
    bodyGroup.add(chassisMesh);

    // 2. Hood (Front) & Rear Trunk / Equipment Bay
    const hoodLen = isFiretruck ? 2.1 : 1.7;
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.96, isSport ? 0.65 : 0.85, hoodLen),
      bodyMat
    );
    hood.position.set(0, chassisY + 0.35, bodyL / 2 - hoodLen / 2 - 0.1);
    hood.castShadow = true;
    bodyGroup.add(hood);

    if (isFiretruck) {
      // Heavy rear fire engine water tank & equipment compartment
      const tank = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.96, 2.2, 3.6), bodyMat);
      tank.position.set(0, chassisY + 1.05, -2.0);
      tank.castShadow = true;
      bodyGroup.add(tank);

      // White/yellow safety stripe
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.98, 0.25, 3.64), whiteMat);
      stripe.position.set(0, chassisY + 0.8, -2.0);
      bodyGroup.add(stripe);

      // Extendable aluminum roof ladder
      const ladderMat = createStudioMaterial('metal', '#cbd5e1');
      [-0.45, 0.45].forEach((lx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 4.4), ladderMat);
        rail.position.set(lx, chassisY + 2.3, -1.6);
        bodyGroup.add(rail);
      });
      for (let r = 0; r < 8; r++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.1), ladderMat);
        rung.position.set(0, chassisY + 2.3, -3.5 + r * 0.55);
        bodyGroup.add(rung);
      }
    } else if (!isBuggy) {
      const rearLen = isSUV ? 1.5 : 1.35;
      const rear = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW * 0.96, isSUV ? 1.7 : 0.95, rearLen),
        variant === 'police' ? bodyMat : bodyMat
      );
      rear.position.set(0, chassisY + (isSUV ? 0.78 : 0.4), -bodyL / 2 + rearLen / 2 + 0.1);
      rear.castShadow = true;
      bodyGroup.add(rear);
    }

    // 3. Side Doors / Rocker Panels (Leaving cabin open enough to see interior!)
    if (!isBuggy) {
      const doorColor = variant === 'police' ? whiteMat : bodyMat;
      [-bodyW / 2 + 0.12, bodyW / 2 - 0.12].forEach((sx) => {
        const sideDoor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 2.3), doorColor);
        sideDoor.position.set(sx, chassisY + 0.35, 0.1);
        sideDoor.castShadow = true;
        bodyGroup.add(sideDoor);
      });
    }

    // 4. INTERIOR: Cabin Floor, Dashboard, Steering Wheel, Driver Seat & Passenger Seat!
    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.5, 0.14, 2.6), darkMat);
    cabinFloor.position.set(0, chassisY + 0.05, 0.05);
    bodyGroup.add(cabinFloor);

    const dash = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.6, 0.55, 0.55), darkMat);
    dash.position.set(0, chassisY + 0.62, 1.05);
    bodyGroup.add(dash);

    // Glowing instrument cluster on dashboard
    const gauges = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.2, 0.06),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: new THREE.Color('#38bdf8'), emissiveIntensity: 0.75 })
    );
    gauges.position.set(isBuggy ? 0 : -0.65, chassisY + 0.74, 0.76);
    bodyGroup.add(gauges);

    const driverX = isBuggy ? 0 : -0.65;
    const seatZ = -0.25;

    // Steering Column & Wheel
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 18), darkMat);
    steerWheel.position.set(driverX, chassisY + 0.92, 0.62);
    steerWheel.rotation.x = -Math.PI / 3;
    bodyGroup.add(steerWheel);

    // Driver Seat (Cushion + Backrest + Headrest)
    const buildSeat = (sx: number) => {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.25, 1.05), seatMat);
      cushion.position.set(sx, chassisY + 0.26, seatZ);
      bodyGroup.add(cushion);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.24), seatMat);
      backrest.position.set(sx, chassisY + 0.78, seatZ - 0.42);
      backrest.rotation.x = -0.14;
      bodyGroup.add(backrest);

      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.2), darkMat);
      headrest.position.set(sx, chassisY + 1.42, seatZ - 0.48);
      bodyGroup.add(headrest);
    };
    buildSeat(driverX);
    if (!isBuggy) {
      buildSeat(0.65); // Passenger seat
    }

    // 5. Windshield, Pillars & Roof (Translucent Cabin)
    const roofY = chassisY + (isFiretruck || isSUV ? 2.15 : isSport ? 1.78 : 1.92);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.45, 0.95, 0.1), glassMat);
    windshield.position.set(0, chassisY + 1.38, 0.98);
    windshield.rotation.x = -0.35;
    bodyGroup.add(windshield);

    // 4 Corner Cabin Pillars
    [
      [-bodyW / 2 + 0.16, 0.85],
      [bodyW / 2 - 0.16, 0.85],
      [-bodyW / 2 + 0.16, -0.95],
      [bodyW / 2 - 0.16, -0.95],
    ].forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, roofY - (chassisY + 0.75), 0.16), isBuggy ? darkMat : bodyMat);
      pillar.position.set(px, (roofY + chassisY + 0.75) / 2, pz);
      bodyGroup.add(pillar);
    });

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.9, 0.16, isSUV ? 3.2 : 2.1),
      variant === 'police' ? whiteMat : isBuggy ? darkMat : bodyMat
    );
    roof.position.set(0, roofY, isSUV ? -0.6 : -0.05);
    roof.castShadow = true;
    bodyGroup.add(roof);

    // 6. Variant Extras: Police Lightbar, Firetruck Beacon, Sport Spoiler
    if (variant === 'police' || variant === 'firetruck') {
      const redLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.24, 0.35),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: new THREE.Color('#ef4444'), emissiveIntensity: 1.1 })
      );
      redLight.position.set(-0.45, roofY + 0.18, 0.1);
      bodyGroup.add(redLight);

      const blueColor = variant === 'police' ? '#3b82f6' : '#facc15';
      const blueLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.24, 0.35),
        new THREE.MeshStandardMaterial({ color: blueColor, emissive: new THREE.Color(blueColor), emissiveIntensity: 1.1 })
      );
      blueLight.position.set(0.45, roofY + 0.18, 0.1);
      bodyGroup.add(blueLight);
    }

    if (isSport) {
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.95, 0.12, 0.55), darkMat);
      spoiler.position.set(0, chassisY + 1.18, -bodyL / 2 + 0.3);
      bodyGroup.add(spoiler);
    }

    // 7. Headlights & Taillights
    const hlMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: new THREE.Color('#fef08a'), emissiveIntensity: 0.9 });
    const tlMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: new THREE.Color('#dc2626'), emissiveIntensity: 0.8 });
    [-bodyW * 0.32, bodyW * 0.32].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.12), hlMat);
      hl.position.set(lx, chassisY + 0.32, bodyL / 2);
      bodyGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.12), tlMat);
      tl.position.set(lx, chassisY + 0.42, -bodyL / 2);
      bodyGroup.add(tl);
    });

    const wheelRadius = isFiretruck ? 0.95 : isBuggy || isSUV ? 0.85 : 0.72;
    const wheelWidth = isFiretruck ? 0.7 : 0.55;
    const wheelX = bodyW / 2 + 0.15;
    const wheelZ = isFiretruck ? 2.6 : 1.95;

    return {
      bodyGroup,
      chassisMesh,
      driverSeatLocalPos: new THREE.Vector3(driverX, chassisY + 0.42, seatZ),
      wheelSpecs: [
        { x: -wheelX, y: wheelRadius, z: wheelZ, radius: wheelRadius, width: wheelWidth },
        { x: wheelX, y: wheelRadius, z: wheelZ, radius: wheelRadius, width: wheelWidth },
        { x: -wheelX, y: wheelRadius, z: -wheelZ, radius: wheelRadius, width: wheelWidth },
        { x: wheelX, y: wheelRadius, z: -wheelZ, radius: wheelRadius, width: wheelWidth },
      ],
      defaultColor: resolvedColor,
      maxSpeed: isSport ? 44 : isPoliceOrBuggy(variant) ? 36 : isFiretruck ? 26 : 32,
    };
  }

  private static buildVehiclePreview(
    group: THREE.Group,
    params: VehicleParams,
    color: string
  ) {
    const variant: CarVariant = params.variant || 'sedan';
    const built = this.buildVehicleChassis(variant, color);
    group.add(built.bodyGroup);

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.78 });
    const rimMat = new THREE.MeshStandardMaterial({ color: variant === 'buggy' ? 0xfacc15 : 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

    built.wheelSpecs.forEach((ws) => {
      const wheelGeom = new THREE.CylinderGeometry(ws.radius, ws.radius, ws.width, 18);
      wheelGeom.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(wheelGeom, tireMat);
      wheel.position.set(ws.x, ws.y, ws.z);
      wheel.castShadow = true;

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(ws.radius * 0.56, ws.radius * 0.56, ws.width + 0.04, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);

      tagMeshCollider(wheel, true);
      group.add(wheel);
    });

    group.userData.isVehicleObject = true;
    group.userData.carVariant = variant;
  }

  // --- 12. LIGHT & SPAWN MARKERS ---
  private static buildLightFixture(group: THREE.Group, params: any, color: string) {
    const poleMat = createStudioMaterial('metal', '#334155');
    const bulbMat = new THREE.MeshStandardMaterial({
      color: safeColor(color, '#fef08a'),
      emissive: safeColor(color, '#fde047'),
      emissiveIntensity: 1.2,
    });
    const height = Number(params.height) || 4.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, height, 10), poleMat);
    pole.position.y = height / 2;
    tagMeshCollider(pole, true);
    group.add(pole);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), bulbMat);
    bulb.position.y = height + 0.2;
    group.add(bulb);
  }

  private static buildSpawnPad(group: THREE.Group, color: string) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.22, 3.2),
      createStudioMaterial('neon', color || '#06b6d4')
    );
    pad.position.y = 0.11;
    tagMeshCollider(pad, true);
    group.add(pad);
  }

  // --- 13. SIMPLE BLOCK ---
  private static buildSimpleBlock(
    group: THREE.Group,
    params: any,
    matType: StudioMaterialType,
    color: string
  ) {
    const sizeX = Math.max(0.2, Number(params.sizeX) || 2);
    const sizeY = Math.max(0.2, Number(params.sizeY) || 2);
    const sizeZ = Math.max(0.2, Number(params.sizeZ) || 2);
    const mat = createStudioMaterial(matType, color);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sizeX, sizeY, sizeZ), mat);
    mesh.position.y = sizeY / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tagMeshCollider(mesh, true);
    group.add(mesh);
  }
}

function isPoliceOrBuggy(v: CarVariant): boolean {
  return v === 'police' || v === 'buggy';
}
