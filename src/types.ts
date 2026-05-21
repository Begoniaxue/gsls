import { Vec3, Color } from './utils/math';

export enum ParticleBehavior {
  EMITTER = 'emitter',
  EXPLOSION = 'explosion',
  VORTEX = 'vortex',
  DRIFT = 'drift',
  FOLLOW = 'follow',
  RANDOM = 'random',
}

export interface EmitterConfig {
  position: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  spread: number;
  rate: number;
  maxParticles: number;
  behavior: ParticleBehavior;
  speed: number;
  lifeRange: [number, number];
  sizeRange: [number, number];
  colorStart: { r: number; g: number; b: number; a: number };
  colorEnd: { r: number; g: number; b: number; a: number };
}

export interface PhysicsConfig {
  gravity: { x: number; y: number; z: number };
  wind: { x: number; y: number; z: number };
  friction: number;
  bounce: number;
  collisionEnabled: boolean;
  particleCollision: boolean;
  sceneBounds: {
    min: { x: number; y: number; z: number };
    max: { x: number; y: number; z: number };
  };
}

export type PartialPhysicsConfig = {
  gravity?: Partial<{ x: number; y: number; z: number }>;
  wind?: Partial<{ x: number; y: number; z: number }>;
  friction?: number;
  bounce?: number;
  collisionEnabled?: boolean;
  particleCollision?: boolean;
  sceneBounds?: {
    min: { x: number; y: number; z: number };
    max: { x: number; y: number; z: number };
  };
};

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

export interface RenderConfig {
  enableLighting: boolean;
  enableGlow: boolean;
  glowIntensity: number;
  particleTextureType: number;
  blendMode: 'additive' | 'alpha' | 'multiply';
}
