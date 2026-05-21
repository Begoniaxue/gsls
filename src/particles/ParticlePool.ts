import { Vec3, Color, randomRange } from '../utils/math';
import { ParticleBehavior, EmitterConfig, PhysicsConfig } from '../types';

export const PARTICLE_STRIDE = 20;

export class ParticlePool {
  maxParticles: number;
  data: Float32Array;
  particleCount: number = 0;
  
  private freeList: number[] = [];
  private activeList: number[] = [];
  
  constructor(maxParticles: number = 1000000) {
    this.maxParticles = maxParticles;
    this.data = new Float32Array(maxParticles * PARTICLE_STRIDE);
    
    for (let i = 0; i < maxParticles; i++) {
      this.freeList.push(i);
      this.setParticleData(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0);
    }
  }
  
  setParticleData(
    index: number,
    px: number, py: number, pz: number, pw: number,
    vx: number, vy: number, vz: number, vw: number,
    ax: number, ay: number, az: number, aw: number,
    cr: number, cg: number, cb: number, ca: number,
    size: number, age: number, scale: number, maxLife: number
  ): void {
    const offset = index * PARTICLE_STRIDE;
    this.data[offset] = px;
    this.data[offset + 1] = py;
    this.data[offset + 2] = pz;
    this.data[offset + 3] = pw;
    this.data[offset + 4] = vx;
    this.data[offset + 5] = vy;
    this.data[offset + 6] = vz;
    this.data[offset + 7] = vw;
    this.data[offset + 8] = ax;
    this.data[offset + 9] = ay;
    this.data[offset + 10] = az;
    this.data[offset + 11] = aw;
    this.data[offset + 12] = cr;
    this.data[offset + 13] = cg;
    this.data[offset + 14] = cb;
    this.data[offset + 15] = ca;
    this.data[offset + 16] = size;
    this.data[offset + 17] = age;
    this.data[offset + 18] = scale;
    this.data[offset + 19] = maxLife;
  }
  
  spawn(
    position: Vec3,
    velocity: Vec3,
    color: Color,
    size: number,
    life: number
  ): number {
    if (this.freeList.length === 0) {
      return -1;
    }
    
    const index = this.freeList.pop()!;
    this.activeList.push(index);
    this.particleCount++;
    
    this.setParticleData(
      index,
      position.x, position.y, position.z, 1,
      velocity.x, velocity.y, velocity.z, 0,
      0, 0, 0, 0,
      color.r, color.g, color.b, color.a,
      size, 0, 1, life
    );
    
    return index;
  }
  
  spawnAt(index: number, position: Vec3, velocity: Vec3, color: Color, size: number, life: number): void {
    this.setParticleData(
      index,
      position.x, position.y, position.z, 1,
      velocity.x, velocity.y, velocity.z, 0,
      0, 0, 0, 0,
      color.r, color.g, color.b, color.a,
      size, 0, 1, life
    );
  }
  
  kill(index: number): void {
    const activeIndex = this.activeList.indexOf(index);
    if (activeIndex !== -1) {
      this.activeList.splice(activeIndex, 1);
    }
    this.freeList.push(index);
    this.particleCount--;
    
    const offset = index * PARTICLE_STRIDE;
    this.data[offset + 16] = -1;
  }
  
  getPosition(index: number): Vec3 {
    const offset = index * PARTICLE_STRIDE;
    return new Vec3(
      this.data[offset],
      this.data[offset + 1],
      this.data[offset + 2]
    );
  }
  
  setPosition(index: number, position: Vec3): void {
    const offset = index * PARTICLE_STRIDE;
    this.data[offset] = position.x;
    this.data[offset + 1] = position.y;
    this.data[offset + 2] = position.z;
  }
  
  getVelocity(index: number): Vec3 {
    const offset = index * PARTICLE_STRIDE;
    return new Vec3(
      this.data[offset + 4],
      this.data[offset + 5],
      this.data[offset + 6]
    );
  }
  
  setVelocity(index: number, velocity: Vec3): void {
    const offset = index * PARTICLE_STRIDE;
    this.data[offset + 4] = velocity.x;
    this.data[offset + 5] = velocity.y;
    this.data[offset + 6] = velocity.z;
  }
  
  getColor(index: number): Color {
    const offset = index * PARTICLE_STRIDE;
    return new Color(
      this.data[offset + 12],
      this.data[offset + 13],
      this.data[offset + 14],
      this.data[offset + 15]
    );
  }
  
  setColor(index: number, color: Color): void {
    const offset = index * PARTICLE_STRIDE;
    this.data[offset + 12] = color.r;
    this.data[offset + 13] = color.g;
    this.data[offset + 14] = color.b;
    this.data[offset + 15] = color.a;
  }
  
  getLife(index: number): { size: number; age: number; scale: number; maxLife: number } {
    const offset = index * PARTICLE_STRIDE;
    return {
      size: this.data[offset + 16],
      age: this.data[offset + 17],
      scale: this.data[offset + 18],
      maxLife: this.data[offset + 19]
    };
  }
  
  isAlive(index: number): boolean {
    const offset = index * PARTICLE_STRIDE;
    return this.data[offset + 16] > 0;
  }
  
  getActiveIndices(): number[] {
    return this.activeList;
  }
  
  getFreeCount(): number {
    return this.freeList.length;
  }
  
  getActiveCount(): number {
    return this.activeList.length;
  }
  
  resize(newMax: number): void {
    if (newMax === this.maxParticles) return;
    
    const newData = new Float32Array(newMax * PARTICLE_STRIDE);
    const copyCount = Math.min(this.maxParticles, newMax);
    newData.set(this.data.subarray(0, copyCount * PARTICLE_STRIDE));
    
    this.data = newData;
    
    if (newMax > this.maxParticles) {
      for (let i = this.maxParticles; i < newMax; i++) {
        this.freeList.push(i);
        const offset = i * PARTICLE_STRIDE;
        newData[offset + 16] = -1;
      }
    } else {
      this.activeList = this.activeList.filter(i => i < newMax);
      this.freeList = this.freeList.filter(i => i < newMax);
      this.particleCount = this.activeList.length;
    }
    
    this.maxParticles = newMax;
  }
  
  clear(): void {
    for (const index of this.activeList) {
      const offset = index * PARTICLE_STRIDE;
      this.data[offset + 16] = -1;
    }
    this.freeList.push(...this.activeList);
    this.activeList.length = 0;
    this.particleCount = 0;
  }
  
  destroy(): void {
    this.data = new Float32Array(0);
    this.activeList.length = 0;
    this.freeList.length = 0;
    this.particleCount = 0;
    this.maxParticles = 0;
  }
}
