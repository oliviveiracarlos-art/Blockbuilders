import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  FolderPlus,
  Grid,
  Hammer,
  Layers,
  Lock,
  Maximize2,
  Mountain,
  MousePointer,
  Move,
  Package,
  Play,
  Plus,
  Redo,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Sliders,
  Sofa,
  Sparkles,
  Trash2,
  Undo,
  Unlock,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { GameCoverVideoModal } from './GameCoverVideoModal';
import { BlockBuilders3DCalendar } from '../ui/BlockBuilders3DCalendar';
import { BlockBuilders3DClock } from '../ui/BlockBuilders3DClock';
import {
  OfficialCreatorSeal,
  isVerifiedOfficialCreator,
} from '../ui/OfficialBrandAssets';
import { soundEngine } from '../../audio/SoundEffects';
import { StudioSceneManager } from '../../engine/studio/StudioSceneManager';
import { AIConstructionService } from '../../services/aiConstructionService';
import { ProceduralArchitect } from '../../services/proceduralArchitect';
import {
  AIConstructionPlan,
  CameraProjectionMode,
  CarVariant,
  FurnitureKind,
  ParametricParams,
  ParametricType,
  RoofStyle,
  StudioGroup,
  StudioMaterialType,
  StudioObject,
  StudioProject,
  StudioTerrainData,
  TerrainBiome,
  TerrainToolMode,
  TowerStyle,
  TransformMeasurement,
  TransformTool,
  ViewAngle,
} from '../../types/studio';
import { createDefaultTerrain } from '../../engine/studio/StudioTerrainBuilder';

interface StudioErrorBoundaryProps {
  children: ReactNode;
  onExit: () => void;
}

interface StudioErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class StudioErrorBoundary extends Component<StudioErrorBoundaryProps, StudioErrorBoundaryState> {
  public state: StudioErrorBoundaryState = { hasError: false, errorMessage: '' };

  public static getDerivedStateFromError(error: Error): StudioErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao carregar o BLOCKBUILDERS Studio.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BLOCKBUILDERS Studio ErrorBoundary:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-[70] bg-slate-950 text-white flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-slate-900 border border-red-500/50 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <AlertTriangle className="w-7 h-7 shrink-0" />
              <div>
                <h2 className="text-base font-black text-white">Falha no BLOCKBUILDERS Studio</h2>
                <p className="text-xs text-slate-400">O modo de edição encontrou um erro e foi isolado com segurança.</p>
              </div>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-red-300 break-words">
              {this.state.errorMessage}
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold cursor-pointer transition"
              >
                Tentar Novamente
              </button>
              <button
                onClick={this.props.onExit}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold cursor-pointer transition"
              >
                Voltar ao Menu
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface BlockBuilderStudioProps {
  onExit: () => void;
  onPlaytest: (project: StudioProject) => void;
  authorName?: string;
}

const STORAGE_PREFIX = 'blockbuilder_studio_';

const FURNITURE_CATALOG: { kind: FurnitureKind; label: string; icon: string; type: 'furniture' | 'appliance'; mat: StudioMaterialType; color: string }[] = [
  { kind: 'sofa', label: 'Sofá', icon: '🛋️', type: 'furniture', mat: 'wood', color: '#2563eb' },
  { kind: 'bed', label: 'Cama Casal', icon: '🛏️', type: 'furniture', mat: 'wood', color: '#38bdf8' },
  { kind: 'table', label: 'Mesa', icon: '🪑', type: 'furniture', mat: 'wood', color: '#92400e' },
  { kind: 'chair', label: 'Cadeira', icon: '💺', type: 'furniture', mat: 'wood', color: '#b45309' },
  { kind: 'desk', label: 'Escrivaninha', icon: '🖥️', type: 'furniture', mat: 'wood', color: '#78350f' },
  { kind: 'computer', label: 'PC Gamer', icon: '💻', type: 'furniture', mat: 'metal', color: '#1e293b' },
  { kind: 'tv', label: 'Smart TV', icon: '📺', type: 'appliance', mat: 'metal', color: '#0f172a' },
  { kind: 'fridge', label: 'Geladeira', icon: '🧊', type: 'appliance', mat: 'metal', color: '#e2e8f0' },
  { kind: 'stove', label: 'Fogão', icon: '🍳', type: 'appliance', mat: 'metal', color: '#cbd5e1' },
  { kind: 'bookshelf', label: 'Estante', icon: '📚', type: 'furniture', mat: 'wood', color: '#78350f' },
  { kind: 'counter', label: 'Balcão', icon: '🏪', type: 'furniture', mat: 'marble', color: '#0284c7' },
  { kind: 'lamp', label: 'Luminária', icon: '💡', type: 'furniture', mat: 'metal', color: '#facc15' },
  { kind: 'locker', label: 'Armário', icon: '🗄️', type: 'furniture', mat: 'metal', color: '#475569' },
  { kind: 'cell_bars', label: 'Grade Cela', icon: '⛓️', type: 'furniture', mat: 'metal', color: '#334155' },
  { kind: 'machinery', label: 'Máquina Ind.', icon: '⚙️', type: 'appliance', mat: 'metal', color: '#f59e0b' },
  { kind: 'hydrant', label: 'Hidrante', icon: '🧯', type: 'furniture', mat: 'metal', color: '#dc2626' },
];

const VEHICLE_CATALOG: { variant: CarVariant; label: string; icon: string; color: string; desc: string }[] = [
  { variant: 'sedan', label: 'Sedan Urbano', icon: '🚗', color: '#2563eb', desc: 'Com painel, volante e bancos' },
  { variant: 'police', label: 'Viatura Polícia', icon: '🚓', color: '#0f172a', desc: 'Giroflex azul/vermelho funcional' },
  { variant: 'firetruck', label: 'Caminhão Bombeiro', icon: '🚒', color: '#dc2626', desc: 'Com escada superior e sirene' },
  { variant: 'sport', label: 'Esportivo Turbo', icon: '🏎️', color: '#f97316', desc: 'Aerofólio traseiro + alta velocidade' },
  { variant: 'suv', label: 'SUV 4x4', icon: '🚙', color: '#16a34a', desc: 'Cabine ampla para cidade e trilha' },
  { variant: 'buggy', label: 'Buggy Offroad', icon: '🛻', color: '#ef4444', desc: 'Chassi aberto com santantônio' },
];

const SCRIPT_TEMPLATES = [
  { label: 'Abrir/Fechar Porta [E]', code: 'onInteract: toggleDoor()' },
  { label: 'Girar Contínuo', code: 'onTick: rotateY(1.5)' },
  { label: 'Flutuar Suave', code: 'onTick: floatY(1.0, 1.8)' },
  { label: 'Pulso Neon', code: 'onTick: pulseGlow()' },
  { label: 'Trampolim (Pulo)', code: 'onTouch: bounce(28)' },
  { label: 'Bloco de Dano', code: 'onTouch: damage(25)' },
  { label: 'Área de Cura', code: 'onTouch: heal(35)' },
  { label: 'Teleporte Centro', code: 'onTouch: teleport(0, 4, 0)' },
  { label: 'Mensagem no Chat', code: 'onTouch: message("Bem-vindo ao meu mundo!")' },
];

const StudioInner: React.FC<BlockBuilderStudioProps> = ({
  onExit,
  onPlaytest,
  authorName = 'Criador BLOCKBUILDERS',
}) => {
  const isOfficialCreator = isVerifiedOfficialCreator(authorName);
  const mountRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<StudioSceneManager | null>(null);

  // Studio Data State
  const [projectId, setProjectId] = useState(() => `proj_${Date.now()}`);
  const [projectName, setProjectName] = useState('Meu Mundo BLOCKBUILDERS');
  const [objects, setObjects] = useState<StudioObject[]>([]);
  const [groups, setGroups] = useState<StudioGroup[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // WebGL Status
  const [webglError, setWebglError] = useState<string | null>(null);
  const [webglKey, setWebglKey] = useState(0);

  // Workspace Settings
  const [activeTool, setActiveTool] = useState<TransformTool>('move');
  const [gridSnap, setGridSnap] = useState(1.0);
  const [angleSnap, setAngleSnap] = useState(45);
  const [projection, setProjection] = useState<CameraProjectionMode>('perspective');
  const [viewAngle, setViewAngle] = useState<ViewAngle>('free');
  const [activeMeasurement, setActiveMeasurement] = useState<TransformMeasurement | null>(null);

  // Responsive Sidebars
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  // UI Tabs & Modals
  const [activeTab, setActiveTab] = useState<'tools' | 'library' | 'terrain' | 'scripts'>('tools');
  const [toolSubGroup, setToolSubGroup] = useState<'arch' | 'furniture' | 'vehicles'>('arch');
  const [selectedToolType, setSelectedToolType] = useState<ParametricType>('wall');
  const [searchHierarchy, setSearchHierarchy] = useState('');
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiIncludeFurniture, setAiIncludeFurniture] = useState(true);
  const [aiIncludeVehicle, setAiIncludeVehicle] = useState(true);
  const [aiMode, setAiMode] = useState<'auto' | 'building' | 'furniture' | 'vehicle'>('auto');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [activeAiPlan, setActiveAiPlan] = useState<AIConstructionPlan | null>(null);
  const [aiFeedbackMessage, setAiFeedbackMessage] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);
  const [savedProjects, setSavedProjects] = useState<StudioProject[]>([]);

  // Terrain State
  const [terrainData, setTerrainData] = useState<StudioTerrainData>(() => createDefaultTerrain('flat'));
  const [isTerrainEditMode, setIsTerrainEditMode] = useState(false);
  const [terrainBrushMode, setTerrainBrushMode] = useState<TerrainToolMode>('raise');
  const [terrainBrushBiome, setTerrainBrushBiome] = useState<TerrainBiome>('grass');
  const [terrainBrushRadius, setTerrainBrushRadius] = useState(8);
  const [terrainBrushStrength, setTerrainBrushStrength] = useState(1.0);

  // Script Editor Draft
  const [scriptDraft, setScriptDraft] = useState('');

  // Construction Defaults
  const [newWallParams, setNewWallParams] = useState({
    length: 12,
    height: 5,
    thickness: 0.7,
    hasDoorway: false,
    hasWindow: false,
  });
  const [newFloorParams, setNewFloorParams] = useState({ length: 16, width: 16, thickness: 0.4 });
  const [newRoofParams, setNewRoofParams] = useState<{
    roofType: RoofStyle;
    length: number;
    width: number;
    height: number;
  }>({ roofType: 'gable', length: 14, width: 10, height: 3.5 });
  const [newStairsParams, setNewStairsParams] = useState({
    height: 4.5,
    width: 3.0,
    stepCount: 9,
    hasRailings: true,
  });
  const [newTowerParams, setNewTowerParams] = useState<{
    towerType: TowerStyle;
    height: number;
    radius: number;
    hasBattlements: boolean;
    hasRoof: boolean;
  }>({ towerType: 'round', height: 12, radius: 2.8, hasBattlements: true, hasRoof: true });
  const [newDoorParams, setNewDoorParams] = useState<{
    width: number;
    height: number;
    doorStyle: 'wood' | 'glass' | 'garage' | 'gate' | 'cell';
  }>({ width: 2.4, height: 3.4, doorStyle: 'wood' });
  const [selectedFurnitureKind, setSelectedFurnitureKind] = useState<FurnitureKind>('sofa');
  const [selectedVehicleVariant, setSelectedVehicleVariant] = useState<CarVariant>('sedan');
  const [selectedMaterial, setSelectedMaterial] = useState<StudioMaterialType>('stone');
  const [selectedColor, setSelectedColor] = useState('#94a3b8');

  const selectedObject = useMemo(
    () => objects.find((o) => selectedIds.includes(o.id)),
    [objects, selectedIds]
  );

  // Keep script draft synced with selected object
  useEffect(() => {
    setScriptDraft(selectedObject?.script || '');
  }, [selectedObject?.id, selectedObject?.script]);

  // Sync terrain sculpting flags into manager
  useEffect(() => {
    const m = managerRef.current;
    if (!m) return;
    m.isTerrainEditMode = isTerrainEditMode;
    m.terrainBrushMode = terrainBrushMode;
    m.terrainBrushBiome = terrainBrushBiome;
    m.terrainBrushRadius = terrainBrushRadius;
    m.terrainBrushStrength = terrainBrushStrength;
    m.setTransformTool(activeTool);
  }, [
    isTerrainEditMode,
    terrainBrushMode,
    terrainBrushBiome,
    terrainBrushRadius,
    terrainBrushStrength,
    activeTool,
  ]);

  // Initialize 3D Studio WebGL Engine safely
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglError(null);
    let animId = 0;
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let manager: StudioSceneManager | null = null;
    let resizeObserver: ResizeObserver | null = null;

    // Detect software WebGL safely
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setWebglError('Seu navegador não disponibilizou contexto WebGL 3D para o Studio.');
        return;
      }
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(rStr);
    } catch {
      // Ignore probe error and let renderer try
    }

    const width = Math.max(100, container.clientWidth || window.innerWidth || 800);
    const height = Math.max(100, container.clientHeight || window.innerHeight || 600);

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
      } catch (err2: any) {
        setWebglError(err2?.message || 'Não foi possível inicializar o renderizador 3D WebGL.');
        return;
      }
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(animId);
      setWebglError('O contexto gráfico WebGL foi perdido. Clique em "Reiniciar Viewport" abaixo.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      setWebglKey((k) => k + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1224);
    scene.fog = new THREE.FogExp2(0x0b1224, 0.0028);

    // Subtle Studio Environment Lighting
    if (!isSoftwareGl) {
      try {
        pmremGenerator = new THREE.PMREMGenerator(renderer);
        envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
      } catch {
        // Optional IBL; continue gracefully with standard lights
      }
    }

    const ambLight = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambLight);

    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.25);
    dirLight.position.set(42, 68, 36);
    if (!isSoftwareGl) {
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 1024;
      dirLight.shadow.mapSize.height = 1024;
      dirLight.shadow.camera.near = 5;
      dirLight.shadow.camera.far = 180;
      const d = 55;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0008;
    }
    scene.add(dirLight);

    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x1e293b, 0.55);
    scene.add(hemiLight);

    manager = new StudioSceneManager(container, scene, renderer, {
      onSelectionChange: (ids) => setSelectedIds(ids),
      onObjectsChange: (objs, grps) => {
        setObjects([...objs]);
        setGroups([...grps]);
      },
      onHistoryChange: (undoAvailable, redoAvailable) => {
        setCanUndo(undoAvailable);
        setCanRedo(redoAvailable);
      },
      onCameraChange: (proj, ang) => {
        setProjection(proj);
        setViewAngle(ang);
      },
      onTransformMeasurement: (meas) => setActiveMeasurement(meas),
      onTerrainChange: (t) => setTerrainData({ ...t }),
    });

    managerRef.current = manager;
    manager.setTransformTool('move');

    // Starter baseplate floor + spawn point
    manager.addObject({
      id: 'base_platform',
      name: 'Plataforma Inicial',
      type: 'floor',
      position: [0, -0.4, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      params: { length: 40, width: 40, thickness: 0.4 },
      material: 'grass',
      color: '#16a34a',
      visible: true,
      locked: false,
    });

    const animate = () => {
      if (disposed || !renderer || !manager) return;
      animId = requestAnimationFrame(animate);
      renderer.render(scene, manager.camera);
    };
    animate();

    const syncViewportSize = () => {
      if (!container || !renderer || !manager) return;
      const w = Math.max(100, container.clientWidth || 800);
      const h = Math.max(100, container.clientHeight || 600);
      const aspect = w / h;
      manager.perspectiveCamera.aspect = aspect;
      manager.perspectiveCamera.updateProjectionMatrix();
      if (manager.projectionMode === 'orthographic') {
        manager.setProjectionMode('orthographic');
      }
      renderer.setSize(w, h);
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncViewportSize());
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', syncViewportSize);

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!manager) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) manager.redo();
        else manager.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        manager.redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        manager.duplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        manager.groupSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        manager.deleteSelected();
      } else if (e.key.toLowerCase() === 'f') {
        manager.focusOnSelected();
      } else if (e.key === '1') {
        setActiveTool('select');
        setIsTerrainEditMode(false);
        manager.setTransformTool('select');
      } else if (e.key === '2') {
        setActiveTool('move');
        setIsTerrainEditMode(false);
        manager.setTransformTool('move');
      } else if (e.key === '3') {
        setActiveTool('rotate');
        setIsTerrainEditMode(false);
        manager.setTransformTool('rotate');
      } else if (e.key === '4') {
        setActiveTool('scale');
        setIsTerrainEditMode(false);
        manager.setTransformTool('scale');
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncViewportSize);
      window.removeEventListener('keydown', handleKeyDown);
      renderer?.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer?.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      manager?.dispose();
      envRT?.dispose();
      pmremGenerator?.dispose();
      renderer?.dispose();
      if (renderer && renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      managerRef.current = null;
    };
  }, [webglKey]);

  // --- OBJECT CREATION ---
  const handleCreateParametricObject = (type: ParametricType) => {
    const manager = managerRef.current;
    if (!manager) return;

    let params: ParametricParams = {};
    let defaultName = 'Objeto';
    let mat = selectedMaterial;
    let col = selectedColor;
    let script: string | undefined;

    switch (type) {
      case 'wall':
        params = { ...newWallParams };
        defaultName = newWallParams.hasDoorway
          ? 'Parede com Porta'
          : newWallParams.hasWindow
          ? 'Parede com Janela'
          : 'Parede';
        break;
      case 'floor':
        params = { ...newFloorParams };
        defaultName = 'Piso Estrutural';
        break;
      case 'roof':
        params = { ...newRoofParams };
        defaultName = `Telhado ${newRoofParams.roofType}`;
        break;
      case 'stairs':
        params = { ...newStairsParams };
        defaultName = 'Escada';
        break;
      case 'tower':
        params = { ...newTowerParams };
        defaultName = `Torre ${newTowerParams.towerType}`;
        break;
      case 'pillar':
        params = { pillarType: 'round', height: 6, radius: 0.5, hasCapital: true };
        defaultName = 'Coluna';
        break;
      case 'bridge':
        params = { length: 12, width: 3.5, hasRailings: true };
        defaultName = 'Ponte';
        break;
      case 'fence':
        params = { length: 8, height: 1.4, postCount: 5 };
        defaultName = 'Cerca';
        break;
      case 'door':
        params = {
          width: newDoorParams.width,
          height: newDoorParams.height,
          frameThickness: 0.16,
          doorStyle: newDoorParams.doorStyle,
          isOpen: false,
        };
        defaultName =
          newDoorParams.doorStyle === 'garage'
            ? 'Portão de Garagem'
            : newDoorParams.doorStyle === 'cell'
            ? 'Portão de Cela'
            : newDoorParams.doorStyle === 'glass'
            ? 'Porta de Vidro'
            : 'Porta Funcional';
        mat = newDoorParams.doorStyle === 'glass' ? 'glass' : newDoorParams.doorStyle === 'garage' || newDoorParams.doorStyle === 'cell' ? 'metal' : 'wood';
        col = newDoorParams.doorStyle === 'wood' ? '#78350f' : newDoorParams.doorStyle === 'glass' ? '#38bdf8' : '#e2e8f0';
        script = 'onInteract: toggleDoor()';
        break;
      case 'window':
        params = { width: 2.0, height: 1.8, frameThickness: 0.12 };
        defaultName = 'Janela de Vidro';
        mat = 'glass';
        col = '#7dd3fc';
        break;
      case 'light':
        params = { range: 18 };
        defaultName = 'Luz Ambiente';
        mat = 'neon';
        col = '#fef08a';
        break;
      case 'spawn':
        params = {};
        defaultName = 'Ponto de Spawn';
        mat = 'neon';
        col = '#38bdf8';
        break;
      case 'furniture':
      case 'appliance': {
        const spec = FURNITURE_CATALOG.find((f) => f.kind === selectedFurnitureKind) || FURNITURE_CATALOG[0];
        params = { kind: spec.kind, accentColor: spec.color };
        defaultName = spec.label;
        mat = spec.mat;
        col = spec.color;
        break;
      }
      case 'vehicle': {
        const vSpec = VEHICLE_CATALOG.find((v) => v.variant === selectedVehicleVariant) || VEHICLE_CATALOG[0];
        params = {
          variant: vSpec.variant,
          hasSiren: vSpec.variant === 'police' || vSpec.variant === 'firetruck',
          hasLadder: vSpec.variant === 'firetruck',
        };
        defaultName = `${vSpec.label} (Dirigível)`;
        mat = 'metal';
        col = vSpec.color;
        break;
      }
      case 'block':
      default:
        params = { sizeX: 2, sizeY: 2, sizeZ: 2 };
        defaultName = 'Bloco';
        break;
    }

    const newObj: StudioObject = {
      id: `obj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: defaultName,
      type,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      params,
      material: mat,
      color: col,
      visible: true,
      locked: false,
      script,
      scriptEnabled: Boolean(script),
    };

    setIsTerrainEditMode(false);
    manager.addObject(newObj);
    soundEngine.playPlaceBlock();
  };

  const handleInsertQuickFurniture = (item: (typeof FURNITURE_CATALOG)[number]) => {
    const manager = managerRef.current;
    if (!manager) return;
    setSelectedFurnitureKind(item.kind);
    const offset = (objects.length % 5) * 1.5 - 3;
    const obj: StudioObject = {
      id: `furn_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      name: item.label,
      type: item.type,
      position: [offset, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      params: { kind: item.kind, accentColor: item.color },
      material: item.mat,
      color: item.color,
      visible: true,
      locked: false,
    };
    setIsTerrainEditMode(false);
    manager.addObject(obj);
    soundEngine.playPlaceBlock();
  };

  const handleInsertQuickVehicle = (v: (typeof VEHICLE_CATALOG)[number]) => {
    const manager = managerRef.current;
    if (!manager) return;
    setSelectedVehicleVariant(v.variant);
    const obj: StudioObject = {
      id: `veh_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      name: `${v.label} (Dirigível)`,
      type: 'vehicle',
      position: [0, 0, 6],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      params: {
        variant: v.variant,
        hasSiren: v.variant === 'police' || v.variant === 'firetruck',
        hasLadder: v.variant === 'firetruck',
      },
      material: 'metal',
      color: v.color,
      visible: true,
      locked: false,
    };
    setIsTerrainEditMode(false);
    manager.addObject(obj);
    soundEngine.playCoin();
  };

  // --- LIBRARY PRESET INSERTION ---
  const handleInsertLibraryPlan = (plan: AIConstructionPlan) => {
    if (!managerRef.current) return;
    setIsTerrainEditMode(false);
    const offset = objects.length > 1 ? 26 : 0;
    managerRef.current.insertPlan(plan, offset, 0);
    soundEngine.playCoin();
    setSaveStatus(`"${plan.title}" adicionado à cena!`);
    setTimeout(() => setSaveStatus(null), 2800);
  };

  // --- AI GENERATION ---
  const handleGenerateAI = async (customPrompt?: string) => {
    const promptToUse = (customPrompt ?? aiPrompt).trim();
    if (!promptToUse) return;

    setIsGeneratingAi(true);
    setAiFeedbackMessage(null);

    try {
      const plan = await AIConstructionService.generateConstruction(promptToUse, {
        includeFurniture: aiIncludeFurniture,
        includeVehicle: aiIncludeVehicle,
        mode: aiMode,
      });
      setActiveAiPlan(plan);
      managerRef.current?.previewAIPlan(plan);
      soundEngine.playCoin();
    } catch (err) {
      console.error('AI generation error:', err);
      setAiFeedbackMessage('Não foi possível gerar com a nuvem; tente novamente.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleCommitAI = () => {
    if (!managerRef.current || !activeAiPlan) return;
    setIsTerrainEditMode(false);
    managerRef.current.confirmAIPreview();
    setActiveAiPlan(null);
    setIsAiModalOpen(false);
    soundEngine.playCoin();
  };

  const handleCancelAI = () => {
    managerRef.current?.cancelAIPreview();
    setActiveAiPlan(null);
  };

  // --- PROJECTS SAVE / LOAD ---
  const refreshSavedProjects = () => {
    const list: StudioProject[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw) as StudioProject;
            if (parsed && Array.isArray(parsed.objects)) {
              list.push(parsed);
            }
          }
        }
      }
      list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch {
      // Ignore malformed entries
    }
    setSavedProjects(list);
  };

  const buildCurrentProjectSnapshot = (idOverride?: string): StudioProject => {
    const spawnObj = objects.find((o) => o.type === 'spawn');
    return {
      id: idOverride || projectId,
      name: projectName.trim() || 'Projeto Sem Nome',
      authorId: 'local_creator',
      authorName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      objects,
      groups,
      terrainData,
      spawnPoint: spawnObj ? [...spawnObj.position] : undefined,
    };
  };

  const handleSaveProject = () => {
    const project = buildCurrentProjectSnapshot();
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${project.id}`, JSON.stringify(project));
      setSaveStatus('Projeto salvo com sucesso!');
      soundEngine.playCoin();
      setTimeout(() => setSaveStatus(null), 3000);
    } catch {
      setSaveStatus('Erro ao salvar localmente');
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  const handleLoadProject = (proj: StudioProject) => {
    if (!managerRef.current) return;
    setProjectId(proj.id);
    setProjectName(proj.name);
    managerRef.current.loadProjectData(proj.objects, proj.groups || [], proj.terrainData);
    setIsProjectsModalOpen(false);
    setSaveStatus(`Projeto "${proj.name}" carregado!`);
    soundEngine.playCoin();
    setTimeout(() => setSaveStatus(null), 2800);
  };

  const handleDeleteSavedProject = (id: string) => {
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${id}`);
      refreshSavedProjects();
    } catch {
      // Ignore
    }
  };

  const handleStartPlaytest = () => {
    const project = buildCurrentProjectSnapshot(`proj_test_${Date.now()}`);
    onPlaytest(project);
  };

  // Filtered Hierarchy Objects
  const filteredObjects = useMemo(() => {
    const q = searchHierarchy.trim().toLowerCase();
    if (!q) return objects;
    return objects.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.type.toLowerCase().includes(q) ||
        (o.groupId && o.groupId.toLowerCase().includes(q))
    );
  }, [objects, searchHierarchy]);

  const radToDeg = (rad: number) => Math.round((rad * 180) / Math.PI);
  const degToRad = (deg: number) => (deg * Math.PI) / 180;

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 text-white flex flex-col select-none overflow-hidden font-sans">
      {/* =========================================================================
          TOP NAVIGATION BAR: Studio Header, Transform Tools & Quick Actions
         ========================================================================= */}
      <header className="h-12 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-2 sm:px-3 gap-2 shrink-0 z-20 overflow-x-auto">
        {/* Left: Back, Studio Badge, Project Title */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onExit}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-slate-200 transition cursor-pointer"
            title="Voltar ao Menu Principal"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 bg-sky-600/30 text-sky-300 border border-sky-500/40 rounded-lg text-[10px] font-black uppercase tracking-wider">
              BLOCKBUILDERS Studio
            </span>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="bg-transparent border-b border-transparent hover:border-slate-700 focus:border-sky-500 px-1 py-0.5 text-xs font-black text-white focus:outline-none w-28 sm:w-40 truncate"
              title="Clique para renomear projeto"
            />
            <div
              className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 max-w-[160px]"
              title={isOfficialCreator ? `${authorName} · Criador Oficial BLOCKBUILDERS` : authorName}
            >
              <span className="truncate">{authorName}</span>
              {isOfficialCreator && <OfficialCreatorSeal verified={true} size="xs" />}
            </div>
          </div>
        </div>

        {/* Center: Transform Tools (Select, Move, Rotate, Scale), Undo/Redo, Snap, Camera */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 bg-slate-800 border border-slate-700 p-0.5 rounded-xl">
            {(
              [
                { id: 'select' as TransformTool, label: 'Selecionar', icon: MousePointer, shortcut: '1' },
                { id: 'move' as TransformTool, label: 'Mover', icon: Move, shortcut: '2' },
                { id: 'rotate' as TransformTool, label: 'Girar', icon: RotateCw, shortcut: '3' },
                { id: 'scale' as TransformTool, label: 'Escala', icon: Maximize2, shortcut: '4' },
              ] as const
            ).map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id && !isTerrainEditMode;
              return (
                <button
                  key={tool.id}
                  onClick={() => {
                    setActiveTool(tool.id);
                    setIsTerrainEditMode(false);
                    managerRef.current?.setTransformTool(tool.id);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                    isActive
                      ? 'bg-sky-600 text-white shadow'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                  title={`${tool.label} (Tecla ${tool.shortcut})`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{tool.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5 bg-slate-800 border border-slate-700 p-0.5 rounded-xl">
            <button
              onClick={() => managerRef.current?.undo()}
              disabled={!canUndo}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer transition"
              title="Desfazer (Ctrl+Z)"
            >
              <Undo className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => managerRef.current?.redo()}
              disabled={!canRedo}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer transition"
              title="Refazer (Ctrl+Y)"
            >
              <Redo className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Grid & Angle Snaps */}
          <div className="hidden md:flex items-center gap-1 px-2 py-1 bg-slate-800 border border-slate-700 rounded-xl text-xs">
            <Grid className="w-3.5 h-3.5 text-sky-400" />
            <select
              value={gridSnap}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setGridSnap(val);
                if (managerRef.current) managerRef.current.gridSnapSize = val;
              }}
              className="bg-transparent text-slate-200 text-[11px] font-mono font-bold focus:outline-none cursor-pointer"
              title="Grade de Encaixe"
            >
              <option value="0.5" className="bg-slate-900">0.5m</option>
              <option value="1.0" className="bg-slate-900">1.0m</option>
              <option value="2.0" className="bg-slate-900">2.0m</option>
              <option value="4.0" className="bg-slate-900">4.0m</option>
              <option value="0" className="bg-slate-900">Livre</option>
            </select>
          </div>

          <div className="hidden lg:flex items-center gap-1 px-2 py-1 bg-slate-800 border border-slate-700 rounded-xl text-xs">
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <select
              value={angleSnap}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setAngleSnap(val);
                if (managerRef.current) managerRef.current.angleSnapDegrees = val;
              }}
              className="bg-transparent text-slate-200 text-[11px] font-mono font-bold focus:outline-none cursor-pointer"
              title="Ângulo de Rotação"
            >
              <option value="15" className="bg-slate-900">15°</option>
              <option value="45" className="bg-slate-900">45°</option>
              <option value="90" className="bg-slate-900">90°</option>
              <option value="0" className="bg-slate-900">Livre</option>
            </select>
          </div>

          {/* Camera Views */}
          <div className="hidden xl:flex items-center gap-0.5 bg-slate-800 border border-slate-700 p-0.5 rounded-xl text-[11px] font-semibold">
            {[
              { id: 'free' as ViewAngle, label: '3D' },
              { id: 'top' as ViewAngle, label: 'Topo' },
              { id: 'front' as ViewAngle, label: 'Frente' },
              { id: 'side' as ViewAngle, label: 'Lado' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => managerRef.current?.setViewAngle(v.id)}
                className={`px-2 py-1 rounded-lg cursor-pointer transition ${
                  viewAngle === v.id ? 'bg-sky-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => managerRef.current?.resetCamera()}
            className="hidden sm:flex items-center gap-1 px-2 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 cursor-pointer transition"
            title="Resetar Câmera"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <button
            onClick={() => {
              const nextMode = projection === 'perspective' ? 'orthographic' : 'perspective';
              managerRef.current?.setProjectionMode(nextMode);
            }}
            className="hidden lg:flex items-center gap-1 px-2 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-semibold text-slate-300 cursor-pointer transition"
            title="Alternar Perspectiva / Ortográfica"
          >
            <span>{projection === 'perspective' ? 'Persp' : 'Ortho'}</span>
          </button>
        </div>

        {/* Right: AI Assistant, Projects, Media, Save & Playtest */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setIsAiModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-sky-600 hover:from-purple-500 hover:to-sky-500 text-white rounded-xl text-xs font-bold cursor-pointer transition active:scale-95 border border-purple-400/50"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Gerar com IA</span>
          </button>

          <button
            onClick={() => {
              refreshSavedProjects();
              setIsProjectsModalOpen(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer transition"
            title="Abrir Projetos Salvos"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden xl:inline">Projetos</span>
          </button>

          <button
            onClick={() => setIsMediaModalOpen(true)}
            className="hidden md:flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 rounded-xl text-xs font-bold cursor-pointer transition"
            title="Capa e Vídeo do Jogo"
          >
            <Video className="w-3.5 h-3.5 text-cyan-400" />
          </button>

          <button
            onClick={handleSaveProject}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer transition"
            title="Salvar Projeto"
          >
            <Save className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Salvar</span>
          </button>

          <button
            onClick={handleStartPlaytest}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black cursor-pointer transition active:scale-95 border border-emerald-400/50"
            title="Testar Jogo em Tempo Real (Entrar nos prédios, abrir portas e dirigir carros!)"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Testar</span>
          </button>
        </div>
      </header>

      {/* Toast Feedback */}
      {saveStatus && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 bg-emerald-950 border border-emerald-500 text-emerald-200 rounded-xl text-xs font-bold shadow-2xl flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* =========================================================================
          MAIN WORKSPACE: Responsive Left Panel + Center 3D Viewport + Right Inspector
         ========================================================================= */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* --- LEFT SIDEBAR: Build Tools, AI Library, Terrain Sculptor, Script Editor --- */}
        {leftPanelOpen && (
          <aside className="w-64 lg:w-72 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 z-10">
            {/* Tabs */}
            <div className="grid grid-cols-4 border-b border-slate-800 text-[10px] font-bold shrink-0">
              {[
                { id: 'tools' as const, label: 'Construir', icon: Hammer },
                { id: 'library' as const, label: 'Modelos', icon: Package },
                { id: 'terrain' as const, label: 'Terreno', icon: Mountain },
                { id: 'scripts' as const, label: 'Scripts', icon: Code2 },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveTab(t.id);
                      if (t.id === 'terrain') {
                        setIsTerrainEditMode(true);
                        if (!terrainData.enabled) managerRef.current?.setTerrainEnabled(true);
                      } else {
                        setIsTerrainEditMode(false);
                      }
                    }}
                    className={`py-2.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition border-b-2 ${
                      active
                        ? 'border-sky-500 text-sky-300 bg-slate-800/70'
                        : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: CONSTRUIR (Arquitetura + Móveis + Carros) */}
            {activeTab === 'tools' && (
              <div className="flex-1 p-3 overflow-y-auto space-y-3 text-xs">
                {/* Sub-group switch */}
                <div className="grid grid-cols-3 gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700">
                  <button
                    onClick={() => setToolSubGroup('arch')}
                    className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition flex items-center justify-center gap-1 ${
                      toolSubGroup === 'arch' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Hammer className="w-3 h-3" />
                    <span>Estrutura</span>
                  </button>
                  <button
                    onClick={() => setToolSubGroup('furniture')}
                    className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition flex items-center justify-center gap-1 ${
                      toolSubGroup === 'furniture' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sofa className="w-3 h-3" />
                    <span>Móveis</span>
                  </button>
                  <button
                    onClick={() => setToolSubGroup('vehicles')}
                    className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition flex items-center justify-center gap-1 ${
                      toolSubGroup === 'vehicles' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Car className="w-3 h-3" />
                    <span>Carros</span>
                  </button>
                </div>

                {toolSubGroup === 'arch' && (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'wall' as ParametricType, label: 'Paredes', icon: '🧱' },
                        { id: 'floor' as ParametricType, label: 'Pisos', icon: '📐' },
                        { id: 'roof' as ParametricType, label: 'Telhados', icon: '🏠' },
                        { id: 'door' as ParametricType, label: 'Portas', icon: '🚪' },
                        { id: 'window' as ParametricType, label: 'Janelas', icon: '🪟' },
                        { id: 'stairs' as ParametricType, label: 'Escadas', icon: '🪜' },
                        { id: 'tower' as ParametricType, label: 'Torres', icon: '🏰' },
                        { id: 'pillar' as ParametricType, label: 'Colunas', icon: '🏛️' },
                        { id: 'bridge' as ParametricType, label: 'Pontes', icon: '🌉' },
                        { id: 'fence' as ParametricType, label: 'Cercas', icon: '🪵' },
                        { id: 'block' as ParametricType, label: 'Blocos', icon: '🧊' },
                        { id: 'light' as ParametricType, label: 'Luzes', icon: '💡' },
                        { id: 'spawn' as ParametricType, label: 'Spawn', icon: '🚩' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setSelectedToolType(t.id)}
                          className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center cursor-pointer transition ${
                            selectedToolType === t.id
                              ? 'bg-sky-600/30 border-sky-400 text-white ring-1 ring-sky-400/60'
                              : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          <span className="text-base mb-0.5">{t.icon}</span>
                          <span className="text-[10px] font-bold">{t.label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Parameters Card */}
                    <div className="p-3 bg-slate-800 border border-slate-700 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-white text-[11px] uppercase tracking-wider">
                          Parâmetros ({selectedToolType})
                        </span>
                      </div>

                      {selectedToolType === 'wall' && (
                        <div className="space-y-2">
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Comprimento</span>
                              <span className="font-mono text-white font-bold">{newWallParams.length}m</span>
                            </div>
                            <input
                              type="range"
                              min="2"
                              max="32"
                              value={newWallParams.length}
                              onChange={(e) => setNewWallParams({ ...newWallParams, length: parseFloat(e.target.value) })}
                              className="w-full accent-sky-500 cursor-pointer"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Altura</span>
                              <span className="font-mono text-white font-bold">{newWallParams.height}m</span>
                            </div>
                            <input
                              type="range"
                              min="2"
                              max="16"
                              value={newWallParams.height}
                              onChange={(e) => setNewWallParams({ ...newWallParams, height: parseFloat(e.target.value) })}
                              className="w-full accent-sky-500 cursor-pointer"
                            />
                          </div>
                          <div className="flex items-center gap-3 pt-1">
                            <label className="flex items-center gap-1 cursor-pointer text-[10px]">
                              <input
                                type="checkbox"
                                checked={newWallParams.hasDoorway}
                                onChange={(e) =>
                                  setNewWallParams({ ...newWallParams, hasDoorway: e.target.checked, hasWindow: false })
                                }
                                className="accent-sky-500"
                              />
                              <span>Vão Porta</span>
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer text-[10px]">
                              <input
                                type="checkbox"
                                checked={newWallParams.hasWindow}
                                onChange={(e) =>
                                  setNewWallParams({ ...newWallParams, hasWindow: e.target.checked, hasDoorway: false })
                                }
                                className="accent-sky-500"
                              />
                              <span>Vão Janela</span>
                            </label>
                          </div>
                        </div>
                      )}

                      {selectedToolType === 'floor' && (
                        <div className="space-y-2">
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Comprimento</span>
                              <span className="font-mono text-white font-bold">{newFloorParams.length}m</span>
                            </div>
                            <input
                              type="range"
                              min="2"
                              max="48"
                              value={newFloorParams.length}
                              onChange={(e) => setNewFloorParams({ ...newFloorParams, length: parseFloat(e.target.value) })}
                              className="w-full accent-sky-500 cursor-pointer"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Largura</span>
                              <span className="font-mono text-white font-bold">{newFloorParams.width}m</span>
                            </div>
                            <input
                              type="range"
                              min="2"
                              max="48"
                              value={newFloorParams.width}
                              onChange={(e) => setNewFloorParams({ ...newFloorParams, width: parseFloat(e.target.value) })}
                              className="w-full accent-sky-500 cursor-pointer"
                            />
                          </div>
                        </div>
                      )}

                      {selectedToolType === 'roof' && (
                        <div className="space-y-2">
                          <select
                            value={newRoofParams.roofType}
                            onChange={(e) => setNewRoofParams({ ...newRoofParams, roofType: e.target.value as RoofStyle })}
                            className="w-full p-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs"
                          >
                            <option value="gable">Duas Águas</option>
                            <option value="flat">Laje Plana</option>
                            <option value="pyramid">Pirâmide</option>
                            <option value="sloped">Inclinado</option>
                            <option value="curved">Curvado</option>
                          </select>
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>Comprimento</span>
                              <span className="font-mono text-white font-bold">{newRoofParams.length}m</span>
                            </div>
                            <input
                              type="range"
                              min="4"
                              max="36"
                              value={newRoofParams.length}
                              onChange={(e) => setNewRoofParams({ ...newRoofParams, length: parseFloat(e.target.value) })}
                              className="w-full accent-sky-500 cursor-pointer"
                            />
                          </div>
                        </div>
                      )}

                      {selectedToolType === 'door' && (
                        <div className="space-y-2">
                          <span className="block text-[10px] text-slate-400">Estilo da Porta Funcional:</span>
                          <select
                            value={newDoorParams.doorStyle}
                            onChange={(e) =>
                              setNewDoorParams({
                                ...newDoorParams,
                                doorStyle: e.target.value as 'wood' | 'glass' | 'garage' | 'gate' | 'cell',
                              })
                            }
                            className="w-full p-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs"
                          >
                            <option value="wood">Madeira (Casa/Sala)</option>
                            <option value="glass">Vidro (Loja/Delegacia)</option>
                            <option value="garage">Basculante (Garagem/Bombeiro)</option>
                            <option value="gate">Portão Real (Castelo)</option>
                            <option value="cell">Grade de Cela (Polícia)</option>
                          </select>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Largura</span>
                            <span className="font-mono text-white font-bold">{newDoorParams.width}m</span>
                          </div>
                          <input
                            type="range"
                            min="1.4"
                            max="6"
                            step="0.2"
                            value={newDoorParams.width}
                            onChange={(e) => setNewDoorParams({ ...newDoorParams, width: parseFloat(e.target.value) })}
                            className="w-full accent-sky-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {selectedToolType === 'stairs' && (
                        <div className="space-y-2">
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Altura</span>
                            <span className="font-mono text-white font-bold">{newStairsParams.height}m</span>
                          </div>
                          <input
                            type="range"
                            min="2"
                            max="12"
                            step="0.5"
                            value={newStairsParams.height}
                            onChange={(e) => setNewStairsParams({ ...newStairsParams, height: parseFloat(e.target.value) })}
                            className="w-full accent-sky-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {selectedToolType === 'tower' && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-3 gap-1">
                            {(['round', 'square', 'octagonal'] as TowerStyle[]).map((st) => (
                              <button
                                key={st}
                                onClick={() => setNewTowerParams({ ...newTowerParams, towerType: st })}
                                className={`py-1 rounded text-[9px] font-bold cursor-pointer border ${
                                  newTowerParams.towerType === st
                                    ? 'bg-sky-600 border-sky-400 text-white'
                                    : 'bg-slate-900 border-slate-700 text-slate-400'
                                }`}
                              >
                                {st === 'round' ? 'Redonda' : st === 'square' ? 'Quadrada' : 'Octa'}
                              </button>
                            ))}
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Altura</span>
                            <span className="font-mono text-white font-bold">{newTowerParams.height}m</span>
                          </div>
                          <input
                            type="range"
                            min="4"
                            max="28"
                            value={newTowerParams.height}
                            onChange={(e) => setNewTowerParams({ ...newTowerParams, height: parseFloat(e.target.value) })}
                            className="w-full accent-sky-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {/* Material & Color */}
                      <div className="pt-2 border-t border-slate-700 space-y-2">
                        <span className="block text-[10px] text-slate-400">Material & Cor:</span>
                        <select
                          value={selectedMaterial}
                          onChange={(e) => setSelectedMaterial(e.target.value as StudioMaterialType)}
                          className="w-full p-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-semibold focus:outline-none cursor-pointer"
                        >
                          <option value="stone">Pedra (Stone)</option>
                          <option value="brick">Tijolo (Brick)</option>
                          <option value="wood">Madeira (Wood)</option>
                          <option value="planks">Tábuas (Planks)</option>
                          <option value="glass">Vidro Cristal (Glass)</option>
                          <option value="metal">Metal (Metal)</option>
                          <option value="neon">Neon (Neon)</option>
                          <option value="marble">Mármore (Marble)</option>
                          <option value="grass">Grama Stud (Grass)</option>
                          <option value="lava">Lava Quente (Lava)</option>
                        </select>

                        <div className="flex items-center gap-1 flex-wrap">
                          {['#94a3b8', '#78350f', '#b91c1c', '#2563eb', '#38bdf8', '#facc15', '#16a34a', '#f8fafc'].map((c) => (
                            <button
                              key={c}
                              onClick={() => setSelectedColor(c)}
                              className={`w-5 h-5 rounded-md border cursor-pointer transition ${
                                selectedColor === c ? 'scale-110 border-white ring-1 ring-white' : 'border-slate-600'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => handleCreateParametricObject(selectedToolType)}
                        className="w-full py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold text-xs shadow transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Inserir na Cena</span>
                      </button>
                    </div>
                  </>
                )}

                {toolSubGroup === 'furniture' && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                      Clique para adicionar móvel ou eletrodoméstico:
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FURNITURE_CATALOG.map((item) => (
                        <button
                          key={item.kind}
                          onClick={() => handleInsertQuickFurniture(item)}
                          className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl flex items-center gap-2 text-left cursor-pointer transition"
                        >
                          <span className="text-base">{item.icon}</span>
                          <span className="text-[11px] font-bold text-slate-200 truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {toolSubGroup === 'vehicles' && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                      Veículos funcionais com interior, painel e banco:
                    </span>
                    <div className="space-y-1.5">
                      {VEHICLE_CATALOG.map((v) => (
                        <button
                          key={v.variant}
                          onClick={() => handleInsertQuickVehicle(v)}
                          className="w-full p-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer transition"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xl">{v.icon}</span>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-white block truncate">{v.label}</span>
                              <span className="text-[10px] text-slate-400 block truncate">{v.desc}</span>
                            </div>
                          </div>
                          <Plus className="w-4 h-4 text-sky-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: BIBLIOTECA COMPLETA (Prédios & Kits com 1 clique) */}
            {activeTab === 'library' && (
              <div className="flex-1 p-3 overflow-y-auto space-y-2 text-xs">
                <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">
                  Prédios Funcionais & Kits 3D
                </span>
                {[
                  {
                    name: 'Casa Residencial Mobiliada',
                    icon: '🏡',
                    desc: 'Sala, cozinha, quarto, portas que abrem + carro',
                    build: () => ProceduralArchitect.buildHouse(true, true),
                  },
                  {
                    name: 'Delegacia de Polícia + Viatura',
                    icon: '🚓',
                    desc: 'Recepção, sala do delegado, cela com grades + viatura',
                    build: () => ProceduralArchitect.buildPoliceStation(true, true),
                  },
                  {
                    name: 'Corpo de Bombeiros',
                    icon: '🚒',
                    desc: 'Portão basculante, mezanino + caminhão dirigível',
                    build: () => ProceduralArchitect.buildFireStation(true, true),
                  },
                  {
                    name: 'Prédio Comercial / Loja',
                    icon: '🏬',
                    desc: 'Vitrine de vidro, balcão, escritório + SUV',
                    build: () => ProceduralArchitect.buildCommercialBuilding(true, true),
                  },
                  {
                    name: 'Fábrica Industrial',
                    icon: '🏭',
                    desc: 'Doca de carga, chaminés, máquinas e sala de controle',
                    build: () => ProceduralArchitect.buildFactory(true, true),
                  },
                  {
                    name: 'Castelo Medieval Real',
                    icon: '🏰',
                    desc: '4 torres, muralhas, portão operável + salão do trono',
                    build: () => ProceduralArchitect.buildCastle(true),
                  },
                  {
                    name: 'Kit Sala de Estar IA',
                    icon: '🛋️',
                    desc: 'Sofá, TV Smart, mesa de centro, poltrona e luminária',
                    build: () => ProceduralArchitect.buildFurniturePack('sala'),
                  },
                  {
                    name: 'Kit Cozinha Completa IA',
                    icon: '🍳',
                    desc: 'Geladeira, fogão, balcão gourmet e mesa de jantar',
                    build: () => ProceduralArchitect.buildFurniturePack('cozinha'),
                  },
                  {
                    name: 'Kit Quarto Gamer IA',
                    icon: '🛏️',
                    desc: 'Cama, escrivaninha gamer, estante e luminária',
                    build: () => ProceduralArchitect.buildFurniturePack('quarto'),
                  },
                ].map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleInsertLibraryPlan(item.build())}
                    className="w-full p-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl cursor-pointer transition flex items-center justify-between text-left group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl shrink-0">{item.icon}</span>
                      <div className="min-w-0">
                        <span className="font-bold text-white text-xs block truncate group-hover:text-sky-300">
                          {item.name}
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate">{item.desc}</span>
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-slate-400 group-hover:text-white shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* TAB 3: EDITOR DE TERRENO */}
            {activeTab === 'terrain' && (
              <div className="flex-1 p-3 overflow-y-auto space-y-3 text-xs">
                <div className="p-2.5 bg-slate-800 border border-slate-700 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white block">Terreno Esculpível</span>
                    <span className="text-[10px] text-slate-400">Clique e arraste no mapa 3D</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={terrainData.enabled}
                    onChange={(e) => managerRef.current?.setTerrainEnabled(e.target.checked)}
                    className="w-4 h-4 accent-sky-500 cursor-pointer"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">Pincel de Relevo:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'raise', label: 'Elevar' },
                        { id: 'lower', label: 'Rebaixar' },
                        { id: 'flatten', label: 'Nivelar' },
                        { id: 'smooth', label: 'Suavizar' },
                        { id: 'paint', label: 'Pintar' },
                      ] as { id: TerrainToolMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setTerrainBrushMode(m.id);
                          setIsTerrainEditMode(true);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                          terrainBrushMode === m.id
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">Bioma / Superfície:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'grass', label: 'Grama', color: '#22c55e' },
                        { id: 'sand', label: 'Areia', color: '#eab308' },
                        { id: 'stone', label: 'Rocha', color: '#64748b' },
                        { id: 'asphalt', label: 'Asfalto', color: '#1e293b' },
                        { id: 'water', label: 'Água', color: '#0284c7' },
                        { id: 'snow', label: 'Neve', color: '#f1f5f9' },
                      ] as { id: TerrainBiome; label: string; color: string }[]
                    ).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => {
                          setTerrainBrushBiome(b.id);
                          setTerrainBrushMode('paint');
                          setIsTerrainEditMode(true);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1.5 ${
                          terrainBrushBiome === b.id
                            ? 'bg-slate-700 border-sky-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: b.color }} />
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 p-2.5 bg-slate-800 border border-slate-700 rounded-xl">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Raio do Pincel</span>
                      <span className="font-mono text-white font-bold">{terrainBrushRadius}m</span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="22"
                      value={terrainBrushRadius}
                      onChange={(e) => setTerrainBrushRadius(parseFloat(e.target.value))}
                      className="w-full accent-sky-500 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Força</span>
                      <span className="font-mono text-white font-bold">{terrainBrushStrength.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="3.0"
                      step="0.2"
                      value={terrainBrushStrength}
                      onChange={(e) => setTerrainBrushStrength(parseFloat(e.target.value))}
                      className="w-full accent-sky-500 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">Mapas Prontos:</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'flat' as const, label: 'Plano' },
                      { id: 'hills' as const, label: 'Colinas' },
                      { id: 'island' as const, label: 'Ilha + Água' },
                      { id: 'city' as const, label: 'Ruas Urbanas' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() => managerRef.current?.setTerrainPreset(p.id)}
                        className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-[11px] font-bold text-slate-200 cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: EDITOR DE SCRIPTS DE COMPORTAMENTO */}
            {activeTab === 'scripts' && (
              <div className="flex-1 p-3 overflow-y-auto space-y-3 text-xs">
                <div className="p-2.5 bg-slate-800 border border-slate-700 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Objeto Alvo:</span>
                  <span className="font-bold text-sky-300 text-xs block truncate mt-0.5">
                    {selectedObject ? selectedObject.name : 'Selecione um objeto na cena'}
                  </span>
                </div>

                {selectedObject ? (
                  <>
                    <label className="flex items-center justify-between p-2 bg-slate-800 border border-slate-700 rounded-xl cursor-pointer">
                      <span className="font-bold text-slate-200">Script Ativo no Playtest</span>
                      <input
                        type="checkbox"
                        checked={selectedObject.scriptEnabled !== false}
                        onChange={(e) =>
                          managerRef.current?.updateObjectProperties(selectedObject.id, {
                            scriptEnabled: e.target.checked,
                          })
                        }
                        className="accent-sky-500 w-4 h-4"
                      />
                    </label>

                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                        Código de Comportamento:
                      </span>
                      <textarea
                        rows={6}
                        value={scriptDraft}
                        onChange={(e) => setScriptDraft(e.target.value)}
                        placeholder={'// Exemplo:\nonTick: rotateY(1.5)\nonTouch: bounce(28)'}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 font-mono text-[11px] text-emerald-300 focus:outline-none focus:border-sky-500"
                      />
                      <button
                        onClick={() => {
                          managerRef.current?.updateObjectProperties(selectedObject.id, {
                            script: scriptDraft,
                            scriptEnabled: true,
                          });
                          setSaveStatus('Script aplicado!');
                          setTimeout(() => setSaveStatus(null), 2000);
                        }}
                        className="mt-2 w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs cursor-pointer transition"
                      >
                        Aplicar Script ao Objeto
                      </button>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">
                        Modelos Prontos:
                      </span>
                      <div className="space-y-1">
                        {SCRIPT_TEMPLATES.map((tpl, idx) => (
                          <button
                            key={idx}
                            onClick={() => setScriptDraft(tpl.code)}
                            className="w-full p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-left cursor-pointer transition"
                          >
                            <span className="font-bold text-white block text-[11px]">{tpl.label}</span>
                            <span className="font-mono text-[10px] text-sky-400">{tpl.code}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-400 text-xs italic p-2">
                    Clique em qualquer bloco, porta, máquina ou objeto no viewport 3D para programar sua lógica.
                  </p>
                )}
              </div>
            )}
          </aside>
        )}

        {/* Toggle Left Sidebar Button */}
        <button
          onClick={() => setLeftPanelOpen((v) => !v)}
          className="absolute top-3 left-2 z-20 p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-slate-300 cursor-pointer shadow"
          style={leftPanelOpen ? { left: '16.5rem' } : undefined}
          title={leftPanelOpen ? 'Recolher painel esquerdo' : 'Abrir painel esquerdo'}
        >
          {leftPanelOpen ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {/* --- CENTRAL 3D VIEWPORT CANVAS --- */}
        <div className="flex-1 relative bg-slate-950 overflow-hidden cursor-crosshair">
          <div ref={mountRef} className="absolute inset-0 w-full h-full" />

          {webglError && (
            <div className="absolute inset-0 z-30 bg-slate-950 flex items-center justify-center p-6">
              <div className="max-w-sm w-full bg-slate-900 border border-amber-500/50 rounded-2xl p-5 text-center space-y-3">
                <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
                <h3 className="font-black text-sm text-white">Viewport 3D Indisponível</h3>
                <p className="text-xs text-slate-300">{webglError}</p>
                <button
                  onClick={() => setWebglKey((k) => k + 1)}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Reiniciar Viewport
                </button>
              </div>
            </div>
          )}

          {/* Real-time 3D Transformation Measurement Badge */}
          {activeMeasurement && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-4 py-2 bg-slate-900 border border-sky-400 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-mono font-bold text-white">
              <span className="text-amber-300 font-black uppercase tracking-wider">{activeMeasurement.tool}:</span>
              <span className="text-slate-100">
                {activeMeasurement.tool === 'move' &&
                  `X: ${activeMeasurement.currentValues[0].toFixed(1)}m | Y: ${activeMeasurement.currentValues[1].toFixed(1)}m | Z: ${activeMeasurement.currentValues[2].toFixed(1)}m`}
                {activeMeasurement.tool === 'rotate' && `Rotação: ${activeMeasurement.currentValues[1]}°`}
                {activeMeasurement.tool === 'scale' && `Escala: ${activeMeasurement.currentValues[0].toFixed(2)}x`}
              </span>
            </div>
          )}

          {/* Terrain Sculpt Mode Banner */}
          {isTerrainEditMode && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 bg-emerald-950 border border-emerald-400 rounded-xl text-xs font-bold text-emerald-200 flex items-center gap-2 pointer-events-none">
              <Mountain className="w-4 h-4 text-emerald-400" />
              <span>Modo Terreno Ativo ({terrainBrushMode}) · Clique e arraste no chão</span>
            </div>
          )}

          {/* Viewport Floating Shortcut Legend */}
          <div className="absolute bottom-3 left-4 pointer-events-none text-[10px] font-mono text-slate-300 bg-slate-900/95 px-3 py-1.5 rounded-xl border border-slate-800 hidden sm:flex flex-wrap items-center gap-3">
            <span>1-4: Ferramentas</span>
            <span>Botão Direito: Girar Câmera</span>
            <span>Shift+Arrastar: Mover Câmera</span>
            <span>Duplo Clique na Porta: Abrir/Fechar</span>
            <span>F: Focar</span>
            <span>Del: Excluir</span>
          </div>

          {/* AI Preview Floating Banner */}
          {activeAiPlan && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 max-w-lg w-[90%] p-4 bg-slate-900 border-2 border-purple-500 rounded-2xl shadow-2xl text-white">
              <div className="flex items-start gap-2.5 mb-2">
                <Sparkles className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-black text-sm text-purple-200">{activeAiPlan.title}</h4>
                  <p className="text-[11px] text-slate-300">{activeAiPlan.description}</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-slate-800">
                <button
                  onClick={handleCancelAI}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleGenerateAI(aiPrompt || activeAiPlan.title)}
                  className="px-3 py-1.5 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400 text-purple-200 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerar</span>
                </button>
                <button
                  onClick={handleCommitAI}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Inserir na Cena</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Toggle Right Sidebar Button */}
        <button
          onClick={() => setRightPanelOpen((v) => !v)}
          className="absolute top-3 right-2 z-20 p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-slate-300 cursor-pointer shadow"
          style={rightPanelOpen ? { right: '16.5rem' } : undefined}
          title={rightPanelOpen ? 'Recolher inspetor' : 'Abrir inspetor'}
        >
          {rightPanelOpen ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        {/* --- RIGHT SIDEBAR: Hierarchy & Properties Inspector --- */}
        {rightPanelOpen && (
          <aside className="w-64 lg:w-72 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 z-10 overflow-hidden">
            {/* Hierarchy */}
            <div className="h-[36%] flex flex-col border-b border-slate-800 min-h-[160px]">
              <div className="p-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-bold">
                <div className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                  <span>Hierarquia</span>
                </div>
                <span className="font-mono text-[10px] text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded">
                  {objects.length}
                </span>
              </div>

              <div className="p-1.5 bg-slate-950/60 border-b border-slate-800 space-y-1.5">
                <div className="relative">
                  <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchHierarchy}
                    onChange={(e) => setSearchHierarchy(e.target.value)}
                    placeholder="Filtrar objetos..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-6 pr-2 py-1 text-[11px] text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    onClick={() => managerRef.current?.groupSelected()}
                    disabled={selectedIds.length < 2}
                    className="flex-1 py-1 px-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-slate-200 rounded-lg font-semibold cursor-pointer flex items-center justify-center gap-1"
                    title="Agrupar Seleção"
                  >
                    <FolderPlus className="w-3 h-3 text-sky-400" />
                    <span>Agrupar</span>
                  </button>
                  <button
                    onClick={() => managerRef.current?.duplicateSelected()}
                    disabled={selectedIds.length === 0}
                    className="py-1 px-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-slate-200 rounded-lg cursor-pointer"
                    title="Duplicar (Ctrl+D)"
                  >
                    <Copy className="w-3 h-3 text-amber-400" />
                  </button>
                  <button
                    onClick={() => managerRef.current?.deleteSelected()}
                    disabled={selectedIds.length === 0}
                    className="py-1 px-2 bg-slate-800 hover:bg-red-900/50 disabled:opacity-35 text-red-300 rounded-lg cursor-pointer"
                    title="Excluir (Del)"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex-1 p-2 overflow-y-auto space-y-1 text-xs">
                {filteredObjects.length === 0 ? (
                  <div className="text-center text-slate-500 py-6 text-xs italic">
                    Nenhum objeto encontrado.
                  </div>
                ) : (
                  filteredObjects.map((obj) => {
                    const isSel = selectedIds.includes(obj.id);
                    return (
                      <div
                        key={obj.id}
                        onClick={(e) => managerRef.current?.selectObject(obj.id, e.ctrlKey || e.metaKey)}
                        className={`flex items-center justify-between p-1.5 rounded-lg cursor-pointer transition text-[11px] ${
                          isSel
                            ? 'bg-sky-600/30 text-sky-200 border border-sky-400/50 font-bold'
                            : 'hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate min-w-0">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: obj.color }} />
                          <span className="truncate">{obj.name}</span>
                        </div>
                        <div className="flex items-center gap-1 text-slate-400 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              managerRef.current?.updateObjectProperties(obj.id, { locked: !obj.locked });
                            }}
                            className="hover:text-white p-0.5 cursor-pointer"
                            title={obj.locked ? 'Desbloquear' : 'Bloquear'}
                          >
                            {obj.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3 opacity-50" />}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              managerRef.current?.updateObjectProperties(obj.id, { visible: !obj.visible });
                            }}
                            className="hover:text-white p-0.5 cursor-pointer"
                            title={obj.visible ? 'Ocultar' : 'Mostrar'}
                          >
                            {obj.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-600" />}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Properties Inspector */}
            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto p-3 text-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  <span>Propriedades</span>
                </div>
                {selectedObject && (
                  <span className="text-[10px] font-mono text-sky-400 uppercase">{selectedObject.type}</span>
                )}
              </div>

              {selectedObject ? (
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-0.5">Nome:</span>
                    <input
                      type="text"
                      value={selectedObject.name}
                      onChange={(e) =>
                        managerRef.current?.updateObjectProperties(selectedObject.id, { name: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-sky-500 font-bold"
                    />
                  </div>

                  {/* Door Quick Open/Close Toggle */}
                  {selectedObject.type === 'door' && (
                    <button
                      onClick={() => managerRef.current?.toggleDoorObject(selectedObject.id)}
                      className={`w-full py-1.5 px-3 rounded-xl font-bold text-xs cursor-pointer transition border ${
                        (selectedObject.params as any)?.isOpen
                          ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                          : 'bg-amber-600/30 border-amber-400 text-amber-200'
                      }`}
                    >
                      {(selectedObject.params as any)?.isOpen ? '🚪 Fechar Porta (Teste)' : '🚪 Abrir Porta (Teste)'}
                    </button>
                  )}

                  {/* Position */}
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Posição (X, Y, Z):</span>
                    <div className="grid grid-cols-3 gap-1 font-mono">
                      {(['x', 'y', 'z'] as const).map((axis, i) => (
                        <div key={axis} className="flex items-center bg-slate-800 border border-slate-700 rounded-lg px-1.5 py-1">
                          <span className="text-slate-500 font-bold uppercase mr-1 text-[10px]">{axis}</span>
                          <input
                            type="number"
                            step="0.5"
                            value={Number(selectedObject.position[i].toFixed(2))}
                            onChange={(e) => {
                              const next = [...selectedObject.position] as [number, number, number];
                              next[i] = parseFloat(e.target.value) || 0;
                              managerRef.current?.updateObjectProperties(selectedObject.id, { position: next });
                            }}
                            className="bg-transparent text-white w-full focus:outline-none text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rotation (Degrees) */}
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Rotação em Graus (X, Y, Z):</span>
                    <div className="grid grid-cols-3 gap-1 font-mono">
                      {(['x', 'y', 'z'] as const).map((axis, i) => (
                        <div key={axis} className="flex items-center bg-slate-800 border border-slate-700 rounded-lg px-1.5 py-1">
                          <span className="text-slate-500 font-bold uppercase mr-1 text-[10px]">{axis}°</span>
                          <input
                            type="number"
                            step="15"
                            value={radToDeg(selectedObject.rotation[i])}
                            onChange={(e) => {
                              const next = [...selectedObject.rotation] as [number, number, number];
                              next[i] = degToRad(parseFloat(e.target.value) || 0);
                              managerRef.current?.updateObjectProperties(selectedObject.id, { rotation: next });
                            }}
                            className="bg-transparent text-white w-full focus:outline-none text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Scale */}
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Escala (X, Y, Z):</span>
                    <div className="grid grid-cols-3 gap-1 font-mono">
                      {(['x', 'y', 'z'] as const).map((axis, i) => (
                        <div key={axis} className="flex items-center bg-slate-800 border border-slate-700 rounded-lg px-1.5 py-1">
                          <span className="text-slate-500 font-bold uppercase mr-1 text-[10px]">{axis}</span>
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={Number(selectedObject.scale[i].toFixed(2))}
                            onChange={(e) => {
                              const next = [...selectedObject.scale] as [number, number, number];
                              next[i] = Math.max(0.1, parseFloat(e.target.value) || 1);
                              managerRef.current?.updateObjectProperties(selectedObject.id, { scale: next });
                            }}
                            className="bg-transparent text-white w-full focus:outline-none text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Material & Custom Color Picker */}
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Material & Cor:</span>
                    <select
                      value={selectedObject.material}
                      onChange={(e) =>
                        managerRef.current?.updateObjectProperties(selectedObject.id, {
                          material: e.target.value as StudioMaterialType,
                        })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-xs text-white focus:outline-none mb-1.5"
                    >
                      <option value="stone">Pedra (Stone)</option>
                      <option value="brick">Tijolo (Brick)</option>
                      <option value="wood">Madeira (Wood)</option>
                      <option value="planks">Tábuas (Planks)</option>
                      <option value="glass">Vidro Cristal (Glass)</option>
                      <option value="metal">Metal (Metal)</option>
                      <option value="neon">Neon (Neon)</option>
                      <option value="marble">Mármore (Marble)</option>
                      <option value="grass">Grama (Grass)</option>
                      <option value="lava">Lava (Lava)</option>
                    </select>

                    <div className="flex items-center gap-1 flex-wrap">
                      <input
                        type="color"
                        value={selectedObject.color || '#94a3b8'}
                        onChange={(e) =>
                          managerRef.current?.updateObjectProperties(selectedObject.id, { color: e.target.value })
                        }
                        className="w-6 h-6 rounded border border-slate-600 bg-transparent cursor-pointer"
                        title="Cor personalizada"
                      />
                      {['#94a3b8', '#78350f', '#b91c1c', '#2563eb', '#38bdf8', '#facc15', '#16a34a', '#f8fafc'].map((c) => (
                        <button
                          key={c}
                          onClick={() => managerRef.current?.updateObjectProperties(selectedObject.id, { color: c })}
                          className={`w-5 h-5 rounded-md border cursor-pointer ${
                            selectedObject.color === c ? 'scale-110 border-white ring-1 ring-white' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="pt-2 border-t border-slate-800 flex items-center gap-1.5">
                    <button
                      onClick={() => managerRef.current?.focusOnSelected()}
                      className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <Maximize2 className="w-3 h-3 text-sky-400" />
                      <span>Focar (F)</span>
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('scripts');
                        setIsTerrainEditMode(false);
                      }}
                      className="py-1.5 px-2.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 rounded-xl font-bold text-[11px] cursor-pointer"
                      title="Editar Script do Objeto"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => managerRef.current?.deleteSelected()}
                      className="py-1.5 px-2.5 bg-red-600/20 hover:bg-red-600/40 text-red-300 border border-red-500/30 rounded-xl font-bold text-[11px] cursor-pointer"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center text-slate-500 py-8 text-xs italic">
                  Nenhum objeto selecionado.<br />
                  Clique em qualquer estrutura no 3D ou na Hierarquia.
                </div>
              )}
            </div>

            {/* Official BLOCKBUILDERS Studio Calendar & Clock (Proportional, Non-Intrusive) */}
            <div className="shrink-0 border-t border-slate-800 bg-slate-950/90 p-2.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                  Tempo BLOCKBUILDERS
                </span>
                {isOfficialCreator && (
                  <div className="flex items-center gap-1 text-[10px] font-bold text-amber-300">
                    <OfficialCreatorSeal verified={true} size="xs" />
                    <span>Oficial</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 items-start justify-items-center">
                <BlockBuilders3DCalendar size={88} compact />
                <BlockBuilders3DClock size={88} compact />
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* =========================================================================
          MODAL: ASSISTENTE DE CONSTRUÇÃO IA (Casas, Prédios, Móveis e Carros)
         ========================================================================= */}
      {isAiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="w-full max-w-xl bg-slate-900 border-2 border-purple-500/60 rounded-3xl shadow-2xl overflow-hidden text-white flex flex-col">
            <div className="px-5 py-4 bg-slate-950 border-b border-purple-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-sky-500 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-white">Assistente Construtor IA</h3>
                  <p className="text-[11px] text-purple-200">
                    Prédios navegáveis, portas que abrem, móveis e carros dirigíveis
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAiModalOpen(false)}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto max-h-[75vh]">
              <div>
                <label className="block font-bold text-slate-200 mb-1.5">
                  O que você deseja gerar em 3D?
                </label>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ex: Delegacia de polícia com cela, sala do delegado, móveis e viatura dirigível... ou: Casa moderna com cozinha mobiliada e carro esportivo"
                  className="w-full bg-slate-800 border border-purple-500/40 rounded-2xl p-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>

              {/* Options */}
              <div className="flex flex-wrap items-center gap-4 p-3 bg-slate-800 border border-slate-700 rounded-2xl">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={aiIncludeFurniture}
                    onChange={(e) => setAiIncludeFurniture(e.target.checked)}
                    className="accent-purple-500 w-4 h-4"
                  />
                  <span>Mobiliar cômodos automaticamente</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={aiIncludeVehicle}
                    onChange={(e) => setAiIncludeVehicle(e.target.checked)}
                    className="accent-sky-500 w-4 h-4"
                  />
                  <span>Incluir carro dirigível</span>
                </label>
                <select
                  value={aiMode}
                  onChange={(e) => setAiMode(e.target.value as 'auto' | 'building' | 'furniture' | 'vehicle')}
                  className="ml-auto bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-200"
                >
                  <option value="auto">Modo Automático</option>
                  <option value="building">Prédio Completo</option>
                  <option value="furniture">Apenas Móveis</option>
                  <option value="vehicle">Apenas Veículo</option>
                </select>
              </div>

              {/* Quick Presets */}
              <div>
                <span className="text-[11px] font-bold text-slate-400 block mb-2">
                  Geração Instantânea (1 Clique):
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { label: '🏡 Casa Mobiliada', prompt: 'Casa moderna mobiliada com sala, quarto, cozinha, portas que abrem e carro na garagem' },
                    { label: '🚓 Delegacia de Polícia', prompt: 'Delegacia de polícia funcional com recepção, sala do delegado, cela com grades e viatura dirigível' },
                    { label: '🚒 Corpo de Bombeiros', prompt: 'Corpo de bombeiros com portão basculante, alojamento no segundo andar e caminhão de bombeiros dirigível' },
                    { label: '🏬 Prédio Comercial', prompt: 'Prédio comercial loja moderna com vitrine de vidro, balcão de caixa, prateleiras e SUV' },
                    { label: '🏭 Fábrica Industrial', prompt: 'Fábrica industrial com chaminés, portão de carga, maquinário e sala de controle' },
                    { label: '🏰 Castelo Medieval', prompt: 'Castelo medieval com 4 torres, portão principal que abre e salão do trono mobiliado' },
                    { label: '🍳 Móveis de Cozinha', prompt: 'Conjunto de móveis para cozinha com geladeira, fogão, balcão e mesa de jantar' },
                    { label: '🛋️ Móveis de Sala', prompt: 'Móveis para sala de estar com sofá, smart TV, mesa de centro e luminária' },
                    { label: '🏎️ Carro Esportivo', prompt: 'Carro esportivo turbo dirigível com interior detalhado, painel, volante e banco' },
                  ].map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setAiPrompt(p.prompt);
                        handleGenerateAI(p.prompt);
                      }}
                      className="p-2 bg-slate-800 hover:bg-purple-950/60 hover:border-purple-400 border border-slate-700 rounded-xl text-left font-semibold text-[11px] text-slate-200 transition cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {aiFeedbackMessage && (
                <div className="p-2.5 bg-red-950/70 border border-red-500/50 rounded-xl text-red-200 text-xs">
                  {aiFeedbackMessage}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-400">
                Tudo gerado é 100% caminhável, interativo e editável.
              </span>
              <button
                onClick={() => handleGenerateAI()}
                disabled={isGeneratingAi || !aiPrompt.trim()}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-sky-600 hover:from-purple-500 hover:to-sky-500 disabled:opacity-50 text-white rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-2"
              >
                {isGeneratingAi ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Gerando 3D...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4 text-amber-300" />
                    <span>Gerar com IA</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: PROJETOS SALVOS
         ========================================================================= */}
      {isProjectsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-white">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="font-black text-sm">Projetos Salvos Localmente</span>
              <button
                onClick={() => setIsProjectsModalOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto space-y-2 text-xs">
              {savedProjects.length === 0 ? (
                <p className="text-slate-400 text-center py-6 italic">
                  Nenhum projeto salvo ainda. Clique em "Salvar" no topo para guardar seu mundo.
                </p>
              ) : (
                savedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="p-3 bg-slate-800 border border-slate-700 rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-white block truncate">{proj.name}</span>
                      <span className="text-[10px] text-slate-400">
                        {proj.objects.length} objetos · {new Date(proj.updatedAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleLoadProject(proj)}
                        className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-bold cursor-pointer"
                      >
                        Abrir
                      </button>
                      <button
                        onClick={() => handleDeleteSavedProject(proj.id)}
                        className="p-1.5 bg-red-600/20 hover:bg-red-600/40 text-red-300 rounded-lg cursor-pointer"
                        title="Excluir projeto salvo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Capa e Vídeo Modal */}
      <GameCoverVideoModal
        isOpen={isMediaModalOpen}
        onClose={() => setIsMediaModalOpen(false)}
        getCanvasElement={() => managerRef.current?.renderer.domElement || null}
        projectName={projectName}
        creatorName={authorName}
      />
    </div>
  );
};

export const BlockBuilderStudio: React.FC<BlockBuilderStudioProps> = (props) => {
  return (
    <StudioErrorBoundary onExit={props.onExit}>
      <StudioInner {...props} />
    </StudioErrorBoundary>
  );
};
