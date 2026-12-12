import type { AIConstructionPlan } from '../types/studio.ts';

export interface GenerationOptions {
  includeFurniture?: boolean;
  includeVehicle?: boolean;
  mode?: 'auto' | 'building' | 'furniture' | 'vehicle';
}

function makeId(prefix: string, idx: number): string {
  return `${prefix}_${Date.now().toString(36)}_${idx}`;
}

/**
 * Rich Procedural 3D Architect: Generates navigable multi-room buildings with operable doors,
 * furnished interiors, appliances, and drivable vehicles for Climbies Studio & Playtest.
 */
export class ProceduralArchitect {
  public static generateFromPrompt(prompt: string, options: GenerationOptions = {}): AIConstructionPlan {
    const p = prompt.toLowerCase();
    const includeFurniture = options.includeFurniture !== false;
    const includeVehicle = options.includeVehicle !== false;
    const mode = options.mode || 'auto';

    if (mode === 'vehicle' || (mode === 'auto' && this.isVehicleOnlyPrompt(p))) {
      return this.buildVehicleShowroom(p);
    }

    if (mode === 'furniture' || (mode === 'auto' && this.isFurnitureOnlyPrompt(p))) {
      return this.buildFurniturePack(p);
    }

    if (p.includes('delegacia') || p.includes('polícia') || p.includes('policia') || p.includes('police')) {
      return this.buildPoliceStation(includeFurniture, includeVehicle);
    }

    if (p.includes('bombeiro') || p.includes('fire station') || p.includes('quartel')) {
      return this.buildFireStation(includeFurniture, includeVehicle);
    }

    if (p.includes('comercial') || p.includes('loja') || p.includes('mercado') || p.includes('shopping') || p.includes('escritório') || p.includes('escritorio') || p.includes('commercial')) {
      return this.buildCommercialBuilding(includeFurniture, includeVehicle);
    }

    if (p.includes('fábrica') || p.includes('fabrica') || p.includes('indústria') || p.includes('industria') || p.includes('factory')) {
      return this.buildFactory(includeFurniture, includeVehicle);
    }

    if (p.includes('castelo') || p.includes('castle') || p.includes('fortaleza') || p.includes('palácio') || p.includes('palacio')) {
      return this.buildCastle(includeFurniture);
    }

    if (p.includes('casa') || p.includes('mansão') || p.includes('mansao') || p.includes('house') || p.includes('residência') || p.includes('chalé')) {
      return this.buildHouse(includeFurniture, includeVehicle);
    }

    return this.buildHouse(includeFurniture, includeVehicle, prompt);
  }

  private static isVehicleOnlyPrompt(p: string): boolean {
    const hasVeh = p.includes('carro') || p.includes('viatura') || p.includes('caminhão') || p.includes('caminhao') || p.includes('veículo') || p.includes('veiculo') || p.includes('esportivo') || p.includes('suv') || p.includes('buggy') || p.includes('car');
    const hasBldg = p.includes('casa') || p.includes('delegacia') || p.includes('bombeiro') || p.includes('fábrica') || p.includes('fabrica') || p.includes('prédio') || p.includes('predio') || p.includes('castelo') || p.includes('loja') || p.includes('garagem');
    return hasVeh && !hasBldg;
  }

  private static isFurnitureOnlyPrompt(p: string): boolean {
    const hasFurn = p.includes('móvel') || p.includes('móveis') || p.includes('moveis') || p.includes('mobília') || p.includes('mobilia') || p.includes('sofá') || p.includes('sofa') || p.includes('cozinha') || p.includes('quarto') || p.includes('sala') || p.includes('geladeira') || p.includes('fogão') || p.includes('furniture');
    const hasBldg = p.includes('casa') || p.includes('house') || p.includes('mansão') || p.includes('mansao') || p.includes('delegacia') || p.includes('bombeiro') || p.includes('prédio') || p.includes('predio') || p.includes('castelo') || p.includes('fábrica') || p.includes('fabrica') || p.includes('comercial') || p.includes('loja');
    return hasFurn && !hasBldg;
  }

  // 1. CASA MODERNA MOBILIADA COM CÔMODOS, PORTAS FUNCIONAIS E CARRO
  public static buildHouse(includeFurniture = true, includeVehicle = true, customTitle?: string): AIConstructionPlan {
    let i = 0;
    const objects: AIConstructionPlan['objects'] = [
      // Piso principal
      { id: makeId('h', i++), name: 'Piso da Casa', type: 'floor', groupId: 'structure', position: [0, 0, 0], params: { length: 20, width: 16, thickness: 0.4 }, material: 'planks', color: '#d97706' },
      // Paredes externas (Sul = entrada com porta)
      { id: makeId('h', i++), name: 'Parede Frontal com Entrada', type: 'wall', groupId: 'structure', position: [0, 0, 8], params: { length: 20, height: 5, thickness: 0.6, hasDoorway: true }, material: 'brick', color: '#f8fafc' },
      { id: makeId('h', i++), name: 'Porta Principal da Casa', type: 'door', groupId: 'doors', position: [0, 0, 8], params: { width: 2.6, height: 3.6, frameThickness: 0.16, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#78350f', script: 'onInteract: toggleDoor()' },
      { id: makeId('h', i++), name: 'Parede Traseira com Janela', type: 'wall', groupId: 'structure', position: [0, 0, -8], params: { length: 20, height: 5, thickness: 0.6, hasWindow: true }, material: 'brick', color: '#f1f5f9' },
      { id: makeId('h', i++), name: 'Parede Oeste (Sala/Quarto)', type: 'wall', groupId: 'structure', position: [-10, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 16, height: 5, thickness: 0.6, hasWindow: true }, material: 'brick', color: '#f8fafc' },
      { id: makeId('h', i++), name: 'Parede Leste (Cozinha)', type: 'wall', groupId: 'structure', position: [10, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 16, height: 5, thickness: 0.6, hasWindow: true }, material: 'brick', color: '#f8fafc' },
      // Divisórias internas formando 3 cômodos (Sala frontal, Cozinha à direita, Quarto ao fundo esquerda)
      { id: makeId('h', i++), name: 'Divisória Interna Central', type: 'wall', groupId: 'rooms', position: [2, 0, -1], rotation: [0, Math.PI / 2, 0], params: { length: 14, height: 4.8, thickness: 0.45, hasDoorway: true }, material: 'marble', color: '#e2e8f0' },
      { id: makeId('h', i++), name: 'Porta da Cozinha', type: 'door', groupId: 'doors', position: [2, 0, -1], rotation: [0, Math.PI / 2, 0], params: { width: 2.2, height: 3.4, frameThickness: 0.14, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#92400e', script: 'onInteract: toggleDoor()' },
      { id: makeId('h', i++), name: 'Divisória do Quarto', type: 'wall', groupId: 'rooms', position: [-4, 0, -1], params: { length: 12, height: 4.8, thickness: 0.45, hasDoorway: true }, material: 'marble', color: '#e2e8f0' },
      { id: makeId('h', i++), name: 'Porta do Quarto', type: 'door', groupId: 'doors', position: [-4, 0, -1], params: { width: 2.2, height: 3.4, frameThickness: 0.14, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#92400e', script: 'onInteract: toggleDoor()' },
      // Escada e Telhado / Terraço
      { id: makeId('h', i++), name: 'Escada de Acesso ao Terraço', type: 'stairs', groupId: 'structure', position: [-7.5, 0, 4.5], params: { height: 5, width: 2.6, stepCount: 10, stepDepth: 0.55, hasRailings: true }, material: 'wood', color: '#92400e' },
      { id: makeId('h', i++), name: 'Telhado Duas Águas', type: 'roof', groupId: 'roof', position: [0, 5, 0], params: { roofType: 'gable', length: 21.5, width: 17.5, height: 3.5 }, material: 'brick', color: '#b91c1c' },
    ];

    if (includeFurniture) {
      objects.push(
        // Sala de Estar (frente esquerda)
        { id: makeId('hf', i++), name: 'Sofá da Sala', type: 'furniture', groupId: 'furniture', position: [-3.5, 0.4, 3.2], rotation: [0, Math.PI, 0], params: { kind: 'sofa', accentColor: '#2563eb' }, material: 'wood', color: '#2563eb' },
        { id: makeId('hf', i++), name: 'TV e Rack da Sala', type: 'appliance', groupId: 'furniture', position: [-3.5, 0.4, 6.8], rotation: [0, Math.PI, 0], params: { kind: 'tv' }, material: 'wood', color: '#1e293b' },
        { id: makeId('hf', i++), name: 'Luminária da Sala', type: 'furniture', groupId: 'furniture', position: [-1.0, 0.4, 5.5], params: { kind: 'lamp' }, material: 'metal', color: '#facc15' },
        // Quarto (fundo esquerda)
        { id: makeId('hf', i++), name: 'Cama de Casal', type: 'furniture', groupId: 'furniture', position: [-6.5, 0.4, -5.2], params: { kind: 'bed', accentColor: '#38bdf8' }, material: 'wood', color: '#38bdf8' },
        { id: makeId('hf', i++), name: 'Estante de Livros', type: 'furniture', groupId: 'furniture', position: [-1.5, 0.4, -6.8], params: { kind: 'bookshelf' }, material: 'wood', color: '#78350f' },
        // Cozinha (direita)
        { id: makeId('hf', i++), name: 'Geladeira Inox', type: 'appliance', groupId: 'furniture', position: [8.4, 0.4, -6.2], rotation: [0, -Math.PI / 2, 0], params: { kind: 'fridge' }, material: 'metal', color: '#e2e8f0' },
        { id: makeId('hf', i++), name: 'Fogão 4 Bocas', type: 'appliance', groupId: 'furniture', position: [8.4, 0.4, -3.5], rotation: [0, -Math.PI / 2, 0], params: { kind: 'stove' }, material: 'metal', color: '#cbd5e1' },
        { id: makeId('hf', i++), name: 'Mesa de Jantar', type: 'furniture', groupId: 'furniture', position: [6.0, 0.4, 3.0], params: { kind: 'table' }, material: 'wood', color: '#92400e' },
        { id: makeId('hf', i++), name: 'Cadeira Jantar 1', type: 'furniture', groupId: 'furniture', position: [6.0, 0.4, 1.5], params: { kind: 'chair' }, material: 'wood', color: '#b45309' },
        { id: makeId('hf', i++), name: 'Cadeira Jantar 2', type: 'furniture', groupId: 'furniture', position: [6.0, 0.4, 4.5], rotation: [0, Math.PI, 0], params: { kind: 'chair' }, material: 'wood', color: '#b45309' }
      );
    }

    if (includeVehicle) {
      objects.push({
        id: makeId('hv', i++),
        name: 'Carro da Família (Dirigível)',
        type: 'vehicle',
        groupId: 'vehicles',
        position: [14.5, 0, 4],
        rotation: [0, 0, 0],
        params: { variant: 'sedan' },
        material: 'metal',
        color: '#2563eb',
      });
    }

    return {
      title: customTitle ? `Casa Completa: ${customTitle.slice(0, 28)}` : 'Casa Residencial Mobiliada',
      description: 'Casa funcional com sala, quarto, cozinha, portas articuladas que abrem/fecham, móveis e carro dirigível.',
      style: 'modern',
      groups: [
        { id: 'structure', name: 'Estrutura Principal', color: '#f8fafc' },
        { id: 'rooms', name: 'Cômodos Internos', color: '#e2e8f0' },
        { id: 'doors', name: 'Portas Funcionais', color: '#92400e' },
        { id: 'furniture', name: 'Móveis e Eletrodomésticos', color: '#38bdf8' },
        { id: 'roof', name: 'Telhado', color: '#b91c1c' },
        { id: 'vehicles', name: 'Garagem / Veículo', color: '#2563eb' },
      ],
      objects,
    };
  }

  // 2. DELEGACIA DE POLÍCIA FUNCIONAL COM CELAS, RECEPÇÃO E VIATURA DIRIGÍVEL
  public static buildPoliceStation(includeFurniture = true, includeVehicle = true): AIConstructionPlan {
    let i = 0;
    const objects: AIConstructionPlan['objects'] = [
      { id: makeId('p', i++), name: 'Piso da Delegacia', type: 'floor', groupId: 'structure', position: [0, 0, 0], params: { length: 24, width: 18, thickness: 0.4 }, material: 'marble', color: '#cbd5e1' },
      { id: makeId('p', i++), name: 'Fachada Delegacia com Entrada', type: 'wall', groupId: 'structure', position: [0, 0, 9], params: { length: 24, height: 5.5, thickness: 0.7, hasDoorway: true }, material: 'brick', color: '#1e3a8a' },
      { id: makeId('p', i++), name: 'Porta de Vidro da Delegacia', type: 'door', groupId: 'doors', position: [0, 0, 9], params: { width: 3.0, height: 3.8, frameThickness: 0.16, doorStyle: 'glass', isOpen: false }, material: 'glass', color: '#38bdf8', script: 'onInteract: toggleDoor()' },
      { id: makeId('p', i++), name: 'Parede Traseira Delegacia', type: 'wall', groupId: 'structure', position: [0, 0, -9], params: { length: 24, height: 5.5, thickness: 0.7, hasWindow: true }, material: 'stone', color: '#334155' },
      { id: makeId('p', i++), name: 'Parede Oeste Delegacia', type: 'wall', groupId: 'structure', position: [-12, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 18, height: 5.5, thickness: 0.7, hasWindow: true }, material: 'stone', color: '#475569' },
      { id: makeId('p', i++), name: 'Parede Leste Delegacia', type: 'wall', groupId: 'structure', position: [12, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 18, height: 5.5, thickness: 0.7, hasWindow: true }, material: 'stone', color: '#475569' },
      // Letreiro Neon Policial
      { id: makeId('p', i++), name: 'Faixa Luminosa Polícia', type: 'block', groupId: 'structure', position: [0, 5.6, 9.2], params: { sizeX: 12, sizeY: 0.7, sizeZ: 0.4 }, material: 'neon', color: '#3b82f6' },
      // Sala do Delegado (Lado Esquerdo Fundo)
      { id: makeId('p', i++), name: 'Parede Sala do Delegado', type: 'wall', groupId: 'rooms', position: [-6, 0, -1], params: { length: 11, height: 5.2, thickness: 0.45, hasDoorway: true }, material: 'marble', color: '#e2e8f0' },
      { id: makeId('p', i++), name: 'Porta Sala do Delegado', type: 'door', groupId: 'doors', position: [-6, 0, -1], params: { width: 2.2, height: 3.4, frameThickness: 0.14, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#78350f', script: 'onInteract: toggleDoor()' },
      { id: makeId('p', i++), name: 'Divisória Central Delegacia', type: 'wall', groupId: 'rooms', position: [-0.5, 0, -5], rotation: [0, Math.PI / 2, 0], params: { length: 8, height: 5.2, thickness: 0.45, hasDoorway: false }, material: 'stone', color: '#94a3b8' },
      // Área das Celas (Lado Direito Fundo) com Grades e Porta da Cela
      { id: makeId('p', i++), name: 'Grades da Cela 1', type: 'furniture', groupId: 'cells', position: [3.5, 0.4, -1.5], params: { kind: 'cell_bars', width: 6.0, height: 4.8 }, material: 'metal', color: '#334155' },
      { id: makeId('p', i++), name: 'Portão Gradeado da Cela', type: 'door', groupId: 'doors', position: [9.0, 0, -1.5], params: { width: 2.8, height: 3.8, frameThickness: 0.16, doorStyle: 'cell', isOpen: false }, material: 'metal', color: '#475569', script: 'onInteract: toggleDoor()' },
      { id: makeId('p', i++), name: 'Cobertura da Delegacia', type: 'roof', groupId: 'roof', position: [0, 5.5, 0], params: { roofType: 'flat', length: 25.5, width: 19.5, height: 0.5 }, material: 'metal', color: '#1e293b' },
    ];

    if (includeFurniture) {
      objects.push(
        { id: makeId('pf', i++), name: 'Balcão de Atendimento', type: 'furniture', groupId: 'furniture', position: [-4.5, 0.4, 4.0], params: { kind: 'counter', accentColor: '#1e3a8a' }, material: 'wood', color: '#1e3a8a' },
        { id: makeId('pf', i++), name: 'Mesa e Computador do Delegado', type: 'furniture', groupId: 'furniture', position: [-6.5, 0.4, -5.5], params: { kind: 'computer' }, material: 'wood', color: '#78350f' },
        { id: makeId('pf', i++), name: 'Cadeira do Delegado', type: 'furniture', groupId: 'furniture', position: [-6.5, 0.4, -7.0], params: { kind: 'chair' }, material: 'metal', color: '#1e293b' },
        { id: makeId('pf', i++), name: 'Armários de Evidências', type: 'furniture', groupId: 'furniture', position: [9.5, 0.4, 4.5], rotation: [0, -Math.PI / 2, 0], params: { kind: 'locker' }, material: 'metal', color: '#475569' },
        { id: makeId('pf', i++), name: 'Beliche da Cela', type: 'furniture', groupId: 'cells', position: [9.0, 0.4, -6.5], params: { kind: 'bed', accentColor: '#64748b' }, material: 'metal', color: '#64748b' }
      );
    }

    if (includeVehicle) {
      objects.push({
        id: makeId('pv', i++),
        name: 'Viatura Policial (Dirigível)',
        type: 'vehicle',
        groupId: 'vehicles',
        position: [-9.0, 0, 14.5],
        rotation: [0, Math.PI / 2, 0],
        params: { variant: 'police', hasSiren: true },
        material: 'metal',
        color: '#0f172a',
      });
    }

    return {
      title: 'Delegacia de Polícia Funcional',
      description: 'Delegacia completa com recepção, sala do delegado, cela com grades, portas articuladas e viatura dirigível.',
      style: 'civic',
      groups: [
        { id: 'structure', name: 'Estrutura Principal', color: '#1e3a8a' },
        { id: 'rooms', name: 'Salas Internas', color: '#e2e8f0' },
        { id: 'cells', name: 'Celas de Segurança', color: '#475569' },
        { id: 'doors', name: 'Portas e Portões', color: '#38bdf8' },
        { id: 'furniture', name: 'Mobília Policial', color: '#94a3b8' },
        { id: 'roof', name: 'Cobertura', color: '#1e293b' },
        { id: 'vehicles', name: 'Viaturas', color: '#0f172a' },
      ],
      objects,
    };
  }

  // 3. CORPO DE BOMBEIROS COM GARAGEM DE PORTÃO BASCULANTE, 2º ANDAR E CAMINHÃO DIRIGÍVEL
  public static buildFireStation(includeFurniture = true, includeVehicle = true): AIConstructionPlan {
    let i = 0;
    const objects: AIConstructionPlan['objects'] = [
      { id: makeId('f', i++), name: 'Piso do Quartel', type: 'floor', groupId: 'structure', position: [0, 0, 0], params: { length: 24, width: 20, thickness: 0.4 }, material: 'stone', color: '#475569' },
      // Entrada frontal com vão largo para o caminhão + porta lateral
      { id: makeId('f', i++), name: 'Fachada Baia do Caminhão', type: 'wall', groupId: 'structure', position: [-3.5, 0, 10], params: { length: 17, height: 6.5, thickness: 0.7, hasDoorway: true }, material: 'brick', color: '#b91c1c' },
      { id: makeId('f', i++), name: 'Portão da Garagem Bombeiros', type: 'door', groupId: 'doors', position: [-3.5, 0, 10], params: { width: 5.4, height: 4.8, frameThickness: 0.2, doorStyle: 'garage', isOpen: false }, material: 'metal', color: '#f8fafc', script: 'onInteract: toggleDoor()' },
      { id: makeId('f', i++), name: 'Entrada Lateral Quartel', type: 'wall', groupId: 'structure', position: [8.5, 0, 10], params: { length: 7, height: 6.5, thickness: 0.7, hasDoorway: true }, material: 'brick', color: '#dc2626' },
      { id: makeId('f', i++), name: 'Porta de Serviço Quartel', type: 'door', groupId: 'doors', position: [8.5, 0, 10], params: { width: 2.2, height: 3.4, frameThickness: 0.14, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#facc15', script: 'onInteract: toggleDoor()' },
      { id: makeId('f', i++), name: 'Parede Traseira Quartel', type: 'wall', groupId: 'structure', position: [0, 0, -10], params: { length: 24, height: 6.5, thickness: 0.7, hasWindow: true }, material: 'brick', color: '#b91c1c' },
      { id: makeId('f', i++), name: 'Parede Oeste Quartel', type: 'wall', groupId: 'structure', position: [-12, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 20, height: 6.5, thickness: 0.7, hasWindow: true }, material: 'brick', color: '#b91c1c' },
      { id: makeId('f', i++), name: 'Parede Leste Quartel', type: 'wall', groupId: 'structure', position: [12, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 20, height: 6.5, thickness: 0.7, hasWindow: true }, material: 'brick', color: '#b91c1c' },
      // Mezanino / 2º Andar (Ala de Descanso & Central de Rádio)
      { id: makeId('f', i++), name: 'Piso do Alojamento Superior', type: 'floor', groupId: 'rooms', position: [5.5, 4.4, -3], params: { length: 12, width: 13, thickness: 0.35 }, material: 'planks', color: '#d97706' },
      { id: makeId('f', i++), name: 'Escada para Alojamento', type: 'stairs', groupId: 'rooms', position: [8.5, 0, 5.5], params: { height: 4.5, width: 2.6, stepCount: 9, stepDepth: 0.55, hasRailings: true }, material: 'metal', color: '#94a3b8' },
      { id: makeId('f', i++), name: 'Telhado do Quartel', type: 'roof', groupId: 'roof', position: [0, 6.5, 0], params: { roofType: 'flat', length: 25.5, width: 21.5, height: 0.5 }, material: 'metal', color: '#334155' },
    ];

    if (includeFurniture) {
      objects.push(
        { id: makeId('ff', i++), name: 'Central de Rádio e Computador', type: 'furniture', groupId: 'furniture', position: [7.5, 4.75, -7.5], params: { kind: 'computer' }, material: 'wood', color: '#1e293b' },
        { id: makeId('ff', i++), name: 'Cama do Bombeiro 1', type: 'furniture', groupId: 'furniture', position: [2.2, 4.75, -6.5], params: { kind: 'bed', accentColor: '#dc2626' }, material: 'wood', color: '#dc2626' },
        { id: makeId('ff', i++), name: 'Armários de Equipamentos', type: 'furniture', groupId: 'furniture', position: [10.5, 0.4, -4.0], rotation: [0, -Math.PI / 2, 0], params: { kind: 'locker', color: '#dc2626' }, material: 'metal', color: '#dc2626' },
        { id: makeId('ff', i++), name: 'Hidrante Externo', type: 'furniture', groupId: 'furniture', position: [13.5, 0, 11.5], params: { kind: 'hydrant' }, material: 'metal', color: '#dc2626' }
      );
    }

    if (includeVehicle) {
      objects.push({
        id: makeId('fv', i++),
        name: 'Caminhão de Bombeiros (Dirigível)',
        type: 'vehicle',
        groupId: 'vehicles',
        position: [-3.5, 0, 1.5],
        rotation: [0, 0, 0],
        params: { variant: 'firetruck', hasSiren: true, hasLadder: true },
        material: 'metal',
        color: '#dc2626',
      });
    }

    return {
      title: 'Corpo de Bombeiros Completo',
      description: 'Quartel com portão basculante de garagem, alojamento no mezanino, central de rádio e caminhão de bombeiros dirigível.',
      style: 'emergency',
      groups: [
        { id: 'structure', name: 'Quartel Principal', color: '#b91c1c' },
        { id: 'rooms', name: 'Mezanino e Escada', color: '#d97706' },
        { id: 'doors', name: 'Portões e Portas', color: '#f8fafc' },
        { id: 'furniture', name: 'Equipamentos e Alojamento', color: '#facc15' },
        { id: 'roof', name: 'Cobertura', color: '#334155' },
        { id: 'vehicles', name: 'Viatura de Incêndio', color: '#dc2626' },
      ],
      objects,
    };
  }

  // 4. PRÉDIO COMERCIAL / LOJA COM VITRINE, ESCRITÓRIO E BALCÃO
  public static buildCommercialBuilding(includeFurniture = true, includeVehicle = true): AIConstructionPlan {
    let i = 0;
    const objects: AIConstructionPlan['objects'] = [
      { id: makeId('c', i++), name: 'Piso Comercial Porcelanato', type: 'floor', groupId: 'structure', position: [0, 0, 0], params: { length: 22, width: 16, thickness: 0.4 }, material: 'marble', color: '#f8fafc' },
      { id: makeId('c', i++), name: 'Vitrine Comercial Frontal', type: 'wall', groupId: 'structure', position: [0, 0, 8], params: { length: 22, height: 5.5, thickness: 0.5, hasDoorway: true }, material: 'glass', color: '#7dd3fc' },
      { id: makeId('c', i++), name: 'Porta Dupla de Vidro', type: 'door', groupId: 'doors', position: [0, 0, 8], params: { width: 3.0, height: 3.8, frameThickness: 0.14, doorStyle: 'glass', isOpen: false }, material: 'glass', color: '#38bdf8', script: 'onInteract: toggleDoor()' },
      { id: makeId('c', i++), name: 'Parede Fundo Loja', type: 'wall', groupId: 'structure', position: [0, 0, -8], params: { length: 22, height: 5.5, thickness: 0.6, hasWindow: true }, material: 'marble', color: '#e2e8f0' },
      { id: makeId('c', i++), name: 'Parede Oeste Loja', type: 'wall', groupId: 'structure', position: [-11, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 16, height: 5.5, thickness: 0.6, hasWindow: true }, material: 'marble', color: '#f1f5f9' },
      { id: makeId('c', i++), name: 'Parede Leste Loja', type: 'wall', groupId: 'structure', position: [11, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 16, height: 5.5, thickness: 0.6, hasWindow: true }, material: 'marble', color: '#f1f5f9' },
      // Escritório da Gerência nos fundos
      { id: makeId('c', i++), name: 'Divisória Escritório', type: 'wall', groupId: 'rooms', position: [-4, 0, -2], params: { length: 14, height: 5.2, thickness: 0.4, hasDoorway: true }, material: 'marble', color: '#cbd5e1' },
      { id: makeId('c', i++), name: 'Porta do Escritório', type: 'door', groupId: 'doors', position: [-4, 0, -2], params: { width: 2.0, height: 3.4, frameThickness: 0.14, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#78350f', script: 'onInteract: toggleDoor()' },
      // Letreiro Neon Comercial
      { id: makeId('c', i++), name: 'Letreiro Neon Loja', type: 'block', groupId: 'structure', position: [0, 5.7, 8.3], params: { sizeX: 10, sizeY: 0.8, sizeZ: 0.4 }, material: 'neon', color: '#06b6d4' },
      { id: makeId('c', i++), name: 'Laje Comercial', type: 'roof', groupId: 'roof', position: [0, 5.5, 0], params: { roofType: 'flat', length: 23.5, width: 17.5, height: 0.5 }, material: 'metal', color: '#0f172a' },
    ];

    if (includeFurniture) {
      objects.push(
        { id: makeId('cf', i++), name: 'Balcão de Caixa', type: 'furniture', groupId: 'furniture', position: [5.5, 0.4, 2.5], params: { kind: 'counter', accentColor: '#0284c7' }, material: 'marble', color: '#0284c7' },
        { id: makeId('cf', i++), name: 'Prateleira de Produtos 1', type: 'furniture', groupId: 'furniture', position: [-6.0, 0.4, 3.0], params: { kind: 'bookshelf' }, material: 'wood', color: '#92400e' },
        { id: makeId('cf', i++), name: 'Prateleira de Produtos 2', type: 'furniture', groupId: 'furniture', position: [-6.0, 0.4, 0.5], params: { kind: 'bookshelf' }, material: 'wood', color: '#92400e' },
        { id: makeId('cf', i++), name: 'Mesa Computador Gerência', type: 'furniture', groupId: 'furniture', position: [-5.5, 0.4, -5.5], params: { kind: 'computer' }, material: 'wood', color: '#78350f' },
        { id: makeId('cf', i++), name: 'Sofá de Espera', type: 'furniture', groupId: 'furniture', position: [7.5, 0.4, -5.0], params: { kind: 'sofa', accentColor: '#0ea5e9' }, material: 'wood', color: '#0ea5e9' }
      );
    }

    if (includeVehicle) {
      objects.push({
        id: makeId('cv', i++),
        name: 'SUV de Cliente (Dirigível)',
        type: 'vehicle',
        groupId: 'vehicles',
        position: [13.5, 0, 12.5],
        rotation: [0, Math.PI / 4, 0],
        params: { variant: 'suv' },
        material: 'metal',
        color: '#16a34a',
      });
    }

    return {
      title: 'Prédio Comercial / Loja Moderna',
      description: 'Loja comercial com vitrine envidraçada, balcão de caixa, prateleiras, escritório privado e SUV estacionado.',
      style: 'commercial',
      groups: [
        { id: 'structure', name: 'Fachada e Estrutura', color: '#7dd3fc' },
        { id: 'rooms', name: 'Escritório', color: '#cbd5e1' },
        { id: 'doors', name: 'Portas', color: '#38bdf8' },
        { id: 'furniture', name: 'Móveis e Balcões', color: '#0284c7' },
        { id: 'roof', name: 'Cobertura', color: '#0f172a' },
        { id: 'vehicles', name: 'Estacionamento', color: '#16a34a' },
      ],
      objects,
    };
  }

  // 5. FÁBRICA INDUSTRIAL COM ESTEIRAS/MÁQUINAS, DOCA E SALA DE CONTROLE
  public static buildFactory(includeFurniture = true, includeVehicle = true): AIConstructionPlan {
    let i = 0;
    const objects: AIConstructionPlan['objects'] = [
      { id: makeId('i', i++), name: 'Piso Industrial de Concreto', type: 'floor', groupId: 'structure', position: [0, 0, 0], params: { length: 28, width: 20, thickness: 0.45 }, material: 'stone', color: '#64748b' },
      { id: makeId('i', i++), name: 'Fachada com Doca de Carga', type: 'wall', groupId: 'structure', position: [0, 0, 10], params: { length: 28, height: 7.5, thickness: 0.8, hasDoorway: true }, material: 'metal', color: '#475569' },
      { id: makeId('i', i++), name: 'Portão Industrial da Doca', type: 'door', groupId: 'doors', position: [0, 0, 10], params: { width: 5.5, height: 5.0, frameThickness: 0.2, doorStyle: 'garage', isOpen: false }, material: 'metal', color: '#f59e0b', script: 'onInteract: toggleDoor()' },
      { id: makeId('i', i++), name: 'Parede Fundo Fábrica', type: 'wall', groupId: 'structure', position: [0, 0, -10], params: { length: 28, height: 7.5, thickness: 0.8, hasWindow: true }, material: 'brick', color: '#78350f' },
      { id: makeId('i', i++), name: 'Parede Oeste Fábrica', type: 'wall', groupId: 'structure', position: [-14, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 20, height: 7.5, thickness: 0.8, hasWindow: true }, material: 'metal', color: '#475569' },
      { id: makeId('i', i++), name: 'Parede Leste Fábrica', type: 'wall', groupId: 'structure', position: [14, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 20, height: 7.5, thickness: 0.8, hasWindow: true }, material: 'metal', color: '#475569' },
      // Chaminés Industriais
      { id: makeId('i', i++), name: 'Chaminé Industrial 1', type: 'tower', groupId: 'structure', position: [-10, 0, -8], params: { towerType: 'round', height: 15, radius: 1.5, hasBattlements: false, hasRoof: false }, material: 'brick', color: '#7f1d1d' },
      { id: makeId('i', i++), name: 'Chaminé Industrial 2', type: 'tower', groupId: 'structure', position: [-5, 0, -8], params: { towerType: 'round', height: 15, radius: 1.5, hasBattlements: false, hasRoof: false }, material: 'brick', color: '#7f1d1d' },
      // Sala de Controle Elevada + Escada
      { id: makeId('i', i++), name: 'Plataforma Controle', type: 'floor', groupId: 'rooms', position: [8.5, 4.0, -5.5], params: { length: 10, width: 8, thickness: 0.35 }, material: 'metal', color: '#334155' },
      { id: makeId('i', i++), name: 'Escada Sala de Controle', type: 'stairs', groupId: 'rooms', position: [11.5, 0, 2.0], params: { height: 4.2, width: 2.5, stepCount: 8, stepDepth: 0.55, hasRailings: true }, material: 'metal', color: '#94a3b8' },
      { id: makeId('i', i++), name: 'Telhado Metálico Galpão', type: 'roof', groupId: 'roof', position: [0, 7.5, 0], params: { roofType: 'sloped', length: 29, width: 21, height: 2.5 }, material: 'metal', color: '#334155' },
    ];

    if (includeFurniture) {
      objects.push(
        { id: makeId('if', i++), name: 'Linha de Produção 1', type: 'appliance', groupId: 'machines', position: [-6.5, 0.45, 0], params: { kind: 'machinery', color: '#f59e0b' }, material: 'metal', color: '#f59e0b', script: 'onTick: pulseGlow()' },
        { id: makeId('if', i++), name: 'Linha de Produção 2', type: 'appliance', groupId: 'machines', position: [-6.5, 0.45, -5.5], params: { kind: 'machinery', color: '#f59e0b' }, material: 'metal', color: '#f59e0b' },
        { id: makeId('if', i++), name: 'Computador de Controle', type: 'furniture', groupId: 'machines', position: [8.0, 4.35, -6.5], params: { kind: 'computer' }, material: 'metal', color: '#38bdf8' }
      );
    }

    if (includeVehicle) {
      objects.push({
        id: makeId('iv', i++),
        name: 'Veículo Utilitário da Fábrica',
        type: 'vehicle',
        groupId: 'vehicles',
        position: [0, 0, 15.5],
        rotation: [0, Math.PI / 2, 0],
        params: { variant: 'suv' },
        material: 'metal',
        color: '#f59e0b',
      });
    }

    return {
      title: 'Fábrica Industrial Automatizada',
      description: 'Fábrica completa com doca de carga, portão basculante, máquinas industriais, sala de controle elevada e veículo.',
      style: 'industrial',
      groups: [
        { id: 'structure', name: 'Galpão e Chaminés', color: '#475569' },
        { id: 'rooms', name: 'Sala de Controle', color: '#334155' },
        { id: 'doors', name: 'Portão de Carga', color: '#f59e0b' },
        { id: 'machines', name: 'Maquinário', color: '#eab308' },
        { id: 'roof', name: 'Cobertura', color: '#334155' },
        { id: 'vehicles', name: 'Frota', color: '#f59e0b' },
      ],
      objects,
    };
  }

  // 6. CASTELO MEDIEVAL REAL COM PORTÃO OPERÁVEL E SALÃO DO TRONO
  public static buildCastle(includeFurniture = true): AIConstructionPlan {
    let i = 0;
    const objects: AIConstructionPlan['objects'] = [
      { id: makeId('k', i++), name: 'Pátio Real de Pedra', type: 'floor', groupId: 'floor', position: [0, 0, 0], params: { length: 30, width: 30, thickness: 0.4 }, material: 'stone', color: '#cbd5e1' },
      { id: makeId('k', i++), name: 'Torre Noroeste', type: 'tower', groupId: 'towers', position: [-13, 0, -13], params: { towerType: 'round', height: 13, radius: 3.0, hasBattlements: true, hasRoof: true }, material: 'stone', color: '#64748b' },
      { id: makeId('k', i++), name: 'Torre Nordeste', type: 'tower', groupId: 'towers', position: [13, 0, -13], params: { towerType: 'round', height: 13, radius: 3.0, hasBattlements: true, hasRoof: true }, material: 'stone', color: '#64748b' },
      { id: makeId('k', i++), name: 'Torre Sudoeste', type: 'tower', groupId: 'towers', position: [-13, 0, 13], params: { towerType: 'round', height: 13, radius: 3.0, hasBattlements: true, hasRoof: true }, material: 'stone', color: '#64748b' },
      { id: makeId('k', i++), name: 'Torre Sudeste', type: 'tower', groupId: 'towers', position: [13, 0, 13], params: { towerType: 'round', height: 13, radius: 3.0, hasBattlements: true, hasRoof: true }, material: 'stone', color: '#64748b' },
      { id: makeId('k', i++), name: 'Muralha Norte', type: 'wall', groupId: 'walls', position: [0, 0, -13], params: { length: 22, height: 6.5, thickness: 1.1 }, material: 'stone', color: '#94a3b8' },
      { id: makeId('k', i++), name: 'Muralha Oeste', type: 'wall', groupId: 'walls', position: [-13, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 22, height: 6.5, thickness: 1.1 }, material: 'stone', color: '#94a3b8' },
      { id: makeId('k', i++), name: 'Muralha Leste', type: 'wall', groupId: 'walls', position: [13, 0, 0], rotation: [0, Math.PI / 2, 0], params: { length: 22, height: 6.5, thickness: 1.1 }, material: 'stone', color: '#94a3b8' },
      { id: makeId('k', i++), name: 'Muralha Frontal com Portão', type: 'wall', groupId: 'walls', position: [0, 0, 13], params: { length: 22, height: 6.5, thickness: 1.1, hasDoorway: true }, material: 'stone', color: '#94a3b8' },
      { id: makeId('k', i++), name: 'Portão Real do Castelo', type: 'door', groupId: 'doors', position: [0, 0, 13], params: { width: 3.8, height: 4.4, frameThickness: 0.22, doorStyle: 'gate', isOpen: false }, material: 'metal', color: '#78350f', script: 'onInteract: toggleDoor()' },
      // Torreão Central (Salão do Trono interno caminhável)
      { id: makeId('k', i++), name: 'Fachada do Salão Real', type: 'wall', groupId: 'keep', position: [0, 0, -2], params: { length: 12, height: 6, thickness: 0.8, hasDoorway: true }, material: 'stone', color: '#e2e8f0' },
      { id: makeId('k', i++), name: 'Porta do Salão Real', type: 'door', groupId: 'doors', position: [0, 0, -2], params: { width: 2.8, height: 3.8, frameThickness: 0.16, doorStyle: 'wood', isOpen: false }, material: 'wood', color: '#78350f', script: 'onInteract: toggleDoor()' },
      { id: makeId('k', i++), name: 'Parede Oeste Salão', type: 'wall', groupId: 'keep', position: [-6, 0, -6.5], rotation: [0, Math.PI / 2, 0], params: { length: 9, height: 6, thickness: 0.8, hasWindow: true }, material: 'stone', color: '#e2e8f0' },
      { id: makeId('k', i++), name: 'Parede Leste Salão', type: 'wall', groupId: 'keep', position: [6, 0, -6.5], rotation: [0, Math.PI / 2, 0], params: { length: 9, height: 6, thickness: 0.8, hasWindow: true }, material: 'stone', color: '#e2e8f0' },
      { id: makeId('k', i++), name: 'Telhado do Salão Real', type: 'roof', groupId: 'keep', position: [0, 6, -6.5], params: { roofType: 'pyramid', length: 13, width: 10, height: 4.5 }, material: 'brick', color: '#b91c1c' },
    ];

    if (includeFurniture) {
      objects.push(
        { id: makeId('kf', i++), name: 'Mesa de Banquete Real', type: 'furniture', groupId: 'furniture', position: [0, 0.4, -6.5], params: { kind: 'table' }, material: 'wood', color: '#78350f' },
        { id: makeId('kf', i++), name: 'Trono do Rei', type: 'furniture', groupId: 'furniture', position: [0, 0.4, -9.2], params: { kind: 'chair' }, material: 'metal', color: '#eab308' },
        { id: makeId('kf', i++), name: 'Tocha / Luminária Real 1', type: 'furniture', groupId: 'furniture', position: [-4.2, 0.4, -4.0], params: { kind: 'lamp' }, material: 'metal', color: '#f59e0b' },
        { id: makeId('kf', i++), name: 'Tocha / Luminária Real 2', type: 'furniture', groupId: 'furniture', position: [4.2, 0.4, -4.0], params: { kind: 'lamp' }, material: 'metal', color: '#f59e0b' }
      );
    }

    return {
      title: 'Castelo Medieval Real',
      description: 'Fortaleza completa com 4 torres, muralhas, portão operável, salão do trono mobiliado e pátio navegável.',
      style: 'medieval',
      groups: [
        { id: 'floor', name: 'Pátio', color: '#cbd5e1' },
        { id: 'towers', name: 'Torres', color: '#64748b' },
        { id: 'walls', name: 'Muralhas', color: '#94a3b8' },
        { id: 'keep', name: 'Salão do Trono', color: '#e2e8f0' },
        { id: 'doors', name: 'Portões e Portas', color: '#78350f' },
        { id: 'furniture', name: 'Mobília Real', color: '#eab308' },
      ],
      objects,
    };
  }

  // 7. PACK DE MÓVEIS & ELETRODOMÉSTICOS GERADOS COM IA
  public static buildFurniturePack(promptLower: string): AIConstructionPlan {
    let i = 0;
    if (promptLower.includes('cozinha')) {
      return {
        title: 'Kit Cozinha Completa IA',
        description: 'Eletrodomésticos e mesa de jantar gerados com IA prontos para equipar sua casa.',
        style: 'furniture',
        groups: [{ id: 'furn', name: 'Cozinha IA', color: '#38bdf8' }],
        objects: [
          { id: makeId('fc', i++), name: 'Geladeira Inox', type: 'appliance', groupId: 'furn', position: [-3, 0, -2], params: { kind: 'fridge' }, material: 'metal', color: '#e2e8f0' },
          { id: makeId('fc', i++), name: 'Fogão Moderno', type: 'appliance', groupId: 'furn', position: [-1, 0, -2], params: { kind: 'stove' }, material: 'metal', color: '#cbd5e1' },
          { id: makeId('fc', i++), name: 'Balcão Gourmet', type: 'furniture', groupId: 'furn', position: [2, 0, -2], params: { kind: 'counter', accentColor: '#0284c7' }, material: 'marble', color: '#f8fafc' },
          { id: makeId('fc', i++), name: 'Mesa de Jantar', type: 'furniture', groupId: 'furn', position: [0, 0, 2.5], params: { kind: 'table' }, material: 'wood', color: '#92400e' },
          { id: makeId('fc', i++), name: 'Cadeira 1', type: 'furniture', groupId: 'furn', position: [-1.5, 0, 2.5], rotation: [0, Math.PI / 2, 0], params: { kind: 'chair' }, material: 'wood', color: '#b45309' },
          { id: makeId('fc', i++), name: 'Cadeira 2', type: 'furniture', groupId: 'furn', position: [1.5, 0, 2.5], rotation: [0, -Math.PI / 2, 0], params: { kind: 'chair' }, material: 'wood', color: '#b45309' },
        ],
      };
    }

    if (promptLower.includes('quarto')) {
      return {
        title: 'Kit Quarto Confortável IA',
        description: 'Cama de casal, escrivaninha com computador, estante e luminária.',
        style: 'furniture',
        groups: [{ id: 'furn', name: 'Quarto IA', color: '#8b5cf6' }],
        objects: [
          { id: makeId('fq', i++), name: 'Cama Confortável', type: 'furniture', groupId: 'furn', position: [-2.5, 0, -1], params: { kind: 'bed', accentColor: '#8b5cf6' }, material: 'wood', color: '#8b5cf6' },
          { id: makeId('fq', i++), name: 'Escrivaninha Gamer', type: 'furniture', groupId: 'furn', position: [2.5, 0, -1], params: { kind: 'computer' }, material: 'wood', color: '#1e293b' },
          { id: makeId('fq', i++), name: 'Cadeira Gamer', type: 'furniture', groupId: 'furn', position: [2.5, 0, 0.5], rotation: [0, Math.PI, 0], params: { kind: 'chair' }, material: 'metal', color: '#8b5cf6' },
          { id: makeId('fq', i++), name: 'Estante de Livros', type: 'furniture', groupId: 'furn', position: [-2.5, 0, 3], params: { kind: 'bookshelf' }, material: 'wood', color: '#78350f' },
          { id: makeId('fq', i++), name: 'Luminária de Chão', type: 'furniture', groupId: 'furn', position: [0, 0, -2], params: { kind: 'lamp' }, material: 'metal', color: '#facc15' },
        ],
      };
    }

    return {
      title: 'Conjunto Sala de Estar IA',
      description: 'Sofá, TV panorâmica, estante, mesa de centro e luminária prontos para mobiliar sua casa.',
      style: 'furniture',
      groups: [{ id: 'furn', name: 'Mobília IA', color: '#38bdf8' }],
      objects: [
        { id: makeId('fs', i++), name: 'Sofá Moderno', type: 'furniture', groupId: 'furn', position: [0, 0, -2.5], params: { kind: 'sofa', accentColor: '#2563eb' }, material: 'wood', color: '#2563eb' },
        { id: makeId('fs', i++), name: 'TV Smart com Rack', type: 'appliance', groupId: 'furn', position: [0, 0, 2.5], rotation: [0, Math.PI, 0], params: { kind: 'tv' }, material: 'wood', color: '#1e293b' },
        { id: makeId('fs', i++), name: 'Mesa de Centro', type: 'furniture', groupId: 'furn', position: [0, 0, 0], params: { kind: 'table' }, material: 'wood', color: '#78350f' },
        { id: makeId('fs', i++), name: 'Poltrona Lateral', type: 'furniture', groupId: 'furn', position: [-3.2, 0, 0], rotation: [0, Math.PI / 2, 0], params: { kind: 'chair' }, material: 'wood', color: '#2563eb' },
        { id: makeId('fs', i++), name: 'Luminária Ambiente', type: 'furniture', groupId: 'furn', position: [3.0, 0, -2.5], params: { kind: 'lamp' }, material: 'metal', color: '#facc15' },
      ],
    };
  }

  // 8. CARROS DIRIGÍVEIS COM INTERIOR E BANCO
  public static buildVehicleShowroom(promptLower: string): AIConstructionPlan {
    let variant: 'sedan' | 'police' | 'firetruck' | 'sport' | 'suv' | 'buggy' = 'sedan';
    let color = '#2563eb';
    let title = 'Carro Sedan Dirigível';

    if (promptLower.includes('polícia') || promptLower.includes('policia') || promptLower.includes('viatura')) {
      variant = 'police';
      color = '#0f172a';
      title = 'Viatura Policial Dirigível';
    } else if (promptLower.includes('bombeiro') || promptLower.includes('caminhão') || promptLower.includes('caminhao')) {
      variant = 'firetruck';
      color = '#dc2626';
      title = 'Caminhão de Bombeiros Dirigível';
    } else if (promptLower.includes('esportivo') || promptLower.includes('corrida') || promptLower.includes('ferrari') || promptLower.includes('sport')) {
      variant = 'sport';
      color = '#f97316';
      title = 'Carro Esportivo Turbo';
    } else if (promptLower.includes('suv') || promptLower.includes('jipe')) {
      variant = 'suv';
      color = '#16a34a';
      title = 'SUV 4x4 Urbano';
    } else if (promptLower.includes('buggy')) {
      variant = 'buggy';
      color = '#ef4444';
      title = 'Buggy Offroad';
    }

    return {
      title,
      description: 'Veículo funcional com interior detalhado, painel, volante e banco do motorista. Pressione [E] no modo Testar para dirigir!',
      style: 'vehicle',
      groups: [{ id: 'veh', name: 'Veículos Dirigíveis', color }],
      objects: [
        {
          id: makeId('vh', 0),
          name: title,
          type: 'vehicle',
          groupId: 'veh',
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          params: { variant, hasSiren: variant === 'police' || variant === 'firetruck', hasLadder: variant === 'firetruck' },
          material: 'metal',
          color,
        },
      ],
    };
  }
}
