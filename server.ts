import express from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import { ProceduralArchitect } from './src/services/proceduralArchitect.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (apiKey) {
  aiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * AI Construction Generation Endpoint
 * Supports multi-room functional buildings, operable doors, furniture/appliances, and drivable vehicles.
 */
app.post('/api/ai/generate-construction', async (req, res) => {
  const { prompt, includeFurniture = true, includeVehicle = true, mode = 'auto' } = req.body || {};

  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  // If Gemini API is available, request structured scene plan using gemini-4-hydrogen
  if (aiClient && apiKey) {
    try {
      const systemInstruction = `You are an expert 3D game architect and level designer for CLIMBIES: THE BUILDERS Studio (a Roblox Studio-style 3D game builder).
Convert the user's request into a complete, navigable, playable 3D scene in Brazilian Portuguese (PT-BR) for object names/titles/descriptions.

CRITICAL ARCHITECTURAL RULES:
1. Ground level is Y = 0. X/Z are horizontal coordinates.
2. Buildings MUST have navigable interiors with usable rooms! Never build solid un-enterable boxes.
   - Use "floor" for ground and 2nd-story floors.
   - Use "wall" with "hasDoorway: true" at entrances and interior room dividers, AND place a matching "door" object at the exact same position & rotation with operable "doorStyle" ("wood" | "glass" | "garage" | "gate" | "cell") and "script": "onInteract: toggleDoor()".
   - Use "wall" with "hasWindow: true" for windows.
   - Use "stairs" when creating a 2nd floor or elevated platform.
3. Optional interior furniture & appliances (includeFurniture=${includeFurniture}):
   - Use type "furniture" or "appliance" with params.kind from: "sofa", "bed", "table", "chair", "desk", "computer", "fridge", "stove", "tv", "bookshelf", "counter", "cell_bars", "locker", "lamp", "machinery", "hydrant".
   - Place furniture inside rooms at floor top Y (typically Y = 0.4) WITHOUT blocking doorways.
4. Optional drivable cars (includeVehicle=${includeVehicle}):
   - Use type "vehicle" with params.variant from: "sedan", "police", "firetruck", "sport", "suv", "buggy".
   - Place cars outside on Y = 0 or inside a wide garage bay.
5. Supported parametric types:
   - "wall": { length, height, thickness, hasDoorway?, hasWindow? }
   - "floor": { length, width, thickness }
   - "roof": { roofType: "gable"|"flat"|"pyramid"|"sloped"|"curved", length, width, height, overhang? }
   - "stairs": { height, width, stepCount, stepDepth?, hasRailings? }
   - "tower": { towerType: "round"|"square"|"octagonal", height, radius, hasBattlements?, hasRoof? }
   - "door" | "window": { width, height, frameThickness, doorStyle?, isOpen? }
   - "pillar": { pillarType: "round"|"square", height, radius }
   - "bridge": { length, width }
   - "fence": { length, height, postCount? }
   - "furniture" | "appliance": { kind, accentColor? }
   - "vehicle": { variant, hasSiren?, hasLadder? }
   - "block": { sizeX, sizeY, sizeZ }
   - "light": { height }
   - "spawn": {}

Materials: "stone", "brick", "wood", "planks", "glass", "metal", "neon", "grass", "marble", "obsidian".
Generation mode hint: ${mode}. Provide 8 to 20 logically aligned objects.`;

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), 25000)
      );

      const response = await Promise.race([
        aiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Pedido do criador: "${prompt}". Incluir móveis: ${includeFurniture}. Incluir veículos dirigíveis: ${includeVehicle}.`,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                style: { type: Type.STRING },
                groups: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      name: { type: Type.STRING },
                      color: { type: Type.STRING },
                    },
                    required: ['id', 'name'],
                  },
                },
                objects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      name: { type: Type.STRING },
                      type: {
                        type: Type.STRING,
                        enum: [
                          'wall',
                          'floor',
                          'roof',
                          'stairs',
                          'tower',
                          'door',
                          'window',
                          'pillar',
                          'bridge',
                          'fence',
                          'furniture',
                          'appliance',
                          'vehicle',
                          'light',
                          'spawn',
                          'block',
                        ],
                      },
                      groupId: { type: Type.STRING },
                      position: {
                        type: Type.ARRAY,
                        items: { type: Type.NUMBER },
                        description: '[x, y, z] coordinates',
                      },
                      rotation: {
                        type: Type.ARRAY,
                        items: { type: Type.NUMBER },
                        description: '[rx, ry, rz] radians',
                      },
                      params: {
                        type: Type.OBJECT,
                        properties: {
                          length: { type: Type.NUMBER },
                          width: { type: Type.NUMBER },
                          height: { type: Type.NUMBER },
                          thickness: { type: Type.NUMBER },
                          radius: { type: Type.NUMBER },
                          stepCount: { type: Type.NUMBER },
                          stepDepth: { type: Type.NUMBER },
                          frameThickness: { type: Type.NUMBER },
                          sizeX: { type: Type.NUMBER },
                          sizeY: { type: Type.NUMBER },
                          sizeZ: { type: Type.NUMBER },
                          hasDoorway: { type: Type.BOOLEAN },
                          hasWindow: { type: Type.BOOLEAN },
                          hasBattlements: { type: Type.BOOLEAN },
                          hasRoof: { type: Type.BOOLEAN },
                          hasRailings: { type: Type.BOOLEAN },
                          isOpen: { type: Type.BOOLEAN },
                          hasSiren: { type: Type.BOOLEAN },
                          hasLadder: { type: Type.BOOLEAN },
                          roofType: { type: Type.STRING },
                          towerType: { type: Type.STRING },
                          pillarType: { type: Type.STRING },
                          doorStyle: { type: Type.STRING },
                          kind: { type: Type.STRING },
                          variant: { type: Type.STRING },
                          accentColor: { type: Type.STRING },
                        },
                      },
                      material: {
                        type: Type.STRING,
                        enum: ['stone', 'brick', 'wood', 'planks', 'glass', 'metal', 'neon', 'grass', 'marble', 'obsidian'],
                      },
                      color: { type: Type.STRING },
                      script: { type: Type.STRING },
                    },
                    required: ['id', 'name', 'type', 'groupId', 'position', 'params', 'material', 'color'],
                  },
                },
              },
              required: ['title', 'description', 'groups', 'objects'],
            },
          },
        }),
        timeoutPromise,
      ]);

      const text = response.text;
      if (text) {
        const plan = JSON.parse(text);
        if (plan && plan.objects && plan.objects.length > 0) {
          return res.json(plan);
        }
      }
    } catch (err: any) {
      console.log('ProceduralArchitect fallback used:', err?.message || 'upstream notice');
    }
  }

  // Fallback to rich multi-room procedural architect
  const plan = ProceduralArchitect.generateFromPrompt(prompt, {
    includeFurniture,
    includeVehicle,
    mode,
  });
  return res.json(plan);
});

// Mount Vite in middleware mode for dev, or serve built dist in production
async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Climbies Studio server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
