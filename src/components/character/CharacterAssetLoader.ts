/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export type CharacterAssetLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CharacterAssetLoadState {
  key: string;
  url: string;
  status: CharacterAssetLoadStatus;
  progress: number; // 0 to 1
  error: string | null;
  loadedAt: number | null;
}

export interface LoadCharacterAssetOptions {
  /** Optional explicit cache key (defaults to normalized url). */
  cacheKey?: string;
  /** Attach DRACOLoader when compressed GLB assets may be loaded (default: true). */
  useDraco?: boolean;
  /** Optional override for DRACO decoder path. */
  dracoDecoderPath?: string;
  /** Force bypass cache and reload from network. */
  forceReload?: boolean;
}

export interface CachedCharacterAsset {
  key: string;
  url: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  gltf?: GLTF;
  boundingBox: THREE.Box3;
  rawSize: THREE.Vector3;
  loadedAt: number;
}

export type CharacterAssetStateListener = (state: CharacterAssetLoadState) => void;

const DEFAULT_DRACO_DECODER_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

function disposeObjectResources(root: THREE.Object3D) {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of materials) {
      if (!mat) continue;
      for (const value of Object.values(mat)) {
        if (value && typeof value === 'object' && (value as THREE.Texture).isTexture) {
          (value as THREE.Texture).dispose();
        }
      }
      mat.dispose();
    }
  });
}

function normalizeUrlKey(url: string, explicitKey?: string): string {
  return (explicitKey || url).trim();
}

function prepareLoadedScene(scene: THREE.Group): {
  boundingBox: THREE.Box3;
  rawSize: THREE.Vector3;
} {
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (!mat) return;
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map && std.map.colorSpace !== THREE.SRGBColorSpace) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.needsUpdate = true;
        }
      });
    }
  });

  const boundingBox = new THREE.Box3().setFromObject(scene);
  const rawSize = new THREE.Vector3();
  if (!boundingBox.isEmpty()) {
    boundingBox.getSize(rawSize);
  }
  return { boundingBox, rawSize };
}

class CharacterAssetLoaderService {
  private cache = new Map<string, CachedCharacterAsset>();
  private inFlight = new Map<string, Promise<CachedCharacterAsset>>();
  private states = new Map<string, CharacterAssetLoadState>();
  private listeners = new Set<CharacterAssetStateListener>();

  private dracoDecoderPath: string = DEFAULT_DRACO_DECODER_PATH;
  private dracoLoader: DRACOLoader | null = null;
  private gltfLoaderPlain: GLTFLoader | null = null;
  private gltfLoaderDraco: GLTFLoader | null = null;

  public configure(options: { dracoDecoderPath?: string }) {
    if (options.dracoDecoderPath && options.dracoDecoderPath !== this.dracoDecoderPath) {
      this.dracoDecoderPath = options.dracoDecoderPath;
      if (this.dracoLoader) {
        this.dracoLoader.dispose();
        this.dracoLoader = null;
        this.gltfLoaderDraco = null;
      }
    }
  }

  private getLoader(useDraco: boolean): GLTFLoader {
    if (!useDraco) {
      if (!this.gltfLoaderPlain) {
        this.gltfLoaderPlain = new GLTFLoader();
      }
      return this.gltfLoaderPlain;
    }

    if (!this.dracoLoader) {
      this.dracoLoader = new DRACOLoader();
      this.dracoLoader.setDecoderPath(this.dracoDecoderPath);
    }

    if (!this.gltfLoaderDraco) {
      this.gltfLoaderDraco = new GLTFLoader();
      this.gltfLoaderDraco.setDRACOLoader(this.dracoLoader);
    }

    return this.gltfLoaderDraco;
  }

  private updateState(next: CharacterAssetLoadState) {
    this.states.set(next.key, next);
    this.listeners.forEach((listener) => {
      try {
        listener(next);
      } catch {
        // Ignore subscriber UI errors
      }
    });
  }

  public getLoadState(keyOrUrl: string): CharacterAssetLoadState {
    const key = normalizeUrlKey(keyOrUrl);
    return (
      this.states.get(key) || {
        key,
        url: keyOrUrl,
        status: 'idle',
        progress: 0,
        error: null,
        loadedAt: null,
      }
    );
  }

  public subscribeLoadState(listener: CharacterAssetStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public isCached(keyOrUrl: string): boolean {
    return this.cache.has(normalizeUrlKey(keyOrUrl));
  }

  public getCachedAsset(keyOrUrl: string): CachedCharacterAsset | null {
    return this.cache.get(normalizeUrlKey(keyOrUrl)) || null;
  }

  /**
   * Loads a GLB/GLTF character asset with caching, deduplication, optional DRACO support,
   * and observable loading/error states.
   */
  public async loadCharacterAsset(
    url: string,
    options: LoadCharacterAssetOptions = {}
  ): Promise<CachedCharacterAsset> {
    const key = normalizeUrlKey(url, options.cacheKey);

    if (!options.forceReload) {
      const cached = this.cache.get(key);
      if (cached) {
        this.updateState({
          key,
          url,
          status: 'ready',
          progress: 1,
          error: null,
          loadedAt: cached.loadedAt,
        });
        return cached;
      }

      const pending = this.inFlight.get(key);
      if (pending) {
        return pending;
      }
    }

    if (options.dracoDecoderPath) {
      this.configure({ dracoDecoderPath: options.dracoDecoderPath });
    }

    const useDraco = options.useDraco !== false;
    const loader = this.getLoader(useDraco);

    this.updateState({
      key,
      url,
      status: 'loading',
      progress: 0,
      error: null,
      loadedAt: null,
    });

    const loadPromise = new Promise<CachedCharacterAsset>((resolve, reject) => {
      const handleError = (err: unknown) => {
        const message = err instanceof Error ? err.message : String(err || 'Failed to load GLB/GLTF asset');
        this.inFlight.delete(key);
        this.updateState({
          key,
          url,
          status: 'error',
          progress: 0,
          error: message,
          loadedAt: null,
        });
        reject(err instanceof Error ? err : new Error(message));
      };

      try {
        loader.load(
          url,
          (gltf) => {
            const { boundingBox, rawSize } = prepareLoadedScene(gltf.scene);
            const loadedAt = Date.now();
            const asset: CachedCharacterAsset = {
              key,
              url,
              scene: gltf.scene,
              animations: gltf.animations || [],
              gltf,
              boundingBox,
              rawSize,
              loadedAt,
            };

            this.cache.set(key, asset);
            this.inFlight.delete(key);
            this.updateState({
              key,
              url,
              status: 'ready',
              progress: 1,
              error: null,
              loadedAt,
            });
            resolve(asset);
          },
          (progressEvent) => {
            const progress =
              progressEvent && progressEvent.total > 0
                ? Math.min(0.99, progressEvent.loaded / progressEvent.total)
                : 0;
            this.updateState({
              key,
              url,
              status: 'loading',
              progress,
              error: null,
              loadedAt: null,
            });
          },
          handleError
        );
      } catch (err) {
        handleError(err);
      }
    });

    this.inFlight.set(key, loadPromise);
    return loadPromise;
  }

  /**
   * Parses an in-memory GLB/GLTF ArrayBuffer or JSON string into the same cache pipeline.
   * Useful for user-uploaded models, Blob payloads, and automated verification.
   */
  public async parseCharacterAsset(
    key: string,
    data: ArrayBuffer | string,
    options: { resourcePath?: string; useDraco?: boolean } = {}
  ): Promise<CachedCharacterAsset> {
    const normalizedKey = normalizeUrlKey(key);
    const loader = this.getLoader(options.useDraco !== false);

    this.updateState({
      key: normalizedKey,
      url: normalizedKey,
      status: 'loading',
      progress: 0.5,
      error: null,
      loadedAt: null,
    });

    return new Promise<CachedCharacterAsset>((resolve, reject) => {
      const handleError = (err: unknown) => {
        const message = err instanceof Error ? err.message : String(err || 'Failed to parse GLB/GLTF payload');
        this.updateState({
          key: normalizedKey,
          url: normalizedKey,
          status: 'error',
          progress: 0,
          error: message,
          loadedAt: null,
        });
        reject(err instanceof Error ? err : new Error(message));
      };

      try {
        loader.parse(
          data,
          options.resourcePath || '',
          (gltf) => {
            const { boundingBox, rawSize } = prepareLoadedScene(gltf.scene);
            const loadedAt = Date.now();
            const asset: CachedCharacterAsset = {
              key: normalizedKey,
              url: normalizedKey,
              scene: gltf.scene,
              animations: gltf.animations || [],
              gltf,
              boundingBox,
              rawSize,
              loadedAt,
            };
            this.cache.set(normalizedKey, asset);
            this.updateState({
              key: normalizedKey,
              url: normalizedKey,
              status: 'ready',
              progress: 1,
              error: null,
              loadedAt,
            });
            resolve(asset);
          },
          handleError
        );
      } catch (err) {
        handleError(err);
      }
    });
  }

  /**
   * Clones a cached character scene using SkeletonUtils.clone so skinned meshes
   * and bone hierarchies remain isolated per character instance.
   */
  public cloneAssetScene(asset: CachedCharacterAsset): THREE.Object3D {
    const cloned = SkeletonUtils.clone(asset.scene);
    cloned.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });
    return cloned;
  }

  /**
   * Preloads one character GLB/GLTF asset into cache.
   */
  public preloadCharacterAsset(
    url: string,
    options: LoadCharacterAssetOptions = {}
  ): Promise<CachedCharacterAsset> {
    return this.loadCharacterAsset(url, options);
  }

  /**
   * Preloads multiple character GLB/GLTF assets concurrently without aborting on individual failures.
   */
  public preloadCharacterAssets(
    entries: Array<{ url: string; options?: LoadCharacterAssetOptions }>
  ): Promise<PromiseSettledResult<CachedCharacterAsset>[]> {
    return Promise.allSettled(
      entries.map((entry) => this.loadCharacterAsset(entry.url, entry.options))
    );
  }

  public evictAsset(keyOrUrl: string) {
    const key = normalizeUrlKey(keyOrUrl);
    const cached = this.cache.get(key);
    if (cached) {
      disposeObjectResources(cached.scene);
      this.cache.delete(key);
    }
    this.states.delete(key);
  }

  public clearCache() {
    this.cache.forEach((cached) => disposeObjectResources(cached.scene));
    this.cache.clear();
    this.inFlight.clear();
    this.states.clear();
  }

  public dispose() {
    this.clearCache();
    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
    }
    this.gltfLoaderPlain = null;
    this.gltfLoaderDraco = null;
    this.listeners.clear();
  }
}

export const characterAssetLoader = new CharacterAssetLoaderService();
export { CharacterAssetLoaderService };
