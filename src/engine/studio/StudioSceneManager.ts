import * as THREE from 'three';
import {
  AIConstructionPlan,
  CameraProjectionMode,
  ParametricParams,
  StudioGroup,
  StudioHistoryStep,
  StudioMaterialType,
  StudioObject,
  StudioTerrainData,
  TerrainBiome,
  TerrainToolMode,
  TransformMeasurement,
  TransformTool,
  ViewAngle,
} from '../../types/studio';
import { ParametricGeometryBuilder } from './ParametricGeometryBuilder';
import {
  applyTerrainBrush,
  buildTerrainGroup,
  createDefaultTerrain,
} from './StudioTerrainBuilder';

export interface StudioSceneCallbacks {
  onSelectionChange: (selectedIds: string[]) => void;
  onObjectsChange: (objects: StudioObject[], groups: StudioGroup[]) => void;
  onHistoryChange: (canUndo: boolean, canRedo: boolean) => void;
  onCameraChange?: (mode: CameraProjectionMode, angle: ViewAngle) => void;
  onTransformMeasurement?: (measurement: TransformMeasurement | null) => void;
  onTerrainChange?: (terrain: StudioTerrainData) => void;
}

export class StudioSceneManager {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  public perspectiveCamera: THREE.PerspectiveCamera;
  public orthographicCamera: THREE.OrthographicCamera;
  public renderer: THREE.WebGLRenderer;
  public container: HTMLElement;

  // Scene Data
  public objects: StudioObject[] = [];
  public groups: StudioGroup[] = [];
  public selectedObjectIds: Set<string> = new Set();
  public objectMeshes: Map<string, THREE.Group> = new Map();

  // Terrain Data & State
  public terrainData: StudioTerrainData = createDefaultTerrain('flat');
  public terrainRoot: THREE.Group;
  public isTerrainEditMode: boolean = false;
  public terrainBrushMode: TerrainToolMode = 'raise';
  public terrainBrushBiome: TerrainBiome = 'grass';
  public terrainBrushRadius: number = 8;
  public terrainBrushStrength: number = 1.0;

  // Three.js Scene Root Groups
  public studioRoot: THREE.Group;
  public previewRoot: THREE.Group;
  public helperRoot: THREE.Group;
  public gridHelper: THREE.GridHelper;

  // 3D Transform Gizmo
  public gizmoRoot: THREE.Group;
  private moveGizmoGroup: THREE.Group;
  private rotateGizmoGroup: THREE.Group;
  private scaleGizmoGroup: THREE.Group;
  private gizmoHandles: THREE.Mesh[] = [];

  // Dragging & Interaction State
  private isPointerDown: boolean = false;
  private pointerButton: number = 0;
  private pointerDownPos: { x: number; y: number } = { x: 0, y: 0 };
  private lastPointerPos: { x: number; y: number } = { x: 0, y: 0 };
  private isDraggingGizmo: boolean = false;
  private isSculptingTerrain: boolean = false;
  private activeGizmoType: string | null = null;
  private dragPlane: THREE.Plane = new THREE.Plane();
  private dragPlaneIntersectionStart: THREE.Vector3 = new THREE.Vector3();
  private dragInitialObjectsState: Map<
    string,
    { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 }
  > = new Map();
  private gizmoCentroid: THREE.Vector3 = new THREE.Vector3();
  private dragStartCentroid: THREE.Vector3 = new THREE.Vector3();
  private lastClickTime: number = 0;
  private lastClickedId: string | null = null;

  // Transform & Tool States
  public currentTool: TransformTool = 'move';
  public gridSnapSize: number = 1.0;
  public angleSnapDegrees: number = 45;
  public projectionMode: CameraProjectionMode = 'perspective';
  public currentViewAngle: ViewAngle = 'free';

  // Camera Orbit & Pan controls
  private cameraTarget: THREE.Vector3 = new THREE.Vector3(0, 4, 0);
  private cameraSpherical: THREE.Spherical = new THREE.Spherical(36, Math.PI / 3, Math.PI / 4);

  // Undo / Redo History
  private historyStack: StudioHistoryStep[] = [];
  private historyIndex: number = -1;
  private maxHistory: number = 30;

  // Active AI Preview
  public activeAIPlan: AIConstructionPlan | null = null;
  public isPreviewingAI: boolean = false;

  // Callbacks
  private callbacks: StudioSceneCallbacks;

  // Selection outline helper
  private selectionBoxHelper: THREE.BoxHelper | null = null;

  // Stored DOM event listeners for clean disposal
  private boundContextMenu = (e: Event) => e.preventDefault();
  private boundPointerDown = (e: PointerEvent) => this.onContainerPointerDown(e);
  private boundPointerMove = (e: PointerEvent) => this.handlePointerMove(e);
  private boundPointerUp = () => this.handlePointerUp();
  private boundWheel = (e: WheelEvent) => this.onContainerWheel(e);

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    callbacks: StudioSceneCallbacks
  ) {
    this.container = container;
    this.scene = scene;
    this.renderer = renderer;
    this.callbacks = callbacks;

    const width = Math.max(100, container.clientWidth || window.innerWidth || 800);
    const height = Math.max(100, container.clientHeight || window.innerHeight || 600);
    const aspect = width / height;

    this.perspectiveCamera = new THREE.PerspectiveCamera(55, aspect, 0.1, 1000);
    const frustumSize = 40;
    this.orthographicCamera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      1000
    );

    this.camera = this.perspectiveCamera;

    this.terrainRoot = new THREE.Group();
    this.terrainRoot.name = 'Studio_Terrain_Root';
    this.scene.add(this.terrainRoot);

    this.studioRoot = new THREE.Group();
    this.studioRoot.name = 'Studio_Objects';
    this.scene.add(this.studioRoot);

    this.previewRoot = new THREE.Group();
    this.previewRoot.name = 'Studio_AI_Preview';
    this.scene.add(this.previewRoot);

    this.helperRoot = new THREE.Group();
    this.helperRoot.name = 'Studio_Helpers';
    this.scene.add(this.helperRoot);

    this.gridHelper = new THREE.GridHelper(160, 160, 0x38bdf8, 0x334155);
    this.gridHelper.position.y = 0.02;
    this.helperRoot.add(this.gridHelper);

    const dummy = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    this.selectionBoxHelper = new THREE.BoxHelper(dummy, 0x38bdf8);
    this.selectionBoxHelper.visible = false;
    this.helperRoot.add(this.selectionBoxHelper);

    this.gizmoRoot = new THREE.Group();
    this.gizmoRoot.name = 'Studio_Gizmo';
    this.moveGizmoGroup = new THREE.Group();
    this.rotateGizmoGroup = new THREE.Group();
    this.scaleGizmoGroup = new THREE.Group();
    this.gizmoRoot.add(this.moveGizmoGroup, this.rotateGizmoGroup, this.scaleGizmoGroup);
    this.gizmoRoot.visible = false;
    this.helperRoot.add(this.gizmoRoot);

    this.buildGizmoVisuals();
    this.updateCameraTransform();
    this.rebuildTerrain();
    this.bindEvents();
    this.recordHistory('Novo Projeto');
  }

  // =========================================================================
  // GIZMO 3D VISUAL BUILDER
  // =========================================================================
  private buildGizmoVisuals() {
    const handleMat = (color: number) =>
      new THREE.MeshBasicMaterial({
        color,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      });

    const createAxisArrow = (dir: THREE.Vector3, color: number, name: string) => {
      const group = new THREE.Group();
      const length = 3.6;
      const radius = 0.1;
      const coneHeight = 0.9;
      const coneRadius = 0.28;

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), handleMat(color));
      shaft.position.y = length / 2;
      shaft.userData = { isGizmo: true, gizmoType: name };

      const tip = new THREE.Mesh(new THREE.ConeGeometry(coneRadius, coneHeight, 16), handleMat(color));
      tip.position.y = length + coneHeight / 2;
      tip.userData = { isGizmo: true, gizmoType: name };

      group.add(shaft, tip);
      this.gizmoHandles.push(shaft, tip);

      if (dir.x > 0) group.rotation.z = -Math.PI / 2;
      else if (dir.z > 0) group.rotation.x = Math.PI / 2;
      return group;
    };

    const arrowX = createAxisArrow(new THREE.Vector3(1, 0, 0), 0xef4444, 'move_x');
    const arrowY = createAxisArrow(new THREE.Vector3(0, 1, 0), 0x22c55e, 'move_y');
    const arrowZ = createAxisArrow(new THREE.Vector3(0, 0, 1), 0x3b82f6, 'move_z');

    const planeHandle = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthTest: false,
      })
    );
    planeHandle.rotation.x = Math.PI / 2;
    planeHandle.position.set(1.0, 0.02, 1.0);
    planeHandle.userData = { isGizmo: true, gizmoType: 'move_xz' };
    this.gizmoHandles.push(planeHandle);
    this.moveGizmoGroup.add(arrowX, arrowY, arrowZ, planeHandle);

    const createRing = (axis: 'x' | 'y' | 'z', color: number, name: string) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.09, 14, 42), handleMat(color));
      ring.userData = { isGizmo: true, gizmoType: name };
      if (axis === 'x') ring.rotation.y = Math.PI / 2;
      if (axis === 'y') ring.rotation.x = Math.PI / 2;
      this.gizmoHandles.push(ring);
      return ring;
    };
    this.rotateGizmoGroup.add(
      createRing('x', 0xef4444, 'rotate_x'),
      createRing('y', 0x22c55e, 'rotate_y'),
      createRing('z', 0x3b82f6, 'rotate_z')
    );

    const createScaleHandle = (dir: THREE.Vector3, color: number, name: string) => {
      const group = new THREE.Group();
      const length = 3.4;
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, length, 10), handleMat(color));
      line.position.y = length / 2;
      line.userData = { isGizmo: true, gizmoType: name };

      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), handleMat(color));
      cube.position.y = length;
      cube.userData = { isGizmo: true, gizmoType: name };

      group.add(line, cube);
      this.gizmoHandles.push(line, cube);

      if (dir.x > 0) group.rotation.z = -Math.PI / 2;
      if (dir.z > 0) group.rotation.x = Math.PI / 2;
      return group;
    };

    const centerScale = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), handleMat(0xffffff));
    centerScale.userData = { isGizmo: true, gizmoType: 'scale_uniform' };
    this.gizmoHandles.push(centerScale);
    this.scaleGizmoGroup.add(
      createScaleHandle(new THREE.Vector3(1, 0, 0), 0xef4444, 'scale_x'),
      createScaleHandle(new THREE.Vector3(0, 1, 0), 0x22c55e, 'scale_y'),
      createScaleHandle(new THREE.Vector3(0, 0, 1), 0x3b82f6, 'scale_z'),
      centerScale
    );
  }

  // --- TERRAIN MANAGEMENT ---
  public rebuildTerrain() {
    this.terrainRoot.traverse((c) => {
      if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
    });
    this.terrainRoot.clear();

    if (this.terrainData.enabled) {
      const meshGroup = buildTerrainGroup(this.terrainData);
      this.terrainRoot.add(meshGroup);
      this.gridHelper.visible = false;
    } else {
      this.gridHelper.visible = true;
    }
  }

  public setTerrainPreset(preset: 'flat' | 'hills' | 'island' | 'city') {
    this.terrainData = createDefaultTerrain(preset);
    this.rebuildTerrain();
    this.recordHistory(`Terreno: ${preset}`);
    this.callbacks.onTerrainChange?.(this.terrainData);
  }

  public setTerrainEnabled(enabled: boolean) {
    this.terrainData = { ...this.terrainData, enabled };
    this.rebuildTerrain();
    this.callbacks.onTerrainChange?.(this.terrainData);
  }

  // --- CAMERA & CONTROLS ---
  private updateCameraTransform() {
    const pos = new THREE.Vector3().setFromSpherical(this.cameraSpherical).add(this.cameraTarget);
    this.camera.position.copy(pos);
    this.camera.lookAt(this.cameraTarget);
    this.updateGizmoScale();
  }

  public resetCamera() {
    this.cameraSpherical.radius = 36;
    this.cameraSpherical.theta = Math.PI / 4;
    this.cameraSpherical.phi = Math.PI / 3;
    this.cameraTarget.set(0, 4, 0);
    this.currentViewAngle = 'free';
    this.updateCameraTransform();
    this.callbacks.onCameraChange?.(this.projectionMode, this.currentViewAngle);
  }

  public setProjectionMode(mode: CameraProjectionMode) {
    this.projectionMode = mode;
    const width = Math.max(100, this.container.clientWidth || window.innerWidth || 800);
    const height = Math.max(100, this.container.clientHeight || window.innerHeight || 600);
    const aspect = width / height;

    if (mode === 'orthographic') {
      const frustumSize = Math.max(10, this.cameraSpherical.radius * 1.1);
      this.orthographicCamera.left = (-frustumSize * aspect) / 2;
      this.orthographicCamera.right = (frustumSize * aspect) / 2;
      this.orthographicCamera.top = frustumSize / 2;
      this.orthographicCamera.bottom = -frustumSize / 2;
      this.orthographicCamera.updateProjectionMatrix();
      this.camera = this.orthographicCamera;
    } else {
      this.camera = this.perspectiveCamera;
    }

    this.updateCameraTransform();
    this.callbacks.onCameraChange?.(this.projectionMode, this.currentViewAngle);
  }

  public setViewAngle(angle: ViewAngle) {
    this.currentViewAngle = angle;
    switch (angle) {
      case 'top':
        this.cameraSpherical.phi = 0.01;
        this.cameraSpherical.theta = 0;
        break;
      case 'front':
        this.cameraSpherical.phi = Math.PI / 2;
        this.cameraSpherical.theta = 0;
        break;
      case 'side':
        this.cameraSpherical.phi = Math.PI / 2;
        this.cameraSpherical.theta = Math.PI / 2;
        break;
      case 'isometric':
        this.cameraSpherical.phi = Math.PI / 3;
        this.cameraSpherical.theta = Math.PI / 4;
        break;
      case 'free':
      default:
        break;
    }
    this.updateCameraTransform();
    this.callbacks.onCameraChange?.(this.projectionMode, this.currentViewAngle);
  }

  public focusOnSelected() {
    if (this.selectedObjectIds.size === 0) return;
    const box = new THREE.Box3();
    this.selectedObjectIds.forEach((id) => {
      const m = this.objectMeshes.get(id);
      if (m) box.expandByObject(m);
    });

    if (!box.isEmpty()) {
      box.getCenter(this.cameraTarget);
      const size = box.getSize(new THREE.Vector3());
      this.cameraSpherical.radius = Math.max(10, Math.max(size.x, size.y, size.z) * 2.2);
      this.updateCameraTransform();
    }
  }

  public setTransformTool(tool: TransformTool) {
    this.currentTool = tool;
    this.updateGizmoVisibility();
  }

  private updateGizmoVisibility() {
    if (!this.gizmoRoot) return;
    if (this.selectedObjectIds.size === 0 || this.isTerrainEditMode) {
      this.gizmoRoot.visible = false;
      return;
    }

    this.gizmoRoot.visible = true;
    this.moveGizmoGroup.visible = this.currentTool === 'move';
    this.rotateGizmoGroup.visible = this.currentTool === 'rotate';
    this.scaleGizmoGroup.visible = this.currentTool === 'scale';

    if (this.currentTool === 'select') {
      this.moveGizmoGroup.visible = false;
      this.rotateGizmoGroup.visible = false;
      this.scaleGizmoGroup.visible = false;
      this.gizmoRoot.visible = false;
    }

    this.updateGizmoCentroid();
    this.updateGizmoScale();
  }

  private updateGizmoCentroid() {
    if (!this.gizmoRoot || this.selectedObjectIds.size === 0) return;
    const box = new THREE.Box3();
    this.selectedObjectIds.forEach((id) => {
      const g = this.objectMeshes.get(id);
      if (g) box.expandByObject(g);
    });

    if (!box.isEmpty()) {
      box.getCenter(this.gizmoCentroid);
      this.gizmoRoot.position.copy(this.gizmoCentroid);
    }
  }

  private updateGizmoScale() {
    if (!this.gizmoRoot || !this.gizmoRoot.visible) return;
    const dist = this.camera.position.distanceTo(this.gizmoRoot.position);
    const scale = Math.max(0.45, dist * 0.075);
    this.gizmoRoot.scale.setScalar(scale);
  }

  // --- OBJECT REBUILD & RENDERING ---
  private sanitizeTuple(arr: any, fallback: [number, number, number]): [number, number, number] {
    if (Array.isArray(arr) && arr.length === 3) {
      return [
        Number.isFinite(Number(arr[0])) ? Number(arr[0]) : fallback[0],
        Number.isFinite(Number(arr[1])) ? Number(arr[1]) : fallback[1],
        Number.isFinite(Number(arr[2])) ? Number(arr[2]) : fallback[2],
      ];
    }
    return [...fallback];
  }

  public syncObjectToScene(obj: StudioObject) {
    let group = this.objectMeshes.get(obj.id);
    if (group) {
      this.studioRoot.remove(group);
      group.traverse((c) => {
        if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
      });
    }

    obj.position = this.sanitizeTuple(obj.position, [0, 0, 0]);
    obj.rotation = this.sanitizeTuple(obj.rotation, [0, 0, 0]);
    obj.scale = this.sanitizeTuple(obj.scale, [1, 1, 1]);

    group = ParametricGeometryBuilder.buildObjectGroup(
      obj.type,
      obj.params || {},
      obj.material || 'stone',
      obj.color || '#94a3b8'
    );

    group.position.set(obj.position[0], obj.position[1], obj.position[2]);
    group.rotation.set(obj.rotation[0], obj.rotation[1], obj.rotation[2]);
    group.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    group.visible = obj.visible !== false;
    group.userData = { ...group.userData, studioObjectId: obj.id };

    this.studioRoot.add(group);
    this.objectMeshes.set(obj.id, group);
  }

  public rebuildAll() {
    this.studioRoot.traverse((c) => {
      if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
    });
    this.studioRoot.clear();
    this.objectMeshes.clear();

    for (const obj of this.objects) {
      this.syncObjectToScene(obj);
    }

    this.updateSelectionOutline();
    this.updateGizmoVisibility();
  }

  public loadProjectData(
    objects: StudioObject[],
    groups: StudioGroup[],
    terrain?: StudioTerrainData
  ) {
    this.objects = JSON.parse(JSON.stringify(objects || []));
    this.groups = JSON.parse(JSON.stringify(groups || []));
    this.terrainData = terrain ? JSON.parse(JSON.stringify(terrain)) : createDefaultTerrain('flat');
    this.selectedObjectIds.clear();
    this.rebuildTerrain();
    this.rebuildAll();
    this.recordHistory('Carregar Projeto');
    this.callbacks.onObjectsChange(this.objects, this.groups);
    this.callbacks.onSelectionChange([]);
    this.callbacks.onTerrainChange?.(this.terrainData);
  }

  // --- SELECTION & MANIPULATION ---
  public selectObject(id: string, multiSelect = false) {
    if (!multiSelect) {
      this.selectedObjectIds.clear();
    }

    if (multiSelect && this.selectedObjectIds.has(id)) {
      this.selectedObjectIds.delete(id);
    } else {
      this.selectedObjectIds.add(id);
    }

    this.updateSelectionOutline();
    this.updateGizmoVisibility();
    this.callbacks.onSelectionChange(Array.from(this.selectedObjectIds));
  }

  public clearSelection() {
    this.selectedObjectIds.clear();
    this.updateSelectionOutline();
    this.updateGizmoVisibility();
    this.callbacks.onSelectionChange([]);
  }

  private updateSelectionOutline() {
    if (!this.selectionBoxHelper) return;

    if (this.selectedObjectIds.size === 0) {
      this.selectionBoxHelper.visible = false;
      return;
    }

    const bbox = new THREE.Box3();
    this.selectedObjectIds.forEach((id) => {
      const g = this.objectMeshes.get(id);
      if (g) bbox.expandByObject(g);
    });

    if (!bbox.isEmpty()) {
      const dummy = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.max(0.1, bbox.max.x - bbox.min.x),
          Math.max(0.1, bbox.max.y - bbox.min.y),
          Math.max(0.1, bbox.max.z - bbox.min.z)
        )
      );
      bbox.getCenter(dummy.position);
      this.selectionBoxHelper.setFromObject(dummy);
      dummy.geometry.dispose();
      this.selectionBoxHelper.visible = true;
    } else {
      this.selectionBoxHelper.visible = false;
    }
  }

  // --- SNAP CALCULATIONS ---
  public snapValue(val: number): number {
    if (this.gridSnapSize <= 0) return Number(val.toFixed(2));
    return Math.round(val / this.gridSnapSize) * this.gridSnapSize;
  }

  public snapAngle(rad: number): number {
    if (this.angleSnapDegrees <= 0) return rad;
    const stepRad = (this.angleSnapDegrees * Math.PI) / 180;
    return Math.round(rad / stepRad) * stepRad;
  }

  // --- ADD / REMOVE / EDIT OBJECTS ---
  public addObject(obj: StudioObject) {
    this.objects.push(obj);
    this.syncObjectToScene(obj);
    this.selectObject(obj.id, false);
    this.recordHistory(`Adicionar ${obj.name}`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
  }

  public toggleDoorObject(id: string) {
    const obj = this.objects.find((o) => o.id === id);
    if (!obj || obj.type !== 'door') return;
    const nextOpen = !Boolean((obj.params as any)?.isOpen);
    obj.params = { ...obj.params, isOpen: nextOpen };
    this.syncObjectToScene(obj);
    this.updateSelectionOutline();
    this.recordHistory(nextOpen ? `Abrir ${obj.name}` : `Fechar ${obj.name}`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
  }

  public updateObjectParams(id: string, newParams: Partial<ParametricParams>) {
    const obj = this.objects.find((o) => o.id === id);
    if (!obj) return;

    obj.params = { ...obj.params, ...newParams };
    this.syncObjectToScene(obj);
    this.updateSelectionOutline();
    this.updateGizmoVisibility();
    this.recordHistory(`Modificar parâmetros de ${obj.name}`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
  }

  public updateObjectProperties(
    id: string,
    props: {
      name?: string;
      position?: [number, number, number];
      rotation?: [number, number, number];
      scale?: [number, number, number];
      material?: StudioMaterialType;
      color?: string;
      visible?: boolean;
      locked?: boolean;
      script?: string;
      scriptEnabled?: boolean;
    }
  ) {
    const obj = this.objects.find((o) => o.id === id);
    if (!obj) return;

    if (props.name !== undefined) obj.name = props.name;
    if (props.position !== undefined) obj.position = props.position;
    if (props.rotation !== undefined) obj.rotation = props.rotation;
    if (props.scale !== undefined) obj.scale = props.scale;
    if (props.material !== undefined) obj.material = props.material;
    if (props.color !== undefined) obj.color = props.color;
    if (props.visible !== undefined) obj.visible = props.visible;
    if (props.locked !== undefined) obj.locked = props.locked;
    if (props.script !== undefined) obj.script = props.script;
    if (props.scriptEnabled !== undefined) obj.scriptEnabled = props.scriptEnabled;

    this.syncObjectToScene(obj);
    this.updateSelectionOutline();
    this.updateGizmoVisibility();
    this.recordHistory(`Atualizar ${obj.name}`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
  }

  public deleteSelected() {
    if (this.selectedObjectIds.size === 0) return;

    const idsToDelete = Array.from(this.selectedObjectIds);
    this.objects = this.objects.filter((o) => !idsToDelete.includes(o.id));

    idsToDelete.forEach((id) => {
      const g = this.objectMeshes.get(id);
      if (g) {
        this.studioRoot.remove(g);
        g.traverse((c) => {
          if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
        });
        this.objectMeshes.delete(id);
      }
    });

    this.selectedObjectIds.clear();
    this.updateSelectionOutline();
    this.updateGizmoVisibility();
    this.recordHistory(`Deletar ${idsToDelete.length} objetos`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
    this.callbacks.onSelectionChange([]);
  }

  public duplicateSelected() {
    if (this.selectedObjectIds.size === 0) return;

    const offset: [number, number, number] = [
      Math.max(2, this.gridSnapSize),
      0,
      Math.max(2, this.gridSnapSize),
    ];
    const newSelected: string[] = [];

    this.selectedObjectIds.forEach((id) => {
      const src = this.objects.find((o) => o.id === id);
      if (!src) return;

      const dupId = `obj_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const duplicated: StudioObject = {
        ...JSON.parse(JSON.stringify(src)),
        id: dupId,
        name: `${src.name} (Cópia)`,
        position: [
          this.snapValue(src.position[0] + offset[0]),
          src.position[1],
          this.snapValue(src.position[2] + offset[2]),
        ],
      };

      this.objects.push(duplicated);
      this.syncObjectToScene(duplicated);
      newSelected.push(dupId);
    });

    this.selectedObjectIds = new Set(newSelected);
    this.updateSelectionOutline();
    this.updateGizmoVisibility();
    this.recordHistory(`Duplicar ${newSelected.length} objetos`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
    this.callbacks.onSelectionChange(newSelected);
  }

  public groupSelected() {
    if (this.selectedObjectIds.size < 2) return;

    const groupId = `grp_${Date.now()}`;
    const groupName = `Grupo ${this.groups.length + 1}`;
    this.groups.push({ id: groupId, name: groupName });

    this.objects.forEach((o) => {
      if (this.selectedObjectIds.has(o.id)) {
        o.groupId = groupId;
      }
    });

    this.recordHistory(`Criar ${groupName}`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
  }

  public ungroupSelected() {
    if (this.selectedObjectIds.size === 0) return;

    let modified = false;
    this.objects.forEach((o) => {
      if (this.selectedObjectIds.has(o.id) && o.groupId) {
        delete o.groupId;
        modified = true;
      }
    });

    if (modified) {
      this.recordHistory('Desagrupar objetos selecionados');
      this.callbacks.onObjectsChange(this.objects, this.groups);
    }
  }

  // --- AI & LIBRARY PLAN INSERTION ---
  public insertPlan(plan: AIConstructionPlan, offsetX = 0, offsetZ = 0): StudioObject[] {
    if (plan.groups && plan.groups.length > 0) {
      for (const g of plan.groups) {
        if (!this.groups.some((existing) => existing.id === g.id)) {
          this.groups.push({ ...g });
        }
      }
    }

    const created: StudioObject[] = [];
    for (const o of plan.objects) {
      const pos = this.sanitizeTuple(o.position, [0, 0, 0]);
      const newObj: StudioObject = {
        id: `${o.id || 'item'}_${Math.floor(Math.random() * 10000)}`,
        name: o.name,
        type: o.type,
        groupId: o.groupId,
        position: [pos[0] + offsetX, pos[1], pos[2] + offsetZ],
        rotation: this.sanitizeTuple(o.rotation, [0, 0, 0]),
        scale: this.sanitizeTuple(o.scale, [1, 1, 1]),
        params: o.params || {},
        material: o.material || 'stone',
        color: o.color || '#94a3b8',
        visible: true,
        locked: false,
        script: o.script,
        scriptEnabled: o.scriptEnabled !== false,
      };
      this.objects.push(newObj);
      this.syncObjectToScene(newObj);
      created.push(newObj);
    }

    if (created.length > 0) {
      this.selectedObjectIds = new Set(created.map((c) => c.id));
      this.updateSelectionOutline();
      this.updateGizmoVisibility();
      this.callbacks.onSelectionChange(Array.from(this.selectedObjectIds));
      this.focusOnSelected();
    }

    this.recordHistory(`Inserir: ${plan.title}`);
    this.callbacks.onObjectsChange(this.objects, this.groups);
    return created;
  }

  public previewAIPlan(plan: AIConstructionPlan) {
    this.previewRoot.clear();
    this.activeAIPlan = plan;
    this.isPreviewingAI = true;

    for (const o of plan.objects) {
      const group = ParametricGeometryBuilder.buildObjectGroup(
        o.type,
        o.params || {},
        o.material || 'stone',
        o.color || '#94a3b8'
      );
      const pos = this.sanitizeTuple(o.position, [0, 0, 0]);
      const rot = this.sanitizeTuple(o.rotation, [0, 0, 0]);
      const scl = this.sanitizeTuple(o.scale, [1, 1, 1]);
      group.position.set(pos[0], pos[1], pos[2]);
      group.rotation.set(rot[0], rot[1], rot[2]);
      group.scale.set(scl[0], scl[1], scl[2]);

      group.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.transparent = true;
              m.opacity = 0.65;
            }
          });
        }
      });
      this.previewRoot.add(group);
    }
  }

  public confirmAIPreview(): StudioObject[] {
    if (!this.activeAIPlan) return [];
    const plan = this.activeAIPlan;
    this.previewRoot.clear();
    this.isPreviewingAI = false;
    this.activeAIPlan = null;
    return this.insertPlan(plan);
  }

  public cancelAIPreview() {
    this.activeAIPlan = null;
    this.isPreviewingAI = false;
    this.previewRoot.clear();
  }

  // --- UNDO / REDO ---
  private recordHistory(description: string) {
    if (this.historyIndex < this.historyStack.length - 1) {
      this.historyStack = this.historyStack.slice(0, this.historyIndex + 1);
    }

    const step: StudioHistoryStep = {
      description,
      objects: JSON.parse(JSON.stringify(this.objects)),
      groups: JSON.parse(JSON.stringify(this.groups)),
      selectedIds: Array.from(this.selectedObjectIds),
      terrainData: JSON.parse(JSON.stringify(this.terrainData)),
    };

    this.historyStack.push(step);
    if (this.historyStack.length > this.maxHistory) {
      this.historyStack.shift();
    } else {
      this.historyIndex++;
    }

    this.callbacks.onHistoryChange(this.historyIndex > 0, false);
  }

  public undo() {
    if (this.historyIndex <= 0) return;
    this.historyIndex--;
    const step = this.historyStack[this.historyIndex];
    this.objects = JSON.parse(JSON.stringify(step.objects));
    this.groups = JSON.parse(JSON.stringify(step.groups));
    this.selectedObjectIds = new Set(step.selectedIds);
    if (step.terrainData) {
      this.terrainData = JSON.parse(JSON.stringify(step.terrainData));
      this.rebuildTerrain();
      this.callbacks.onTerrainChange?.(this.terrainData);
    }
    this.rebuildAll();
    this.callbacks.onObjectsChange(this.objects, this.groups);
    this.callbacks.onSelectionChange(Array.from(this.selectedObjectIds));
    this.callbacks.onHistoryChange(this.historyIndex > 0, this.historyIndex < this.historyStack.length - 1);
  }

  public redo() {
    if (this.historyIndex >= this.historyStack.length - 1) return;
    this.historyIndex++;
    const step = this.historyStack[this.historyIndex];
    this.objects = JSON.parse(JSON.stringify(step.objects));
    this.groups = JSON.parse(JSON.stringify(step.groups));
    this.selectedObjectIds = new Set(step.selectedIds);
    if (step.terrainData) {
      this.terrainData = JSON.parse(JSON.stringify(step.terrainData));
      this.rebuildTerrain();
      this.callbacks.onTerrainChange?.(this.terrainData);
    }
    this.rebuildAll();
    this.callbacks.onObjectsChange(this.objects, this.groups);
    this.callbacks.onSelectionChange(Array.from(this.selectedObjectIds));
    this.callbacks.onHistoryChange(this.historyIndex > 0, this.historyIndex < this.historyStack.length - 1);
  }

  // =========================================================================
  // INTERACTIVE CLICK-AND-DRAG, TERRAIN SCULPTING & CAMERA EVENTS
  // =========================================================================
  private bindEvents() {
    const el = this.container;
    el.addEventListener('contextmenu', this.boundContextMenu);
    el.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    el.addEventListener('wheel', this.boundWheel, { passive: false });
  }

  private onContainerPointerDown(e: PointerEvent) {
    this.isPointerDown = true;
    this.pointerButton = e.button;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    if (e.button === 0 && !e.altKey) {
      if (this.isTerrainEditMode) {
        this.isSculptingTerrain = true;
        this.sculptTerrainAtPointer(e);
      } else {
        this.handlePointerDownSelectionOrGizmo(e);
      }
    }
  }

  private onContainerWheel(e: WheelEvent) {
    e.preventDefault();
    const zoomDelta = e.deltaY * 0.04;
    this.cameraSpherical.radius = Math.max(3, Math.min(180, this.cameraSpherical.radius + zoomDelta));
    if (this.projectionMode === 'orthographic') {
      this.setProjectionMode('orthographic');
    } else {
      this.updateCameraTransform();
    }
  }

  private sculptTerrainAtPointer(e: MouseEvent) {
    const mouse = this.getNormalizedMouse(e);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);

    const hits = raycaster.intersectObjects(this.terrainRoot.children, true);
    if (hits.length > 0) {
      const pt = hits[0].point;
      this.terrainData = applyTerrainBrush(
        this.terrainData,
        pt.x,
        pt.z,
        this.terrainBrushMode,
        this.terrainBrushBiome,
        this.terrainBrushRadius,
        this.terrainBrushStrength
      );
      this.rebuildTerrain();
      this.callbacks.onTerrainChange?.(this.terrainData);
    } else {
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const pt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, pt)) {
        this.terrainData = applyTerrainBrush(
          this.terrainData,
          pt.x,
          pt.z,
          this.terrainBrushMode,
          this.terrainBrushBiome,
          this.terrainBrushRadius,
          this.terrainBrushStrength
        );
        this.rebuildTerrain();
        this.callbacks.onTerrainChange?.(this.terrainData);
      }
    }
  }

  private getNormalizedMouse(e: MouseEvent): THREE.Vector2 {
    const rect = this.container.getBoundingClientRect();
    return new THREE.Vector2(
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
  }

  private handlePointerDownSelectionOrGizmo(e: MouseEvent) {
    const mouse = this.getNormalizedMouse(e);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);

    if (this.gizmoRoot.visible) {
      const gizmoHits = raycaster.intersectObjects(this.gizmoHandles, true);
      if (gizmoHits.length > 0) {
        const hitHandle = gizmoHits[0].object;
        const gizmoType = hitHandle.userData?.gizmoType;
        if (gizmoType) {
          this.startGizmoDrag(gizmoType, raycaster);
          return;
        }
      }
    }

    const objHits = raycaster.intersectObjects(this.studioRoot.children, true);
    if (objHits.length > 0) {
      let hit: THREE.Object3D | null = objHits[0].object;
      while (hit && hit !== this.studioRoot) {
        if (hit.userData && hit.userData.studioObjectId) {
          const clickedId = hit.userData.studioObjectId as string;
          const now = Date.now();
          const isDoubleClick = now - this.lastClickTime < 350 && this.lastClickedId === clickedId;
          this.lastClickTime = now;
          this.lastClickedId = clickedId;

          const clickedObj = this.objects.find((o) => o.id === clickedId);
          if (isDoubleClick && clickedObj?.type === 'door') {
            this.toggleDoorObject(clickedId);
            return;
          }

          const isAlreadySelected = this.selectedObjectIds.has(clickedId);
          if (e.ctrlKey || e.metaKey || e.shiftKey) {
            this.selectObject(clickedId, true);
          } else if (!isAlreadySelected) {
            this.selectObject(clickedId, false);
          }

          if (!clickedObj?.locked && this.currentTool !== 'select') {
            this.startGizmoDrag('mesh_drag', raycaster);
          }
          return;
        }
        hit = hit.parent;
      }
    }
  }

  private startGizmoDrag(gizmoType: string, raycaster: THREE.Raycaster) {
    this.isDraggingGizmo = true;
    this.activeGizmoType = gizmoType;
    this.dragStartCentroid.copy(this.gizmoCentroid);

    this.dragInitialObjectsState.clear();
    this.selectedObjectIds.forEach((id) => {
      const obj = this.objects.find((o) => o.id === id);
      if (obj && !obj.locked) {
        this.dragInitialObjectsState.set(id, {
          pos: new THREE.Vector3(...obj.position),
          rot: new THREE.Euler(...obj.rotation),
          scale: new THREE.Vector3(...obj.scale),
        });
      }
    });

    if (gizmoType === 'move_y' || gizmoType === 'scale_y') {
      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 0.001) camDir.set(0, 0, 1);
      camDir.normalize();
      this.dragPlane.setFromNormalAndCoplanarPoint(camDir, this.gizmoCentroid);
    } else {
      this.dragPlane.set(new THREE.Vector3(0, 1, 0), -this.gizmoCentroid.y);
    }

    raycaster.ray.intersectPlane(this.dragPlane, this.dragPlaneIntersectionStart);
  }

  private handlePointerMove(e: MouseEvent) {
    if (!this.isPointerDown) return;

    const dx = e.clientX - this.lastPointerPos.x;
    const dy = e.clientY - this.lastPointerPos.y;
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    if (this.isSculptingTerrain && this.isTerrainEditMode) {
      this.sculptTerrainAtPointer(e);
      return;
    }

    if (this.isDraggingGizmo && this.activeGizmoType) {
      const mouse = this.getNormalizedMouse(e);
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, this.camera);

      const currentIntersect = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(this.dragPlane, currentIntersect)) {
        const rawDelta = currentIntersect.clone().sub(this.dragPlaneIntersectionStart);

        if (this.activeGizmoType.startsWith('move') || this.activeGizmoType === 'mesh_drag') {
          this.applyMoveTransform(rawDelta);
        } else if (this.activeGizmoType.startsWith('rotate')) {
          this.applyRotateTransform(currentIntersect);
        } else if (this.activeGizmoType.startsWith('scale')) {
          this.applyScaleTransform(currentIntersect);
        }
      }
      return;
    }

    if (this.pointerButton === 2 || (this.pointerButton === 0 && e.altKey)) {
      this.cameraSpherical.theta -= dx * 0.008;
      this.cameraSpherical.phi = Math.max(
        0.05,
        Math.min(Math.PI - 0.05, this.cameraSpherical.phi - dy * 0.008)
      );
      this.currentViewAngle = 'free';
      this.updateCameraTransform();
      return;
    }

    if (this.pointerButton === 1 || (this.pointerButton === 0 && e.shiftKey)) {
      const panSpeed = (this.cameraSpherical.radius / 750) * 1.4;
      const forward = new THREE.Vector3()
        .subVectors(this.cameraTarget, this.camera.position)
        .setY(0)
        .normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      this.cameraTarget.addScaledVector(right, -dx * panSpeed);
      this.cameraTarget.addScaledVector(forward, dy * panSpeed);
      this.updateCameraTransform();
      return;
    }

    if (this.pointerButton === 0 && !this.isDraggingGizmo) {
      const dragDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dragDist > 5) {
        this.cameraSpherical.theta -= dx * 0.008;
        this.cameraSpherical.phi = Math.max(
          0.05,
          Math.min(Math.PI - 0.05, this.cameraSpherical.phi - dy * 0.008)
        );
        this.currentViewAngle = 'free';
        this.updateCameraTransform();
      }
    }
  }

  private applyMoveTransform(rawDelta: THREE.Vector3) {
    const delta = new THREE.Vector3();

    switch (this.activeGizmoType) {
      case 'move_x':
        delta.x = this.snapValue(rawDelta.x);
        break;
      case 'move_y':
        delta.y = this.snapValue(rawDelta.y);
        break;
      case 'move_z':
        delta.z = this.snapValue(rawDelta.z);
        break;
      case 'move_xz':
      case 'mesh_drag':
      default:
        delta.x = this.snapValue(rawDelta.x);
        delta.z = this.snapValue(rawDelta.z);
        break;
    }

    this.selectedObjectIds.forEach((id) => {
      const initial = this.dragInitialObjectsState.get(id);
      const obj = this.objects.find((o) => o.id === id);
      if (initial && obj && !obj.locked) {
        obj.position = [
          initial.pos.x + delta.x,
          initial.pos.y + delta.y,
          initial.pos.z + delta.z,
        ];
        this.syncObjectToScene(obj);
      }
    });

    this.updateSelectionOutline();
    this.updateGizmoCentroid();

    this.callbacks.onTransformMeasurement?.({
      tool: 'move',
      activeHandle: this.activeGizmoType || 'move',
      delta: [delta.x, delta.y, delta.z],
      currentValues: [
        this.dragStartCentroid.x + delta.x,
        this.dragStartCentroid.y + delta.y,
        this.dragStartCentroid.z + delta.z,
      ],
      unit: 'm',
    });
  }

  private applyRotateTransform(currentIntersect: THREE.Vector3) {
    const vStart = new THREE.Vector3().subVectors(this.dragPlaneIntersectionStart, this.dragStartCentroid);
    const vCurrent = new THREE.Vector3().subVectors(currentIntersect, this.dragStartCentroid);

    let angle = 0;
    if (this.activeGizmoType === 'rotate_y') {
      angle = Math.atan2(vCurrent.x, vCurrent.z) - Math.atan2(vStart.x, vStart.z);
    } else if (this.activeGizmoType === 'rotate_x') {
      angle = Math.atan2(vCurrent.y, vCurrent.z) - Math.atan2(vStart.y, vStart.z);
    } else if (this.activeGizmoType === 'rotate_z') {
      angle = Math.atan2(vCurrent.y, vCurrent.x) - Math.atan2(vStart.y, vStart.x);
    }

    angle = this.snapAngle(angle);

    this.selectedObjectIds.forEach((id) => {
      const initial = this.dragInitialObjectsState.get(id);
      const obj = this.objects.find((o) => o.id === id);
      if (initial && obj && !obj.locked) {
        if (this.activeGizmoType === 'rotate_y') {
          obj.rotation = [initial.rot.x, initial.rot.y + angle, initial.rot.z];
        } else if (this.activeGizmoType === 'rotate_x') {
          obj.rotation = [initial.rot.x + angle, initial.rot.y, initial.rot.z];
        } else if (this.activeGizmoType === 'rotate_z') {
          obj.rotation = [initial.rot.x, initial.rot.y, initial.rot.z + angle];
        }
        this.syncObjectToScene(obj);
      }
    });

    this.updateSelectionOutline();

    const deg = Math.round((angle * 180) / Math.PI);
    this.callbacks.onTransformMeasurement?.({
      tool: 'rotate',
      activeHandle: this.activeGizmoType || 'rotate',
      delta: [0, angle, 0],
      currentValues: [0, deg, 0],
      unit: '°',
    });
  }

  private applyScaleTransform(currentIntersect: THREE.Vector3) {
    const distStart = this.dragPlaneIntersectionStart.distanceTo(this.dragStartCentroid);
    const distCurrent = currentIntersect.distanceTo(this.dragStartCentroid);
    let scaleRatio = Math.max(0.1, distCurrent / Math.max(0.1, distStart));
    scaleRatio = Math.round(scaleRatio * 10) / 10;

    this.selectedObjectIds.forEach((id) => {
      const initial = this.dragInitialObjectsState.get(id);
      const obj = this.objects.find((o) => o.id === id);
      if (initial && obj && !obj.locked) {
        if (this.activeGizmoType === 'scale_x') {
          obj.scale = [initial.scale.x * scaleRatio, initial.scale.y, initial.scale.z];
        } else if (this.activeGizmoType === 'scale_y') {
          obj.scale = [initial.scale.x, initial.scale.y * scaleRatio, initial.scale.z];
        } else if (this.activeGizmoType === 'scale_z') {
          obj.scale = [initial.scale.x, initial.scale.y, initial.scale.z * scaleRatio];
        } else {
          obj.scale = [
            initial.scale.x * scaleRatio,
            initial.scale.y * scaleRatio,
            initial.scale.z * scaleRatio,
          ];
        }
        this.syncObjectToScene(obj);
      }
    });

    this.updateSelectionOutline();
    this.updateGizmoCentroid();

    this.callbacks.onTransformMeasurement?.({
      tool: 'scale',
      activeHandle: this.activeGizmoType || 'scale',
      delta: [scaleRatio, scaleRatio, scaleRatio],
      currentValues: [scaleRatio, scaleRatio, scaleRatio],
      unit: 'x',
    });
  }

  private handlePointerUp() {
    this.isPointerDown = false;

    if (this.isSculptingTerrain) {
      this.isSculptingTerrain = false;
      this.recordHistory('Editar Terreno');
      return;
    }

    if (this.isDraggingGizmo) {
      this.isDraggingGizmo = false;
      this.activeGizmoType = null;
      this.callbacks.onTransformMeasurement?.(null);
      this.recordHistory(`Transformar ${this.selectedObjectIds.size} objetos`);
      this.callbacks.onObjectsChange(this.objects, this.groups);
      return;
    }

    const dragDist = Math.hypot(
      this.lastPointerPos.x - this.pointerDownPos.x,
      this.lastPointerPos.y - this.pointerDownPos.y
    );
    if (dragDist < 4 && this.pointerButton === 0 && !this.isTerrainEditMode) {
      const mouse = this.getNormalizedMouse({
        clientX: this.lastPointerPos.x,
        clientY: this.lastPointerPos.y,
      } as MouseEvent);
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, this.camera);
      const hits = raycaster.intersectObjects(this.studioRoot.children, true);
      if (hits.length === 0) {
        this.clearSelection();
      }
    }
  }

  public dispose() {
    const el = this.container;
    el.removeEventListener('contextmenu', this.boundContextMenu);
    el.removeEventListener('pointerdown', this.boundPointerDown);
    el.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);

    this.studioRoot.traverse((c) => {
      if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
    });
    this.terrainRoot.traverse((c) => {
      if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose();
    });

    this.scene.remove(this.studioRoot);
    this.scene.remove(this.previewRoot);
    this.scene.remove(this.helperRoot);
    this.scene.remove(this.terrainRoot);
    this.studioRoot.clear();
    this.previewRoot.clear();
    this.helperRoot.clear();
    this.terrainRoot.clear();
    this.objectMeshes.clear();
  }
}
