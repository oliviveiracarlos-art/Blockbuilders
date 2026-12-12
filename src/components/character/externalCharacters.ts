/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AvatarConfig, OfficialCharacterId } from '../../types/game';
import {
  CachedCharacterAsset,
  characterAssetLoader,
  LoadCharacterAssetOptions,
} from './CharacterAssetLoader';
import {
  createExternalCharacterRig,
  ExternalCharacterRig,
  ExternalCharacterRigOptions,
} from './ExternalCharacterAdapter';
import { CharacterRig, createCharacter } from './CharacterMesh';

export interface ExternalCharacterSpec {
  /** Official character slot being prepared or tested (e.g. 'char6' for Lucas). */
  characterId: OfficialCharacterId;
  /** Human-readable label for diagnostics/testing. */
  label: string;
  /** External GLB/GLTF URL (only fetched when `enabled` is true or explicitly loaded). */
  modelUrl: string;
  /** Kept false by default so the procedural rig remains the active working backup. */
  enabled: boolean;
  /** Optional loader flags (DRACO compression, cache key, etc.). */
  loaderOptions?: LoadCharacterAssetOptions;
  /** Adapter normalization, animation clip mapping, bone mapping & socket offsets. */
  adapterOptions?: ExternalCharacterRigOptions;
}

/**
 * Single-character test preparation registry before migrating all 7 official characters.
 * Set `enabled: true` and place a real GLB file at `modelUrl` (or call `setExternalCharacterOverride`)
 * to test an external 3D model without modifying gameplay, physics, or the remaining 6 characters.
 */
export const EXTERNAL_TEST_CHARACTER_SPEC: ExternalCharacterSpec = {
  characterId: 'char6',
  label: 'Test Character Slot (Lucas GLB Pipeline)',
  modelUrl: '/assets/models/characters/test_character.glb',
  enabled: false,
  loaderOptions: {
    cacheKey: 'external_test_char6',
    useDraco: true,
  },
  adapterOptions: {
    targetHeight: 3.85,
    crossFadeDuration: 0.18,
    clipMapping: {
      idle: ['Idle', 'idle'],
      walk: ['Walk', 'walk'],
      run: ['Run', 'run'],
      jump: ['Jump', 'jump'],
      attack: ['Attack', 'attack'],
      dance: ['Dance', 'dance'],
      wave: ['Wave', 'wave'],
      cheer: ['Cheer', 'cheer'],
      sit: ['Sit', 'sit'],
    },
  },
};

const runtimeOverrides = new Map<OfficialCharacterId, ExternalCharacterSpec>();

export function setExternalCharacterOverride(
  characterId: OfficialCharacterId,
  spec: ExternalCharacterSpec | null
) {
  if (!spec) {
    runtimeOverrides.delete(characterId);
  } else {
    runtimeOverrides.set(characterId, spec);
  }
}

export function getExternalCharacterSpec(
  characterId?: OfficialCharacterId | string | null
): ExternalCharacterSpec | null {
  if (!characterId) return null;
  const id = characterId as OfficialCharacterId;
  const override = runtimeOverrides.get(id);
  if (override) return override;
  if (EXTERNAL_TEST_CHARACTER_SPEC.characterId === id) {
    return EXTERNAL_TEST_CHARACTER_SPEC;
  }
  return null;
}

export function getEnabledExternalCharacterSpec(
  characterId?: OfficialCharacterId | string | null
): ExternalCharacterSpec | null {
  const spec = getExternalCharacterSpec(characterId);
  return spec && spec.enabled && spec.modelUrl ? spec : null;
}

/**
 * Preloads the single prepared test character only when enabled (or when an explicit override is passed).
 * Never fetches unconfigured/missing files automatically on startup.
 */
export async function preloadSingleTestCharacter(
  overrideUrl?: string
): Promise<CachedCharacterAsset | null> {
  const url = overrideUrl || (EXTERNAL_TEST_CHARACTER_SPEC.enabled ? EXTERNAL_TEST_CHARACTER_SPEC.modelUrl : '');
  if (!url) return null;
  return characterAssetLoader.preloadCharacterAsset(url, EXTERNAL_TEST_CHARACTER_SPEC.loaderOptions);
}

/**
 * Builds an external CharacterRig from a URL or spec, falling back cleanly to the procedural
 * CharacterMesh backup if loading or parsing fails.
 */
export async function createCharacterWithExternalFallback(
  config: AvatarConfig,
  source: string | ExternalCharacterSpec
): Promise<{ rig: CharacterRig; usedExternal: boolean; error?: string }> {
  const url = typeof source === 'string' ? source : source.modelUrl;
  const loaderOpts = typeof source === 'string' ? { useDraco: true } : source.loaderOptions;
  const adapterOpts = typeof source === 'string' ? {} : source.adapterOptions;

  try {
    const asset = await characterAssetLoader.loadCharacterAsset(url, loaderOpts);
    const rig: ExternalCharacterRig = createExternalCharacterRig(asset, config, adapterOpts);
    return { rig, usedExternal: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      rig: createCharacter(config),
      usedExternal: false,
      error: message,
    };
  }
}
