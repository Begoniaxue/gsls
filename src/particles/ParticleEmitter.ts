import { Vec3, Color, randomRange, lerp } from '../utils/math';
import { ParticlePool } from './ParticlePool';
import { ParticleBehavior, EmitterConfig } from '../types';

export class ParticleEmitter {
  config: EmitterConfig;
  private emissionAccumulator: number = 0;
  private time: number = 0;
  
  constructor(config: Partial<EmitterConfig> = {}) {
    this.config = {
      position: config.position || { x: 0, y: 0, z: 0 },
      direction: config.direction || { x: 0, y: 1, z: 0 },
      spread: config.spread ?? 0.5,
      rate: config.rate ?? 1000,
      maxParticles: config.maxParticles ?? 1000000,
      behavior: config.behavior || ParticleBehavior.EMITTER,
      speed: config.speed ?? 5,
      lifeRange: config.lifeRange || [1, 3],
      sizeRange: config.sizeRange || [0.05, 0.15],
      colorStart: config.colorStart || { r: 1, g: 0.5, b: 0.2, a: 1 },
      colorEnd: config.colorEnd || { r: 1, g: 0.2, b: 0, a: 0 }
    };
  }
  
  update(pool: ParticlePool, deltaTime: number, currentMaxParticles: number): number {
    this.time += deltaTime;
    this.emissionAccumulator += this.config.rate * deltaTime;
    
    let emitted = 0;
    
    while (this.emissionAccumulator >= 1 && 
           pool.getActiveCount() < currentMaxParticles && 
           pool.getFreeCount() > 0 &&
           emitted < this.config.rate * 2) {
      
      this.emitSingle(pool);
      this.emissionAccumulator -= 1;
      emitted++;
    }
    
    return emitted;
  }
  
  private emitSingle(pool: ParticlePool): void {
    const pos = new Vec3(
      this.config.position.x,
      this.config.position.y,
      this.config.position.z
    );
    
    const dir = new Vec3(
      this.config.direction.x,
      this.config.direction.y,
      this.config.direction.z
    ).normalize();
    
    const spread = this.config.spread;
    const offset = new Vec3(
      (Math.random() * 2 - 1) * spread,
      (Math.random() * 2 - 1) * spread,
      (Math.random() * 2 - 1) * spread
    );
    
    dir.add(offset).normalize();
    
    const speed = this.config.speed * randomRange(0.8, 1.2);
    const velocity = Vec3.mul(dir, speed);
    
    const life = randomRange(this.config.lifeRange[0], this.config.lifeRange[1]);
    const size = randomRange(this.config.sizeRange[0], this.config.sizeRange[1]);
    
    const colorT = Math.random();
    const color = new Color(
      lerp(this.config.colorStart.r, this.config.colorEnd.r, colorT),
      lerp(this.config.colorStart.g, this.config.colorEnd.g, colorT),
      lerp(this.config.colorStart.b, this.config.colorEnd.b, colorT),
      lerp(this.config.colorStart.a, this.config.colorEnd.a, 0)
    );
    
    pool.spawn(pos, velocity, color, size, life);
  }
  
  emitBurst(pool: ParticlePool, count: number, currentMaxParticles: number): number {
    let emitted = 0;
    const maxToEmit = Math.min(count, currentMaxParticles - pool.getActiveCount(), pool.getFreeCount());
    
    for (let i = 0; i < maxToEmit; i++) {
      this.emitSingle(pool);
      emitted++;
    }
    
    return emitted;
  }
  
  emitAtPosition(pool: ParticlePool, position: Vec3, count: number, currentMaxParticles: number): number {
    const originalPos = { ...this.config.position };
    this.config.position = { x: position.x, y: position.y, z: position.z };
    
    const emitted = this.emitBurst(pool, count, currentMaxParticles);
    
    this.config.position = originalPos;
    return emitted;
  }
  
  setBehavior(behavior: ParticleBehavior): void {
    this.config.behavior = behavior;
  }
  
  setPosition(position: Partial<Vec3>): void {
    this.config.position = { ...this.config.position, ...position };
  }
  
  setDirection(direction: Vec3): void {
    this.config.direction = { x: direction.x, y: direction.y, z: direction.z };
  }
  
  setRate(rate: number): void {
    this.config.rate = Math.max(0, rate);
  }
  
  setSpeed(speed: number): void {
    this.config.speed = Math.max(0, speed);
  }
  
  setSpread(spread: number): void {
    this.config.spread = Math.max(0, Math.min(1, spread));
  }
  
  setLifeRange(min: number, max: number): void {
    this.config.lifeRange = [Math.max(0, min), Math.max(min, max)];
  }
  
  setSizeRange(min: number, max: number): void {
    this.config.sizeRange = [Math.max(0.001, min), Math.max(min, max)];
  }
  
  setColorStart(color: Partial<Color>): void {
    this.config.colorStart = { ...this.config.colorStart, ...color };
  }
  
  setColorEnd(color: Partial<Color>): void {
    this.config.colorEnd = { ...this.config.colorEnd, ...color };
  }
}
