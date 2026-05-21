export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Vector4 {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface Particle {
  position: Vector3;
  velocity: Vector3;
  acceleration: Vector3;
  color: Color;
  size: number;
  life: number;
  maxLife: number;
  active: boolean;
}

export enum ParticleBehavior {
  EMITTER = 'emitter',
  EXPLOSION = 'explosion',
  VORTEX = 'vortex',
  DRIFT = 'drift',
  FOLLOW = 'follow',
  RANDOM = 'random',
}

export interface PhysicsConfig {
  gravity: Vector3;
  wind: Vector3;
  friction: number;
  bounce: number;
  collisionEnabled: boolean;
  particleCollision: boolean;
  sceneBounds: {
    min: Vector3;
    max: Vector3;
  };
}

export interface EmitterConfig {
  position: Vector3;
  direction: Vector3;
  spread: number;
  rate: number;
  maxParticles: number;
  behavior: ParticleBehavior;
  speed: number;
  lifeRange: [number, number];
  sizeRange: [number, number];
  colorStart: Color;
  colorEnd: Color;
}

export interface CameraConfig {
  position: Vector3;
  target: Vector3;
  fov: number;
  near: number;
  far: number;
}

export interface LightConfig {
  ambient: Color;
  pointLights: Array<{
    position: Vector3;
    color: Color;
    intensity: number;
    range: number;
  }>;
}

export interface PerformanceConfig {
  targetFPS: number;
  minFPS: number;
  maxParticles: number;
  minParticles: number;
  enableLOD: boolean;
  lodDistance: number;
}

export interface MouseState {
  x: number;
  y: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  isDown: boolean;
  isDragging: boolean;
  buttons: number;
}
