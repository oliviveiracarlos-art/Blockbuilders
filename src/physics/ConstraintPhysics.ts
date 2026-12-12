import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEffects';
import { ParametricGeometryBuilder } from '../engine/studio/ParametricGeometryBuilder';
import { CarVariant } from '../types/studio';

// Reusable math helpers
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vDiff = new THREE.Vector3();

// ---------------------------------------------------------------------------
// 1. SPRING CONSTRAINT (Mola / Suspensão)
// ---------------------------------------------------------------------------
export class SpringConstraint {
  public id: string;
  public parentGroup: THREE.Group;
  public meshA: THREE.Object3D; // Anchor or parent part
  public meshB: THREE.Mesh;     // Connected dynamic body
  public offsetA: THREE.Vector3;
  public offsetB: THREE.Vector3;
  public restLength: number;
  public stiffness: number;
  public damping: number;
  public velocityB: THREE.Vector3 = new THREE.Vector3();
  public massB: number = 1.0;
  public visualMesh: THREE.Line;
  public coilPositions: Float32Array;

  constructor(
    id: string,
    parentGroup: THREE.Group,
    meshA: THREE.Object3D,
    meshB: THREE.Mesh,
    options: {
      offsetA?: THREE.Vector3;
      offsetB?: THREE.Vector3;
      restLength?: number;
      stiffness?: number;
      damping?: number;
      color?: number;
    } = {}
  ) {
    this.id = id;
    this.parentGroup = parentGroup;
    this.meshA = meshA;
    this.meshB = meshB;
    this.offsetA = options.offsetA?.clone() || new THREE.Vector3(0, 0, 0);
    this.offsetB = options.offsetB?.clone() || new THREE.Vector3(0, 0, 0);
    this.restLength = options.restLength ?? 3.0;
    this.stiffness = options.stiffness ?? 120.0;
    this.damping = options.damping ?? 8.0;

    // Build procedural 3D spring coil visual
    const numCoilPoints = 40;
    this.coilPositions = new Float32Array(numCoilPoints * 3);
    const lineGeom = new THREE.BufferGeometry();
    lineGeom.setAttribute('position', new THREE.BufferAttribute(this.coilPositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: options.color ?? 0x38bdf8,
      linewidth: 3,
    });
    this.visualMesh = new THREE.Line(lineGeom, lineMat);
    this.visualMesh.frustumCulled = false;
    this.parentGroup.add(this.visualMesh);

    this.updateVisual();
  }

  public update(delta: number) {
    // World attach positions
    _vA.copy(this.offsetA).applyMatrix4(this.meshA.matrixWorld);
    _vB.copy(this.offsetB).applyMatrix4(this.meshB.matrixWorld);

    // Vector from A to B
    _vDiff.subVectors(_vB, _vA);
    const currentDist = _vDiff.length();
    if (currentDist > 0.0001) {
      _vDir.copy(_vDiff).multiplyScalar(1 / currentDist);
    } else {
      _vDir.set(0, 1, 0);
    }

    // Hooke's Law: F = -k * (x - x0) - c * v
    const displacement = currentDist - this.restLength;
    const relVel = this.velocityB.dot(_vDir);
    const springForce = -this.stiffness * displacement - this.damping * relVel;

    // Acceleration on B
    const forceVec = _vDir.clone().multiplyScalar(springForce / this.massB);
    this.velocityB.addScaledVector(forceVec, delta);

    // Gravity on B
    this.velocityB.y -= 25.0 * delta;

    // Apply velocity to B
    this.meshB.position.addScaledVector(this.velocityB, delta);

    // Ground plane collision for B (y >= 1)
    if (this.meshB.position.y < 1.0) {
      this.meshB.position.y = 1.0;
      this.velocityB.y = -this.velocityB.y * 0.35;
      this.velocityB.x *= 0.85;
      this.velocityB.z *= 0.85;
    }

    this.updateVisual();
  }

  public updateVisual() {
    _vA.copy(this.offsetA).applyMatrix4(this.meshA.matrixWorld);
    _vB.copy(this.offsetB).applyMatrix4(this.meshB.matrixWorld);

    // Generate helical coil points between A and B
    const pointsCount = 40;
    const dir = new THREE.Vector3().subVectors(_vB, _vA);
    const len = dir.length();
    const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    const perp = new THREE.Vector3().crossVectors(dir, side).normalize();

    const coilRadius = 0.35;
    const turns = 5;

    for (let i = 0; i < pointsCount; i++) {
      const t = i / (pointsCount - 1);
      const angle = t * Math.PI * 2 * turns;
      const basePos = new THREE.Vector3().lerpVectors(_vA, _vB, t);
      // Add circular spiral offset in middle (taper at ends)
      const envelope = Math.sin(t * Math.PI);
      const r = coilRadius * envelope;
      basePos.addScaledVector(side, Math.cos(angle) * r);
      basePos.addScaledVector(perp, Math.sin(angle) * r);

      this.coilPositions[i * 3] = basePos.x;
      this.coilPositions[i * 3 + 1] = basePos.y;
      this.coilPositions[i * 3 + 2] = basePos.z;
    }

    this.visualMesh.geometry.attributes.position.needsUpdate = true;
  }

  public dispose() {
    this.parentGroup.remove(this.visualMesh);
    this.visualMesh.geometry.dispose();
  }
}

// ---------------------------------------------------------------------------
// 2. HINGE CONSTRAINT (Dobradiça / Eixo / Motor)
// ---------------------------------------------------------------------------
export class HingeConstraint {
  public id: string;
  public parentGroup: THREE.Group;
  public meshA: THREE.Object3D; // Chassis / Anchor
  public meshB: THREE.Mesh;     // Rotating part (Wheel, Door, Rotor)
  public pivot: THREE.Vector3;
  public axis: 'x' | 'y' | 'z';
  public mode: 'free' | 'motor' | 'steer';
  public currentAngle: number = 0;
  public angularVelocity: number = 0;
  public motorSpeed: number = 0;      // Rad/sec target
  public motorTorque: number = 30.0;
  public minAngle: number = -Math.PI;
  public maxAngle: number = Math.PI;
  public visualPin: THREE.Mesh;

  constructor(
    id: string,
    parentGroup: THREE.Group,
    meshA: THREE.Object3D,
    meshB: THREE.Mesh,
    options: {
      pivot?: THREE.Vector3;
      axis?: 'x' | 'y' | 'z';
      mode?: 'free' | 'motor' | 'steer';
      motorSpeed?: number;
      minAngle?: number;
      maxAngle?: number;
      color?: number;
    } = {}
  ) {
    this.id = id;
    this.parentGroup = parentGroup;
    this.meshA = meshA;
    this.meshB = meshB;
    this.pivot = options.pivot?.clone() || new THREE.Vector3(0, 0, 0);
    this.axis = options.axis || 'y';
    this.mode = options.mode || 'free';
    this.motorSpeed = options.motorSpeed ?? 0;
    this.minAngle = options.minAngle ?? -Math.PI * 0.75;
    this.maxAngle = options.maxAngle ?? Math.PI * 0.75;

    // Visual Pin / Axle Hub
    const pinGeom = new THREE.CylinderGeometry(0.2, 0.2, 1.2, 16);
    if (this.axis === 'x') pinGeom.rotateZ(Math.PI / 2);
    if (this.axis === 'z') pinGeom.rotateX(Math.PI / 2);

    const pinMat = new THREE.MeshStandardMaterial({
      color: options.color ?? 0xf59e0b,
      metalness: 0.85,
      roughness: 0.2,
    });
    this.visualPin = new THREE.Mesh(pinGeom, pinMat);
    this.visualPin.position.copy(this.pivot);
    this.parentGroup.add(this.visualPin);
  }

  public update(delta: number) {
    if (this.mode === 'motor') {
      // Motor drives angular velocity toward target motorSpeed
      this.angularVelocity = THREE.MathUtils.damp(
        this.angularVelocity,
        this.motorSpeed,
        this.motorTorque,
        delta
      );
      this.currentAngle += this.angularVelocity * delta;
    } else if (this.mode === 'steer') {
      // Steer toward motorSpeed (used as target steer angle in radians)
      this.currentAngle = THREE.MathUtils.damp(
        this.currentAngle,
        this.motorSpeed,
        12.0,
        delta
      );
    } else {
      // Free hinge: Angular damping & oscillation
      this.currentAngle += this.angularVelocity * delta;
      this.angularVelocity *= Math.pow(0.92, delta * 60);

      // Bounce on limits
      if (this.currentAngle < this.minAngle) {
        this.currentAngle = this.minAngle;
        this.angularVelocity = -this.angularVelocity * 0.4;
      } else if (this.currentAngle > this.maxAngle) {
        this.currentAngle = this.maxAngle;
        this.angularVelocity = -this.angularVelocity * 0.4;
      }
    }

    // Apply rotation to meshB around chosen axis
    this.meshB.rotation[this.axis] = this.currentAngle;
  }

  public applyImpulse(impulse: number) {
    this.angularVelocity += impulse;
  }

  public dispose() {
    this.parentGroup.remove(this.visualPin);
    this.visualPin.geometry.dispose();
  }
}

// ---------------------------------------------------------------------------
// 3. DRIVEABLE WORKING VEHICLE (Buggy 4x4 com 4 Molas e 4 Motores)
// ---------------------------------------------------------------------------
export class DriveableVehicle {
  public id: string;
  public variant: CarVariant;
  public maxSpeed: number = 32.0;
  public wheelRadius: number = 0.85;
  public group: THREE.Group;
  public chassis: THREE.Mesh;
  public wheels: THREE.Mesh[] = [];
  public springs: SpringConstraint[] = [];
  public motorHinges: HingeConstraint[] = [];
  public steerHinges: HingeConstraint[] = [];
  public position: THREE.Vector3 = new THREE.Vector3();
  public velocity: THREE.Vector3 = new THREE.Vector3();
  public rotationY: number = 0;
  public speed: number = 0;
  public steerAngle: number = 0;
  public isDriven: boolean = false;
  public driverSeatPos: THREE.Vector3 = new THREE.Vector3(0, 1.6, -0.2);
  public promptSprite: THREE.Sprite;

  constructor(
    id: string,
    startPos: THREE.Vector3,
    variant: CarVariant = 'buggy',
    colorHex?: string,
    initialRotationY: number = 0
  ) {
    this.id = id;
    this.variant = variant;
    this.position.copy(startPos);
    this.rotationY = initialRotationY;
    this.group = new THREE.Group();
    this.group.name = `Vehicle_${id}`;
    this.group.position.copy(startPos);
    this.group.rotation.y = initialRotationY;

    const built = ParametricGeometryBuilder.buildVehicleChassis(variant, colorHex || '');
    this.chassis = built.chassisMesh;
    this.driverSeatPos.copy(built.driverSeatLocalPos);
    this.maxSpeed = built.maxSpeed;
    this.wheelRadius = built.wheelSpecs[0]?.radius || 0.85;
    this.group.add(built.bodyGroup);

    // 4 Independent Wheels with Spring Suspensions & Motor Hinges
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.75,
      metalness: 0.1,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: variant === 'buggy' ? 0xfacc15 : 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.2,
    });

    built.wheelSpecs.forEach((wp, idx) => {
      const tireGeom = new THREE.CylinderGeometry(wp.radius, wp.radius, wp.width, 18);
      tireGeom.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(tireGeom, tireMat);
      wheel.castShadow = true;
      wheel.position.set(wp.x, wp.y, wp.z);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wp.radius * 0.56, wp.radius * 0.56, wp.width + 0.04, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);

      this.group.add(wheel);
      this.wheels.push(wheel);

      const spring = new SpringConstraint(
        `veh_spring_${id}_${idx}`,
        this.group,
        this.chassis,
        wheel,
        {
          offsetA: new THREE.Vector3(wp.x * 0.7, 0, wp.z),
          offsetB: new THREE.Vector3(0, 0, 0),
          restLength: 1.1,
          stiffness: 180.0,
          damping: 10.0,
          color: 0xfacc15,
        }
      );
      this.springs.push(spring);

      const motor = new HingeConstraint(
        `veh_motor_${id}_${idx}`,
        this.group,
        this.chassis,
        wheel,
        {
          pivot: new THREE.Vector3(wp.x, wp.y, wp.z),
          axis: 'x',
          mode: 'motor',
          motorSpeed: 0,
        }
      );
      this.motorHinges.push(motor);
    });

    const labelMap: Record<CarVariant, string> = {
      sedan: '[E] DIRIGIR CARRO',
      police: '[E] DIRIGIR VIATURA',
      firetruck: '[E] DIRIGIR BOMBEIROS',
      sport: '[E] DIRIGIR ESPORTIVO',
      suv: '[E] DIRIGIR SUV',
      buggy: '[E] DIRIGIR VEÍCULO',
    };
    this.promptSprite = this.createPromptSprite(labelMap[variant] || '[E] DIRIGIR VEÍCULO');
    this.promptSprite.position.set(0, 4.1, 0);
    this.group.add(this.promptSprite);
  }

  private createPromptSprite(text: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 48, 12);
    ctx.fill();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    sprite.scale.set(3.2, 0.8, 1);
    return sprite;
  }

  public update(
    delta: number,
    inputs: { forward: number; steer: number; brake: boolean }
  ) {
    if (this.isDriven) {
      this.promptSprite.visible = false;

      // Acceleration / Throttle
      const maxSpeed = this.maxSpeed;
      const accel = 35.0;
      const turnSpeed = 2.4;

      if (inputs.forward !== 0) {
        this.speed = THREE.MathUtils.damp(
          this.speed,
          inputs.forward * maxSpeed,
          accel,
          delta
        );
      } else {
        // Natural friction coasting
        this.speed *= Math.pow(0.92, delta * 60);
      }

      if (inputs.brake) {
        this.speed *= Math.pow(0.65, delta * 60);
      }

      // Steering with vehicle rotation
      if (Math.abs(this.speed) > 0.5) {
        const dirSign = this.speed >= 0 ? 1 : -1;
        this.rotationY -= inputs.steer * turnSpeed * dirSign * delta;
      }

      // Motor speed for wheels (spins matching linear ground speed)
      const wheelAngularSpeed = this.speed / Math.max(0.4, this.wheelRadius);
      this.motorHinges.forEach((m) => {
        m.motorSpeed = wheelAngularSpeed;
      });

      // Front wheel steering angle visual
      this.steerAngle = THREE.MathUtils.damp(
        this.steerAngle,
        -inputs.steer * 0.45,
        15.0,
        delta
      );
      this.wheels[0].rotation.y = this.steerAngle;
      this.wheels[1].rotation.y = this.steerAngle;
    } else {
      this.promptSprite.visible = true;
      this.speed *= Math.pow(0.85, delta * 60);
      this.motorHinges.forEach((m) => {
        m.motorSpeed = 0;
      });
    }

    // Velocity update from heading
    const forwardX = Math.sin(this.rotationY);
    const forwardZ = Math.cos(this.rotationY);

    this.position.x += forwardX * this.speed * delta;
    this.position.z += forwardZ * this.speed * delta;

    // Ground level clamp
    this.position.y = 0;

    // Update vehicle group transform
    this.group.position.copy(this.position);
    this.group.rotation.y = this.rotationY;

    // Update Springs and Hinges
    this.springs.forEach((s) => s.update(delta));
    this.motorHinges.forEach((m) => m.update(delta));
  }

  public getDriverWorldPos(): THREE.Vector3 {
    return this.driverSeatPos.clone().applyMatrix4(this.group.matrixWorld);
  }

  public dispose() {
    this.springs.forEach((s) => s.dispose());
    this.motorHinges.forEach((m) => m.dispose());
  }
}

// ---------------------------------------------------------------------------
// 4. INTERACTIVE SPRING-LOADED CATAPULT MACHINE
// ---------------------------------------------------------------------------
export class SpringCatapultMachine {
  public id: string;
  public group: THREE.Group;
  public baseFrame: THREE.Mesh;
  public armMesh: THREE.Mesh;
  public launchSpring: SpringConstraint;
  public armHinge: HingeConstraint;
  public payloadBlock: THREE.Mesh | null = null;
  public payloadVel: THREE.Vector3 = new THREE.Vector3();
  public isPrimed: boolean = true;
  public triggerPad: THREE.Mesh;

  constructor(id: string, startPos: THREE.Vector3) {
    this.id = id;
    this.group = new THREE.Group();
    this.group.position.copy(startPos);

    // Frame
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    this.baseFrame = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 8), frameMat);
    this.baseFrame.position.set(0, 0.6, 0);
    this.group.add(this.baseFrame);

    // Two Upright Support Towers
    [-2.2, 2.2].forEach((x) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.5, 0.8), frameMat);
      tower.position.set(x, 2.8, -1.0);
      this.group.add(tower);
    });

    // Launch Lever Arm (Attached by Hinge at pivot)
    const armGeom = new THREE.BoxGeometry(1.0, 0.6, 9.0);
    const armMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    this.armMesh = new THREE.Mesh(armGeom, armMat);
    this.armMesh.position.set(0, 4.5, 1.5);
    this.group.add(this.armMesh);

    // Basket / Bucket at tip of arm
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 1.2, 2.0),
      new THREE.MeshStandardMaterial({ color: 0xb45309 })
    );
    basket.position.set(0, 0.8, 4.0);
    this.armMesh.add(basket);

    // Payload block inside basket
    const payGeom = new THREE.DodecahedronGeometry(0.7);
    const payMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.3 });
    this.payloadBlock = new THREE.Mesh(payGeom, payMat);
    this.payloadBlock.position.set(0, 1.4, 4.0);
    this.armMesh.add(this.payloadBlock);

    // Heavy Launch Tension Spring connecting base frame to lever arm
    this.launchSpring = new SpringConstraint(
      `catapult_spring_${id}`,
      this.group,
      this.baseFrame,
      this.armMesh,
      {
        offsetA: new THREE.Vector3(0, 1.0, -3.0),
        offsetB: new THREE.Vector3(0, 0, -2.0),
        restLength: 1.5,
        stiffness: 280.0,
        damping: 14.0,
        color: 0xef4444,
      }
    );

    // Hinge Joint on the pivot axle (X axis)
    this.armHinge = new HingeConstraint(
      `catapult_hinge_${id}`,
      this.group,
      this.baseFrame,
      this.armMesh,
      {
        pivot: new THREE.Vector3(0, 4.5, -1.0),
        axis: 'x',
        mode: 'free',
        minAngle: -0.85,
        maxAngle: 0.95,
      }
    );

    // Pressure Plate Trigger Pad on ground
    const trigMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.6,
    });
    this.triggerPad = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 2.5), trigMat);
    this.triggerPad.position.set(0, 1.2, 4.5);
    this.group.add(this.triggerPad);
  }

  public launch() {
    // Release tension spring impulse
    soundEngine.playJump();
    this.armHinge.applyImpulse(-28.0);

    // Detach payload and launch into air with physics trajectory!
    if (this.payloadBlock && this.payloadBlock.parent === this.armMesh) {
      const worldPos = new THREE.Vector3();
      this.payloadBlock.getWorldPosition(worldPos);
      this.armMesh.remove(this.payloadBlock);
      this.payloadBlock.position.copy(worldPos);
      this.group.add(this.payloadBlock);

      // Launch velocity (forward and up)
      this.payloadVel.set(0, 26.0, -32.0);
      soundEngine.playPlaceBlock();
    }
  }

  public update(delta: number) {
    this.armHinge.update(delta);
    this.launchSpring.update(delta);

    // Flying payload physics
    if (this.payloadBlock && this.payloadBlock.parent === this.group) {
      this.payloadVel.y -= 28.0 * delta; // Gravity
      this.payloadBlock.position.addScaledVector(this.payloadVel, delta);
      this.payloadBlock.rotation.x += delta * 5.0;

      // Ground bounce
      if (this.payloadBlock.position.y < 0.7) {
        this.payloadBlock.position.y = 0.7;
        this.payloadVel.y = -this.payloadVel.y * 0.45;
        this.payloadVel.z *= 0.8;
      }
    }
  }

  public dispose() {
    this.launchSpring.dispose();
    this.armHinge.dispose();
  }
}
