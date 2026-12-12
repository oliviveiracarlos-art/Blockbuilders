export type ParametricType =
  | 'wall'
  | 'floor'
  | 'roof'
  | 'stairs'
  | 'tower'
  | 'door'
  | 'window'
  | 'pillar'
  | 'bridge'
  | 'fence'
  | 'block'
  | 'light'
  | 'spawn'
  | 'furniture'
  | 'appliance'
  | 'vehicle'
  | 'model';

export type StudioMaterialType =
  | 'stone'
  | 'brick'
  | 'wood'
  | 'planks'
  | 'glass'
  | 'metal'
  | 'neon'
  | 'grass'
  | 'sand'
  | 'water'
  | 'lava'
  | 'marble'
  | 'obsidian';

export type RoofStyle = 'flat' | 'gable' | 'sloped' | 'pyramid' | 'curved';
export type TowerStyle = 'round' | 'square' | 'octagonal';
export type PillarStyle = 'round' | 'square' | 'fluted';

export type CarVariant = 'sedan' | 'police' | 'firetruck' | 'sport' | 'suv' | 'buggy';

export type FurnitureKind =
  | 'sofa'
  | 'bed'
  | 'table'
  | 'chair'
  | 'desk'
  | 'fridge'
  | 'stove'
  | 'tv'
  | 'bookshelf'
  | 'counter'
  | 'cell_bars'
  | 'locker'
  | 'lamp'
  | 'computer'
  | 'machinery'
  | 'hydrant';

export type TerrainBiome = 'grass' | 'sand' | 'stone' | 'asphalt' | 'water' | 'snow';
export type TerrainToolMode = 'raise' | 'lower' | 'flatten' | 'smooth' | 'paint';

export interface StudioTerrainData {
  gridSize: number; // number of vertices per side (e.g. 25 -> 24x24 cells)
  worldSize: number; // total world span in meters (e.g. 96m x 96m)
  heights: number[]; // gridSize * gridSize heights
  biomes: TerrainBiome[]; // gridSize * gridSize biome identifiers
  waterLevel: number;
  enabled: boolean;
}

export interface WallParams {
  length: number;
  height: number;
  thickness: number;
  sections?: number;
  hasDoorway?: boolean;
  hasWindow?: boolean;
}

export interface FloorParams {
  length: number;
  width: number;
  thickness: number;
}

export interface RoofParams {
  roofType: RoofStyle;
  length: number;
  width: number;
  height: number;
  overhang?: number;
}

export interface StairsParams {
  height: number;
  width: number;
  stepCount: number;
  stepDepth?: number;
  hasRailings?: boolean;
}

export interface TowerParams {
  towerType: TowerStyle;
  height: number;
  radius: number;
  wallThickness?: number;
  hasBattlements?: boolean;
  hasRoof?: boolean;
}

export interface DoorWindowParams {
  width: number;
  height: number;
  frameThickness: number;
  isOpen?: boolean;
  paneColor?: string;
  doorStyle?: 'wood' | 'glass' | 'garage' | 'gate' | 'cell';
}

export interface PillarParams {
  pillarType: PillarStyle;
  height: number;
  radius: number;
  hasCapital?: boolean;
}

export interface BridgeParams {
  length: number;
  width: number;
  archHeight?: number;
  hasRailings?: boolean;
}

export interface FenceParams {
  length: number;
  height: number;
  postCount?: number;
}

export interface VehicleParams {
  variant: CarVariant;
  length?: number;
  width?: number;
  height?: number;
  maxSpeed?: number;
  seatCount?: number;
  hasSiren?: boolean;
  hasLadder?: boolean;
}

export interface FurnitureParams {
  kind: FurnitureKind;
  width?: number;
  height?: number;
  depth?: number;
  accentColor?: string;
}

export type ParametricParams =
  | WallParams
  | FloorParams
  | RoofParams
  | StairsParams
  | TowerParams
  | DoorWindowParams
  | PillarParams
  | BridgeParams
  | FenceParams
  | VehicleParams
  | FurnitureParams
  | Record<string, any>;

export interface StudioObject {
  id: string;
  name: string;
  type: ParametricType;
  groupId?: string;
  position: [number, number, number];
  rotation: [number, number, number]; // Euler in radians
  scale: [number, number, number];
  params: ParametricParams;
  material: StudioMaterialType;
  color: string;
  visible: boolean;
  locked: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  script?: string;
  scriptEnabled?: boolean;
}

export interface StudioGroup {
  id: string;
  name: string;
  collapsed?: boolean;
  color?: string;
}

export interface StudioProject {
  id: string;
  name: string;
  description?: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  objects: StudioObject[];
  groups: StudioGroup[];
  terrainData?: StudioTerrainData;
  spawnPoint?: [number, number, number];
  skyType?: 'day' | 'night' | 'sunset' | 'rain';
}

export type TransformTool = 'select' | 'move' | 'rotate' | 'scale';
export type CameraProjectionMode = 'perspective' | 'orthographic';
export type ViewAngle = 'free' | 'top' | 'front' | 'side' | 'isometric';

export interface StudioHistoryStep {
  description: string;
  objects: StudioObject[];
  groups: StudioGroup[];
  selectedIds: string[];
  terrainData?: StudioTerrainData;
}

export interface TransformMeasurement {
  tool: TransformTool;
  activeHandle: string;
  delta: [number, number, number];
  currentValues: [number, number, number];
  unit: string;
}

export interface AssetLibraryItem {
  id: string;
  name: string;
  category:
    | 'architecture'
    | 'medieval'
    | 'modern'
    | 'nature'
    | 'furniture'
    | 'vehicles'
    | 'decorations'
    | 'lighting';
  icon: string;
  type: ParametricType;
  defaultParams: ParametricParams;
  defaultMaterial: StudioMaterialType;
  defaultColor: string;
  description: string;
}

export interface AIConstructionPlan {
  title: string;
  description: string;
  style: string;
  groups: {
    id: string;
    name: string;
    color?: string;
  }[];
  objects: {
    id: string;
    name: string;
    type: ParametricType;
    groupId: string;
    position: [number, number, number];
    rotation?: [number, number, number];
    scale?: [number, number, number];
    params: ParametricParams;
    material: StudioMaterialType;
    color: string;
    script?: string;
    scriptEnabled?: boolean;
  }[];
}
