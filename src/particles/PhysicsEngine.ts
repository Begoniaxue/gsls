import { Vec3, clamp } from '../utils/math';
import { ParticlePool } from './ParticlePool';
import { PhysicsConfig } from '../types';

export class PhysicsEngine {
  config: PhysicsConfig;
  private gridCellSize: number = 2;
  private spatialGrid: Map<string, number[]> = new Map();
  
  constructor(config: Partial<PhysicsConfig> = {}) {
    this.config = {
      gravity: config.gravity || { x: 0, y: -9.8, z: 0 },
      wind: config.wind || { x: 0, y: 0, z: 0 },
      friction: config.friction ?? 0.01,
      bounce: config.bounce ?? 0.5,
      collisionEnabled: config.collisionEnabled ?? true,
      particleCollision: config.particleCollision ?? false,
      sceneBounds: config.sceneBounds || {
        min: { x: -20, y: -10, z: -20 },
        max: { x: 20, y: 20, z: 20 }
      }
    };
  }
  
  update(pool: ParticlePool, deltaTime: number): void {
    const indices = pool.getActiveIndices();
    
    if (this.config.particleCollision && indices.length > 1) {
      this.buildSpatialGrid(pool, indices);
    }
    
    for (const index of indices) {
      this.updateParticle(pool, index, deltaTime);
    }
    
    if (this.config.particleCollision) {
      this.resolveParticleCollisions(pool, indices);
    }
    
    this.spatialGrid.clear();
  }
  
  private buildSpatialGrid(pool: ParticlePool, indices: number[]): void {
    this.spatialGrid.clear();
    
    for (const index of indices) {
      const pos = pool.getPosition(index);
      const cellX = Math.floor(pos.x / this.gridCellSize);
      const cellY = Math.floor(pos.y / this.gridCellSize);
      const cellZ = Math.floor(pos.z / this.gridCellSize);
      const key = `${cellX},${cellY},${cellZ}`;
      
      if (!this.spatialGrid.has(key)) {
        this.spatialGrid.set(key, []);
      }
      this.spatialGrid.get(key)!.push(index);
    }
  }
  
  private getNearbyParticles(pos: Vec3): number[] {
    const nearby: number[] = [];
    const cellX = Math.floor(pos.x / this.gridCellSize);
    const cellY = Math.floor(pos.y / this.gridCellSize);
    const cellZ = Math.floor(pos.z / this.gridCellSize);
    
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const key = `${cellX + dx},${cellY + dy},${cellZ + dz}`;
          const cell = this.spatialGrid.get(key);
          if (cell) {
            nearby.push(...cell);
          }
        }
      }
    }
    
    return nearby;
  }
  
  private updateParticle(pool: ParticlePool, index: number, dt: number): void {
    const life = pool.getLife(index);
    if (life.size <= 0) return;
    
    let velocity = pool.getVelocity(index);
    let position = pool.getPosition(index);
    
    velocity.x += this.config.gravity.x * dt;
    velocity.y += this.config.gravity.y * dt;
    velocity.z += this.config.gravity.z * dt;
    
    velocity.x += this.config.wind.x * dt;
    velocity.y += this.config.wind.y * dt;
    velocity.z += this.config.wind.z * dt;
    
    const drag = Math.pow(1 - this.config.friction, dt * 60);
    velocity.x *= drag;
    velocity.y *= drag;
    velocity.z *= drag;
    
    const maxSpeed = 50;
    const speed = Math.sqrt(velocity.x ** 2 + velocity.y ** 2 + velocity.z ** 2);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      velocity.x *= scale;
      velocity.y *= scale;
      velocity.z *= scale;
    }
    
    position.x += velocity.x * dt;
    position.y += velocity.y * dt;
    position.z += velocity.z * dt;
    
    if (this.config.collisionEnabled) {
      this.checkSceneCollision(position, velocity, life.size * 0.5);
    }
    
    life.age += dt;
    life.size -= dt;
    
    if (life.age >= life.maxLife || life.size <= 0) {
      pool.kill(index);
      return;
    }
    
    const lifeRatio = life.age / life.maxLife;
    const alpha = this.smoothstep(0, 0.1, lifeRatio) * (1 - this.smoothstep(0.7, 1, lifeRatio));
    const sizeScale = 1 + Math.sin(lifeRatio * Math.PI) * 0.5;
    
    pool.setPosition(index, position);
    pool.setVelocity(index, velocity);
    
    const color = pool.getColor(index);
    color.a = alpha;
    pool.setColor(index, color);
    
    const dataOffset = index * 20;
    pool.data[dataOffset + 17] = life.age;
    pool.data[dataOffset + 18] = sizeScale;
    pool.data[dataOffset + 16] = Math.max(0, life.size);
  }
  
  private checkSceneCollision(position: Vec3, velocity: Vec3, radius: number): void {
    const { min, max } = this.config.sceneBounds;
    
    if (position.x - radius < min.x) {
      position.x = min.x + radius;
      velocity.x = Math.abs(velocity.x) * this.config.bounce;
    } else if (position.x + radius > max.x) {
      position.x = max.x - radius;
      velocity.x = -Math.abs(velocity.x) * this.config.bounce;
    }
    
    if (position.y - radius < min.y) {
      position.y = min.y + radius;
      velocity.y = Math.abs(velocity.y) * this.config.bounce;
      velocity.x *= (1 - this.config.friction);
      velocity.z *= (1 - this.config.friction);
    } else if (position.y + radius > max.y) {
      position.y = max.y - radius;
      velocity.y = -Math.abs(velocity.y) * this.config.bounce;
    }
    
    if (position.z - radius < min.z) {
      position.z = min.z + radius;
      velocity.z = Math.abs(velocity.z) * this.config.bounce;
    } else if (position.z + radius > max.z) {
      position.z = max.z - radius;
      velocity.z = -Math.abs(velocity.z) * this.config.bounce;
    }
  }
  
  private resolveParticleCollisions(pool: ParticlePool, indices: number[]): void {
    const processed = new Set<string>();
    
    for (const i of indices) {
      const posI = pool.getPosition(i);
      const lifeI = pool.getLife(i);
      const radiusI = lifeI.size * 0.5;
      
      const nearby = this.getNearbyParticles(posI);
      
      for (const j of nearby) {
        if (i >= j) continue;
        
        const key = `${Math.min(i, j)},${Math.max(i, j)}`;
        if (processed.has(key)) continue;
        processed.add(key);
        
        const posJ = pool.getPosition(j);
        const lifeJ = pool.getLife(j);
        const radiusJ = lifeJ.size * 0.5;
        
        const dx = posJ.x - posI.x;
        const dy = posJ.y - posI.y;
        const dz = posJ.z - posI.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const minDist = radiusI + radiusJ;
        
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          
          const overlap = minDist - dist;
          const separationX = nx * overlap * 0.5;
          const separationY = ny * overlap * 0.5;
          const separationZ = nz * overlap * 0.5;
          
          posI.x -= separationX;
          posI.y -= separationY;
          posI.z -= separationZ;
          
          posJ.x += separationX;
          posJ.y += separationY;
          posJ.z += separationZ;
          
          const velI = pool.getVelocity(i);
          const velJ = pool.getVelocity(j);
          
          const relVelX = velJ.x - velI.x;
          const relVelY = velJ.y - velI.y;
          const relVelZ = velJ.z - velI.z;
          
          const velAlongNormal = relVelX * nx + relVelY * ny + relVelZ * nz;
          
          if (velAlongNormal > 0) continue;
          
          const restitution = this.config.bounce * 0.8;
          const impulse = -(1 + restitution) * velAlongNormal / 2;
          
          velI.x -= impulse * nx;
          velI.y -= impulse * ny;
          velI.z -= impulse * nz;
          
          velJ.x += impulse * nx;
          velJ.y += impulse * ny;
          velJ.z += impulse * nz;
          
          pool.setPosition(i, posI);
          pool.setPosition(j, posJ);
          pool.setVelocity(i, velI);
          pool.setVelocity(j, velJ);
        }
      }
    }
  }
  
  private smoothstep(edge0: number, edge1: number, x: number): number {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  
  applyExplosion(pool: ParticlePool, position: Vec3, force: number, radius: number): void {
    const indices = pool.getActiveIndices();
    
    for (const index of indices) {
      const pos = pool.getPosition(index);
      const dx = pos.x - position.x;
      const dy = pos.y - position.y;
      const dz = pos.z - position.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      if (dist < radius) {
        const falloff = 1 - dist / radius;
        const impulse = force * falloff * falloff;
        
        if (dist > 0.001) {
          const vel = pool.getVelocity(index);
          vel.x += (dx / dist) * impulse;
          vel.y += (dy / dist) * impulse;
          vel.z += (dz / dist) * impulse;
          pool.setVelocity(index, vel);
        }
      }
    }
  }
  
  applyForceField(
    pool: ParticlePool,
    position: Vec3,
    force: number,
    radius: number,
    type: 'attract' | 'repel' | 'vortex'
  ): void {
    const indices = pool.getActiveIndices();
    
    for (const index of indices) {
      const pos = pool.getPosition(index);
      const dx = position.x - pos.x;
      const dy = position.y - pos.y;
      const dz = position.z - pos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      if (dist < radius && dist > 0.001) {
        const falloff = 1 - dist / radius;
        const strength = force * falloff;
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        
        const vel = pool.getVelocity(index);
        
        if (type === 'attract') {
          vel.x += nx * strength;
          vel.y += ny * strength;
          vel.z += nz * strength;
        } else if (type === 'repel') {
          vel.x -= nx * strength;
          vel.y -= ny * strength;
          vel.z -= nz * strength;
        } else if (type === 'vortex') {
          const tx = -nz;
          const ty = 0;
          const tz = nx;
          vel.x += tx * strength;
          vel.y += ny * strength * 0.5;
          vel.z += tz * strength;
        }
        
        pool.setVelocity(index, vel);
      }
    }
  }
  
  setGravity(gravity: Partial<Vec3>): void {
    this.config.gravity = { ...this.config.gravity, ...gravity };
  }
  
  setWind(wind: Partial<Vec3>): void {
    this.config.wind = { ...this.config.wind, ...wind };
  }
  
  setFriction(friction: number): void {
    this.config.friction = clamp(friction, 0, 1);
  }
  
  setBounce(bounce: number): void {
    this.config.bounce = clamp(bounce, 0, 1);
  }
  
  setCollisionEnabled(enabled: boolean): void {
    this.config.collisionEnabled = enabled;
  }
  
  setParticleCollision(enabled: boolean): void {
    this.config.particleCollision = enabled;
  }
  
  setSceneBounds(min: Vec3, max: Vec3): void {
    this.config.sceneBounds = { min, max };
  }
}
