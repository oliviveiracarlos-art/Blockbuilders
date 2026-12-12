/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { WeatherCondition } from '../types/game';

interface WeatherPreset {
  topColor: THREE.Color;
  horizonColor: THREE.Color;
  bottomColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  dirLightColor: THREE.Color;
  dirLightIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  starsVisibility: number;
  rainIntensity: number;
  cloudOpacity: number;
}

export class DynamicSkybox {
  public group: THREE.Group;
  private scene: THREE.Scene;
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // Weather State
  public currentCondition: WeatherCondition = 'day';
  public isAutoCycling: boolean = true;
  private cycleTime: number = 0; // 0 to 1 full loop
  private cycleDuration: number = 180; // 3 minutes full natural cycle
  public onWeatherChange?: (condition: WeatherCondition, isAuto: boolean) => void;

  // Three.js Objects
  private skyDome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private rainPoints: THREE.Points;
  private rainGeometry: THREE.BufferGeometry;
  private rainPositions: Float32Array;
  private numRainDrops = 1800;

  // Lightning system
  private nextLightningTime: number = 12;
  private isFlashing: boolean = false;
  private flashTimer: number = 0;

  // Interpolated visual values
  private currentTopColor = new THREE.Color(0x1d4ed8);
  private currentHorizonColor = new THREE.Color(0x7dd3fc);
  private currentBottomColor = new THREE.Color(0xbae6fd);
  private currentFogColor = new THREE.Color(0x38bdf8);
  private currentFogDensity = 0.0035;
  private currentDirColor = new THREE.Color(0xfffbeb);
  private currentDirIntensity = 1.45;
  private currentHemiSky = new THREE.Color(0xffffff);
  private currentHemiGround = new THREE.Color(0x1e293b);
  private currentHemiIntensity = 0.75;
  private currentStars = 0.0;
  private currentRain = 0.0;
  private currentCloud = 0.45;

  private targetPreset!: WeatherPreset;
  private dawnOverride: number | null = null;

  constructor(scene: THREE.Scene, dirLight: THREE.DirectionalLight, hemiLight: THREE.HemisphereLight) {
    this.scene = scene;
    this.dirLight = dirLight;
    this.hemiLight = hemiLight;
    this.group = new THREE.Group();
    this.group.name = 'DynamicSkybox';

    // 1. Procedural Sky Dome
    this.skyDome = this.createSkyDome();
    this.group.add(this.skyDome);

    // 2. Sun & Moon meshes
    this.sunMesh = this.createSun();
    this.moonMesh = this.createMoon();
    this.group.add(this.sunMesh);
    this.group.add(this.moonMesh);

    // 3. Rain Particle System
    const { points, geometry, positions } = this.createRainSystem();
    this.rainPoints = points;
    this.rainGeometry = geometry;
    this.rainPositions = positions;
    this.group.add(this.rainPoints);

    this.scene.add(this.group);

    // Set initial preset
    this.setCondition('day', false);
  }

  private createSkyDome(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
    const geometry = new THREE.SphereGeometry(650, 32, 20);

    const vertexShader = `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform float uStarsVisibility;
      uniform float uRainIntensity;
      uniform float uTime;
      varying vec3 vWorldPosition;

      // Pseudo-random star noise
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = dir.y; // -1 to 1

        // Smooth atmospheric vertical gradient
        vec3 skyColor;
        if (h > 0.0) {
          skyColor = mix(uHorizonColor, uTopColor, pow(h, 0.7));
        } else {
          skyColor = mix(uHorizonColor, uBottomColor, pow(abs(h), 0.6));
        }

        // Starfield layer (visible during night)
        if (uStarsVisibility > 0.01 && h > 0.08) {
          vec2 starCoord = floor(dir.xz / (dir.y + 0.1) * 350.0);
          float n = hash(starCoord);
          if (n > 0.985) {
            float twinkle = sin(uTime * 3.0 + n * 6.28) * 0.3 + 0.7;
            skyColor += vec3(twinkle * uStarsVisibility * (n - 0.985) * 60.0);
          }
        }

        // Storm cloud noise streaks (visible during rain)
        if (uRainIntensity > 0.05 && h > 0.0) {
          float cloudNoise = sin(dir.x * 6.0 + uTime * 0.1) * cos(dir.z * 6.0 + uTime * 0.12);
          skyColor = mix(skyColor, vec3(0.12, 0.15, 0.22), clamp(cloudNoise * 0.3 * uRainIntensity, 0.0, 0.5));
        }

        gl_FragColor = vec4(skyColor, 1.0);
      }
    `;

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTopColor: { value: this.currentTopColor },
        uHorizonColor: { value: this.currentHorizonColor },
        uBottomColor: { value: this.currentBottomColor },
        uStarsVisibility: { value: 0.0 },
        uRainIntensity: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });

    return new THREE.Mesh(geometry, material);
  }

  private createSun(): THREE.Mesh {
    const sunGeo = new THREE.SphereGeometry(22, 16, 16);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xfff6b8,
      fog: false,
    });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(0, 300, 200);
    return sun;
  }

  private createMoon(): THREE.Mesh {
    const moonGeo = new THREE.SphereGeometry(18, 16, 16);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      fog: false,
    });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(0, -300, -200);
    return moon;
  }

  private createRainSystem() {
    const positions = new Float32Array(this.numRainDrops * 3);
    const spread = 75;

    for (let i = 0; i < this.numRainDrops; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = Math.random() * 50;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.75,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const points = new THREE.Points(geometry, material);
    points.visible = false;

    return { points, geometry, positions };
  }

  // ---------------------------------------------------------------------------
  // WEATHER PRESETS
  // ---------------------------------------------------------------------------
  private getPreset(condition: WeatherCondition): WeatherPreset {
    switch (condition) {
      case 'day':
        return {
          topColor: new THREE.Color(0x1e40af), // Vibrant rich royal blue
          horizonColor: new THREE.Color(0x7dd3fc), // Light sky cyan
          bottomColor: new THREE.Color(0xbae6fd),
          fogColor: new THREE.Color(0x60a5fa),
          fogDensity: 0.003,
          dirLightColor: new THREE.Color(0xfffbeb), // Warm golden sun
          dirLightIntensity: 1.5,
          hemiSkyColor: new THREE.Color(0xffffff),
          hemiGroundColor: new THREE.Color(0x334155),
          hemiIntensity: 0.75,
          starsVisibility: 0.0,
          rainIntensity: 0.0,
          cloudOpacity: 0.35,
        };
      case 'night':
        return {
          topColor: new THREE.Color(0x030712), // Deep cosmic midnight
          horizonColor: new THREE.Color(0x0f172a), // Dark slate indigo
          bottomColor: new THREE.Color(0x020617),
          fogColor: new THREE.Color(0x0b0f19),
          fogDensity: 0.0055,
          dirLightColor: new THREE.Color(0x818cf8), // Cool blue moonlight
          dirLightIntensity: 0.45,
          hemiSkyColor: new THREE.Color(0x1e1b4b),
          hemiGroundColor: new THREE.Color(0x090d16),
          hemiIntensity: 0.35,
          starsVisibility: 1.0,
          rainIntensity: 0.0,
          cloudOpacity: 0.15,
        };
      case 'rainy':
        return {
          topColor: new THREE.Color(0x1e293b), // Overcast dark slate
          horizonColor: new THREE.Color(0x475569), // Stormy cloud gray
          bottomColor: new THREE.Color(0x334155),
          fogColor: new THREE.Color(0x334155),
          fogDensity: 0.0075, // Denser atmospheric storm fog
          dirLightColor: new THREE.Color(0x94a3b8), // Diffuse stormy gray
          dirLightIntensity: 0.65,
          hemiSkyColor: new THREE.Color(0x64748b),
          hemiGroundColor: new THREE.Color(0x1e293b),
          hemiIntensity: 0.5,
          starsVisibility: 0.0,
          rainIntensity: 1.0,
          cloudOpacity: 0.9,
        };
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC CONTROL METHODS
  // ---------------------------------------------------------------------------
  public setCondition(condition: WeatherCondition, notify: boolean = true) {
    this.currentCondition = condition;
    this.targetPreset = this.getPreset(condition);

    // Sync rain particles visibility
    if (condition === 'rainy') {
      this.rainPoints.visible = true;
      this.nextLightningTime = 6 + Math.random() * 8;
    }

    if (notify && this.onWeatherChange) {
      this.onWeatherChange(condition, this.isAutoCycling);
    }
  }

  public cycleNextWeather() {
    const list: WeatherCondition[] = ['day', 'night', 'rainy'];
    const nextIdx = (list.indexOf(this.currentCondition) + 1) % list.length;
    this.isAutoCycling = false;
    this.setCondition(list[nextIdx], true);
  }

  public toggleAutoCycle() {
    this.isAutoCycling = !this.isAutoCycling;
    if (this.onWeatherChange) {
      this.onWeatherChange(this.currentCondition, this.isAutoCycling);
    }
  }

  public setDawnProgressOverride(progress: number | null) {
    if (progress === null) {
      this.dawnOverride = null;
      this.isAutoCycling = true;
      this.setCondition('day', true);
      return;
    }

    const p = THREE.MathUtils.clamp(progress, 0, 1);
    this.dawnOverride = p;
    this.isAutoCycling = false;
    this.rainPoints.visible = false;
    this.currentCondition = p < 0.72 ? 'night' : 'day';

    const nightPreset = this.getPreset('night');
    const dayPreset = this.getPreset('day');
    const dawnGlow = new THREE.Color(0xf97316);

    // Smooth blend: 0..0.68 stays eerie moonlit night; 0.68..1.0 transitions to golden dawn
    const t = p < 0.68 ? p * 0.12 : 0.08 + ((p - 0.68) / 0.32) * 0.92;
    const sunRiseFlash = p > 0.65 && p < 0.95 ? Math.sin(((p - 0.65) / 0.3) * Math.PI) * 0.55 : 0;

    this.targetPreset = {
      topColor: nightPreset.topColor.clone().lerp(dayPreset.topColor, t),
      horizonColor: nightPreset.horizonColor.clone().lerp(dayPreset.horizonColor, t).lerp(dawnGlow, sunRiseFlash * 0.65),
      bottomColor: nightPreset.bottomColor.clone().lerp(dayPreset.bottomColor, t),
      fogColor: nightPreset.fogColor.clone().lerp(dayPreset.fogColor, t).lerp(dawnGlow, sunRiseFlash * 0.4),
      fogDensity: THREE.MathUtils.lerp(0.011, 0.0032, t),
      dirLightColor: nightPreset.dirLightColor.clone().lerp(dayPreset.dirLightColor, t).lerp(dawnGlow, sunRiseFlash * 0.5),
      dirLightIntensity: THREE.MathUtils.lerp(0.32, 1.45, t),
      hemiSkyColor: nightPreset.hemiSkyColor.clone().lerp(dayPreset.hemiSkyColor, t),
      hemiGroundColor: nightPreset.hemiGroundColor.clone().lerp(dayPreset.hemiGroundColor, t),
      hemiIntensity: THREE.MathUtils.lerp(0.28, 0.75, t),
      starsVisibility: Math.max(0, 1 - t * 1.4),
      rainIntensity: 0,
      cloudOpacity: 0.25,
    };
  }

  // ---------------------------------------------------------------------------
  // MAIN UPDATE LOOP
  // ---------------------------------------------------------------------------
  public update(delta: number, time: number, playerPos: THREE.Vector3) {
    // 1. Position sky dome around player
    this.group.position.set(playerPos.x, 0, playerPos.z);

    // 2. Auto-cycle progression (skip when Zombie dawnOverride controls skybox)
    if (this.isAutoCycling && this.dawnOverride === null) {
      this.cycleTime = (this.cycleTime + delta / this.cycleDuration) % 1.0;

      // 0.00 - 0.45 : Day
      // 0.45 - 0.70 : Rainy / Storm
      // 0.70 - 1.00 : Night
      let nextCond: WeatherCondition = 'day';
      if (this.cycleTime >= 0.45 && this.cycleTime < 0.70) {
        nextCond = 'rainy';
      } else if (this.cycleTime >= 0.70) {
        nextCond = 'night';
      }

      if (nextCond !== this.currentCondition) {
        this.setCondition(nextCond, true);
      }
    } else if (this.dawnOverride !== null) {
      this.cycleTime = 0.72 + this.dawnOverride * 0.35;
    }

    // 3. Smooth Damping to Target Preset
    const lerpSpeed = delta * 2.2;
    this.currentTopColor.lerp(this.targetPreset.topColor, lerpSpeed);
    this.currentHorizonColor.lerp(this.targetPreset.horizonColor, lerpSpeed);
    this.currentBottomColor.lerp(this.targetPreset.bottomColor, lerpSpeed);
    this.currentFogColor.lerp(this.targetPreset.fogColor, lerpSpeed);
    this.currentFogDensity = THREE.MathUtils.damp(this.currentFogDensity, this.targetPreset.fogDensity, 2.0, delta);
    this.currentDirColor.lerp(this.targetPreset.dirLightColor, lerpSpeed);
    this.currentDirIntensity = THREE.MathUtils.damp(this.currentDirIntensity, this.targetPreset.dirLightIntensity, 2.0, delta);
    this.currentHemiSky.lerp(this.targetPreset.hemiSkyColor, lerpSpeed);
    this.currentHemiGround.lerp(this.targetPreset.hemiGroundColor, lerpSpeed);
    this.currentHemiIntensity = THREE.MathUtils.damp(this.currentHemiIntensity, this.targetPreset.hemiIntensity, 2.0, delta);
    this.currentStars = THREE.MathUtils.damp(this.currentStars, this.targetPreset.starsVisibility, 2.5, delta);
    this.currentRain = THREE.MathUtils.damp(this.currentRain, this.targetPreset.rainIntensity, 2.5, delta);

    // 4. Update Celestial Arc Positions (Sun / Moon)
    const sunAngle = (this.cycleTime * Math.PI * 2) - Math.PI * 0.5;
    const orbitRadius = 450;
    const sunX = Math.cos(sunAngle) * orbitRadius;
    const sunY = Math.sin(sunAngle) * orbitRadius;
    const sunZ = Math.cos(sunAngle * 0.5) * 120;

    this.sunMesh.position.set(sunX, Math.max(-50, sunY), sunZ);
    this.moonMesh.position.set(-sunX, Math.max(-50, -sunY), -sunZ);

    // Active light source targets Sun or Moon
    if (this.currentCondition === 'night') {
      this.dirLight.position.set(-sunX * 0.4, Math.max(25, -sunY * 0.4), -sunZ * 0.4);
    } else {
      this.dirLight.position.set(sunX * 0.4, Math.max(30, sunY * 0.4), sunZ * 0.4);
    }

    // 5. Lightning storm system (during rainy weather)
    if (this.currentCondition === 'rainy') {
      this.nextLightningTime -= delta;
      if (this.nextLightningTime <= 0) {
        this.triggerLightning();
        this.nextLightningTime = 8 + Math.random() * 14;
      }
    }

    if (this.isFlashing) {
      this.flashTimer -= delta;
      if (this.flashTimer <= 0) {
        this.isFlashing = false;
      }
    }

    // 6. Apply Lighting to Scene
    const flashBoost = this.isFlashing ? 2.5 : 0.0;
    this.dirLight.color.copy(this.currentDirColor);
    this.dirLight.intensity = this.currentDirIntensity + flashBoost;

    this.hemiLight.color.copy(this.currentHemiSky);
    this.hemiLight.groundColor.copy(this.currentHemiGround);
    this.hemiLight.intensity = this.currentHemiIntensity;

    if (this.scene.fog && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.isFlashing ? new THREE.Color(0xe0f2fe) : this.currentFogColor);
      this.scene.fog.density = this.currentFogDensity;
    }

    this.scene.background = this.isFlashing ? new THREE.Color(0xdbeafe) : this.currentHorizonColor;

    // 7. Update Sky Dome Shader Uniforms
    const uniforms = this.skyDome.material.uniforms;
    uniforms.uTopColor.value.copy(this.isFlashing ? new THREE.Color(0xe0f2fe) : this.currentTopColor);
    uniforms.uHorizonColor.value.copy(this.isFlashing ? new THREE.Color(0xffffff) : this.currentHorizonColor);
    uniforms.uBottomColor.value.copy(this.currentBottomColor);
    uniforms.uStarsVisibility.value = this.currentStars;
    uniforms.uRainIntensity.value = this.currentRain;
    uniforms.uTime.value = time;

    // 8. Update Rain Particles
    if (this.rainPoints.visible) {
      const rainMat = this.rainPoints.material as THREE.PointsMaterial;
      rainMat.opacity = this.currentRain * 0.75;

      if (this.currentRain < 0.01) {
        this.rainPoints.visible = false;
      } else {
        // Fall animation
        const fallSpeed = delta * 65;
        const spread = 75;
        const pos = this.rainPositions;

        for (let i = 0; i < this.numRainDrops; i++) {
          pos[i * 3 + 1] -= fallSpeed; // Y down
          pos[i * 3 + 0] += delta * 4; // slight wind drift X

          // Respawn above player if fallen below ground
          if (pos[i * 3 + 1] < playerPos.y - 3) {
            pos[i * 3 + 0] = playerPos.x + (Math.random() - 0.5) * spread;
            pos[i * 3 + 1] = playerPos.y + 35 + Math.random() * 15;
            pos[i * 3 + 2] = playerPos.z + (Math.random() - 0.5) * spread;
          }
        }

        this.rainGeometry.attributes.position.needsUpdate = true;
      }
    }
  }

  private triggerLightning() {
    this.isFlashing = true;
    this.flashTimer = 0.12;

    // Play distant rolling thunder after light travel delay
    setTimeout(() => {
      soundEngine.playThunder();
    }, 280);
  }

  public dispose() {
    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
    this.sunMesh.geometry.dispose();
    (this.sunMesh.material as THREE.Material).dispose();
    this.moonMesh.geometry.dispose();
    (this.moonMesh.material as THREE.Material).dispose();
    this.rainGeometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
    this.scene.remove(this.group);
  }
}
