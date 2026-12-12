import * as THREE from 'three';
import { StudioTerrainData, TerrainBiome } from '../../types/studio';

const BIOME_COLORS: Record<TerrainBiome, THREE.Color> = {
  grass: new THREE.Color('#22c55e'),
  sand: new THREE.Color('#eab308'),
  stone: new THREE.Color('#64748b'),
  asphalt: new THREE.Color('#1e293b'),
  water: new THREE.Color('#0284c7'),
  snow: new THREE.Color('#f1f5f9'),
};

export function createDefaultTerrain(
  preset: 'flat' | 'hills' | 'island' | 'city' = 'flat'
): StudioTerrainData {
  const gridSize = 25;
  const worldSize = 96;
  const total = gridSize * gridSize;
  const heights = new Array<number>(total).fill(0);
  const biomes = new Array<TerrainBiome>(total).fill('grass');

  const half = (gridSize - 1) / 2;

  for (let gz = 0; gz < gridSize; gz++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const idx = gz * gridSize + gx;
      const nx = (gx - half) / half; // -1 to 1
      const nz = (gz - half) / half;
      const dist = Math.hypot(nx, nz);

      if (preset === 'hills') {
        const centerFlat = dist < 0.35 ? 0 : Math.min(1, (dist - 0.35) / 0.35);
        const h =
          (Math.sin(nx * 3.5) * Math.cos(nz * 3.2) * 3.2 +
            Math.sin((nx + nz) * 4.5) * 1.4 +
            2.0) *
          centerFlat;
        heights[idx] = Math.max(-2, Number(h.toFixed(2)));
        biomes[idx] = h > 3.5 ? 'stone' : 'grass';
      } else if (preset === 'island') {
        const h = dist < 0.55 ? (1 - dist / 0.55) * 2.5 : -1.8;
        heights[idx] = Number(h.toFixed(2));
        if (dist > 0.62) biomes[idx] = 'water';
        else if (dist > 0.48) biomes[idx] = 'sand';
        else biomes[idx] = 'grass';
      } else if (preset === 'city') {
        heights[idx] = 0;
        const onRoad = Math.abs(nx) > 0.45 && Math.abs(nx) < 0.65 || Math.abs(nz) > 0.45 && Math.abs(nz) < 0.65;
        biomes[idx] = onRoad ? 'asphalt' : 'grass';
      } else {
        heights[idx] = 0;
        biomes[idx] = 'grass';
      }
    }
  }

  return {
    gridSize,
    worldSize,
    heights,
    biomes,
    waterLevel: preset === 'island' ? -0.4 : -2.5,
    enabled: preset !== 'flat',
  };
}

export function buildTerrainGroup(data: StudioTerrainData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Studio_Terrain';

  const n = data.gridSize;
  const segs = n - 1;
  const geom = new THREE.PlaneGeometry(data.worldSize, data.worldSize, segs, segs);
  geom.rotateX(-Math.PI / 2);

  const posAttr = geom.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    const h = data.heights[i] ?? 0;
    posAttr.setY(i, h);
    const biome = data.biomes[i] || 'grass';
    const col = BIOME_COLORS[biome] || BIOME_COLORS.grass;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: false,
  });

  const terrainMesh = new THREE.Mesh(geom, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.userData.isTerrainMesh = true;
  group.add(terrainMesh);

  // Water plane if any water biome or waterLevel > -1.5
  const hasWater = data.waterLevel > -1.5 || data.biomes.some((b) => b === 'water');
  if (hasWater) {
    const waterGeom = new THREE.PlaneGeometry(data.worldSize, data.worldSize);
    waterGeom.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.65,
      roughness: 0.15,
      metalness: 0.2,
    });
    const waterMesh = new THREE.Mesh(waterGeom, waterMat);
    waterMesh.position.y = data.waterLevel;
    waterMesh.userData.isWaterPlane = true;
    group.add(waterMesh);
  }

  return group;
}

export function getTerrainHeightAt(
  data: StudioTerrainData | undefined,
  x: number,
  z: number
): number {
  if (!data || !data.enabled || !data.heights.length) return 0;

  const half = data.worldSize / 2;
  const segs = data.gridSize - 1;
  const fx = ((x + half) / data.worldSize) * segs;
  const fz = ((z + half) / data.worldSize) * segs;

  if (fx < 0 || fx > segs || fz < 0 || fz > segs) return 0;

  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const x1 = Math.min(segs, x0 + 1);
  const z1 = Math.min(segs, z0 + 1);

  const tx = fx - x0;
  const tz = fz - z0;

  const h00 = data.heights[z0 * data.gridSize + x0] ?? 0;
  const h10 = data.heights[z0 * data.gridSize + x1] ?? 0;
  const h01 = data.heights[z1 * data.gridSize + x0] ?? 0;
  const h11 = data.heights[z1 * data.gridSize + x1] ?? 0;

  const h0 = h00 * (1 - tx) + h10 * tx;
  const h1 = h01 * (1 - tx) + h11 * tx;
  return h0 * (1 - tz) + h1 * tz;
}

export function applyTerrainBrush(
  data: StudioTerrainData,
  hitX: number,
  hitZ: number,
  mode: 'raise' | 'lower' | 'flatten' | 'smooth' | 'paint',
  biome: TerrainBiome,
  radius: number,
  strength: number
): StudioTerrainData {
  const next: StudioTerrainData = {
    ...data,
    enabled: true,
    heights: [...data.heights],
    biomes: [...data.biomes],
  };

  const half = next.worldSize / 2;
  const step = next.worldSize / (next.gridSize - 1);
  const centerHeight = getTerrainHeightAt(next, hitX, hitZ);

  for (let gz = 0; gz < next.gridSize; gz++) {
    for (let gx = 0; gx < next.gridSize; gx++) {
      const vx = -half + gx * step;
      const vz = -half + gz * step;
      const dist = Math.hypot(vx - hitX, vz - hitZ);
      if (dist > radius) continue;

      const falloff = 1 - dist / Math.max(0.1, radius);
      const idx = gz * next.gridSize + gx;

      if (mode === 'raise') {
        next.heights[idx] = Math.min(18, Number((next.heights[idx] + strength * falloff * 0.45).toFixed(2)));
      } else if (mode === 'lower') {
        next.heights[idx] = Math.max(-8, Number((next.heights[idx] - strength * falloff * 0.45).toFixed(2)));
      } else if (mode === 'flatten') {
        const diff = centerHeight - next.heights[idx];
        next.heights[idx] = Number((next.heights[idx] + diff * falloff * 0.6).toFixed(2));
      } else if (mode === 'smooth') {
        let sum = 0;
        let count = 0;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx;
            const nz = gz + dz;
            if (nx >= 0 && nx < next.gridSize && nz >= 0 && nz < next.gridSize) {
              sum += data.heights[nz * next.gridSize + nx] ?? 0;
              count++;
            }
          }
        }
        const avg = count > 0 ? sum / count : next.heights[idx];
        next.heights[idx] = Number(THREE.MathUtils.lerp(next.heights[idx], avg, falloff * 0.65).toFixed(2));
      } else if (mode === 'paint') {
        next.biomes[idx] = biome;
      }
    }
  }

  return next;
}
