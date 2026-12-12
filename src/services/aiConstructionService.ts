import { AIConstructionPlan } from '../types/studio';
import { GenerationOptions, ProceduralArchitect } from './proceduralArchitect';

/**
 * Service communicating with the server-side Gemini endpoint (/api/ai/generate-construction)
 * and providing immediate, complete procedural generation for buildings, furniture, and vehicles.
 */
export class AIConstructionService {
  public static async generateConstruction(
    prompt: string,
    options: GenerationOptions = {}
  ): Promise<AIConstructionPlan> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 28000);

      const response = await fetch('/api/ai/generate-construction', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          includeFurniture: options.includeFurniture !== false,
          includeVehicle: options.includeVehicle !== false,
          mode: options.mode || 'auto',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      if (data && data.objects && Array.isArray(data.objects) && data.objects.length > 0) {
        return this.sanitizePlan(data);
      }

      return ProceduralArchitect.generateFromPrompt(prompt, options);
    } catch (error) {
      console.warn('AI Construction fallback triggered:', error);
      return ProceduralArchitect.generateFromPrompt(prompt, options);
    }
  }

  private static sanitizePlan(plan: any): AIConstructionPlan {
    const validObjects = (plan.objects || [])
      .filter((o: any) => o && typeof o === 'object')
      .map((o: any, index: number) => ({
        id: String(o.id || `ai_${Date.now()}_${index}`),
        name: String(o.name || `Peça ${index + 1}`),
        type: o.type || 'block',
        groupId: String(o.groupId || 'main'),
        position: Array.isArray(o.position) && o.position.length === 3
          ? [Number(o.position[0]) || 0, Number(o.position[1]) || 0, Number(o.position[2]) || 0] as [number, number, number]
          : [0, 0, 0] as [number, number, number],
        rotation: Array.isArray(o.rotation) && o.rotation.length === 3
          ? [Number(o.rotation[0]) || 0, Number(o.rotation[1]) || 0, Number(o.rotation[2]) || 0] as [number, number, number]
          : [0, 0, 0] as [number, number, number],
        scale: Array.isArray(o.scale) && o.scale.length === 3
          ? [Number(o.scale[0]) || 1, Number(o.scale[1]) || 1, Number(o.scale[2]) || 1] as [number, number, number]
          : [1, 1, 1] as [number, number, number],
        params: o.params && typeof o.params === 'object' ? o.params : {},
        material: o.material || 'stone',
        color: typeof o.color === 'string' && o.color.startsWith('#') ? o.color : '#94a3b8',
        script: typeof o.script === 'string' ? o.script : undefined,
        scriptEnabled: o.scriptEnabled !== false,
      }));

    return {
      title: String(plan.title || 'Construção IA'),
      description: String(plan.description || 'Estrutura gerada por IA.'),
      style: String(plan.style || 'custom'),
      groups: Array.isArray(plan.groups) && plan.groups.length > 0
        ? plan.groups
        : [{ id: 'main', name: 'Estrutura Principal', color: '#38bdf8' }],
      objects: validObjects,
    };
  }
}
