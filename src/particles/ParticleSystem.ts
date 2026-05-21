import { WebGPURenderer } from '../webgpu/WebGPURenderer';
import { Camera } from '../scene/Camera';
import { LightManager } from '../scene/Light';
import { ParticlePool, PARTICLE_STRIDE } from './ParticlePool';
import { ParticleEmitter } from './ParticleEmitter';
import { PhysicsEngine } from './PhysicsEngine';
import { Vec3, Color } from '../utils/math';
import { ParticleBehavior, PhysicsConfig, PartialPhysicsConfig, PerformanceConfig, MouseState } from '../types';

import computeShader from '../shaders/particleCompute.wgsl?raw';
import renderShader from '../shaders/particleRender.wgsl?raw';

export class ParticleSystem {
  private renderer: WebGPURenderer;
  private camera: Camera;
  private lightManager: LightManager;
  
  pool: ParticlePool;
  emitter: ParticleEmitter;
  physics: PhysicsEngine;
  
  private computePipeline: GPUComputePipeline | null = null;
  private renderPipeline: GPURenderPipeline | null = null;
  
  private computeBindGroup: GPUBindGroup | null = null;
  private renderBindGroup: GPUBindGroup | null = null;
  
  private computeBindGroupLayout: GPUBindGroupLayout | null = null;
  private renderBindGroupLayout: GPUBindGroupLayout | null = null;
  
  private particleBuffer: GPUBuffer | null = null;
  private computeUniformBuffer: GPUBuffer | null = null;
  private cameraUniformBuffer: GPUBuffer | null = null;
  private lightUniformBuffer: GPUBuffer | null = null;
  private renderUniformBuffer: GPUBuffer | null = null;
  
  private particleTexture: GPUTexture | null = null;
  private particleSampler: GPUSampler | null = null;
  
  private time: number = 0;
  frameCount: number = 0;
  private useGPUCompute: boolean = true;
  
  private computeUniformData: Float32Array;
  private cameraUniformData: Float32Array;
  private renderUniformData: Float32Array;
  
  private currentMaxParticles: number;
  
  performanceConfig: PerformanceConfig = {
    targetFPS: 60,
    minFPS: 30,
    maxParticles: 500000,
    minParticles: 10000,
    enableLOD: true,
    lodDistance: 50
  };
  
  fpsHistory: number[] = [];
  currentFPS: number = 60;
  
  mouseState: MouseState = {
    x: 0,
    y: 0,
    worldX: 0,
    worldY: 0,
    worldZ: 0,
    isDown: false,
    isDragging: false,
    buttons: 0
  };
  
  constructor(
    renderer: WebGPURenderer,
    camera: Camera,
    lightManager: LightManager,
    maxParticles: number = 500000
  ) {
    this.renderer = renderer;
    this.camera = camera;
    this.lightManager = lightManager;
    
    this.currentMaxParticles = maxParticles;
    this.pool = new ParticlePool(maxParticles);
    this.emitter = new ParticleEmitter();
    this.physics = new PhysicsEngine();
    
    this.computeUniformData = new Float32Array(64);
    this.cameraUniformData = new Float32Array(80);
    this.renderUniformData = new Float32Array(16);
  }
  
  async init(): Promise<void> {
    const device = this.renderer.getDevice();
    
    this.computeBindGroupLayout = device.createBindGroupLayout({
      label: 'Compute Bind Group Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }
      ]
    });
    
    this.renderBindGroupLayout = device.createBindGroupLayout({
      label: 'Render Bind Group Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 3, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, sampler: {} }
      ]
    });
    
    this.particleBuffer = this.renderer.createStorageBuffer(this.pool.data);
    
    const computeUniformSize = 256;
    this.computeUniformBuffer = this.renderer.createBuffer(
      computeUniformSize,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    );
    
    const cameraUniformSize = 320;
    this.cameraUniformBuffer = this.renderer.createBuffer(
      cameraUniformSize,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    );
    
    const lightUniformSize = 192;
    this.lightUniformBuffer = this.renderer.createBuffer(
      lightUniformSize,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    );
    
    const renderUniformSize = 64;
    this.renderUniformBuffer = this.renderer.createBuffer(
      renderUniformSize,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    );
    
    await this.createParticleTexture();
    
    this.particleSampler = device.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      mipmapFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge'
    });
    
    const computeModule = this.renderer.createShaderModule(computeShader, 'Compute Shader');
    const renderModule = this.renderer.createShaderModule(renderShader, 'Render Shader');
    
    const computePipelineLayout = device.createPipelineLayout({
      bindGroupLayouts: [this.computeBindGroupLayout]
    });
    
    this.computePipeline = device.createComputePipeline({
      layout: computePipelineLayout,
      compute: {
        module: computeModule,
        entryPoint: 'main'
      }
    });
    
    const renderPipelineLayout = device.createPipelineLayout({
      bindGroupLayouts: [this.renderBindGroupLayout]
    });
    
    this.renderPipeline = device.createRenderPipeline({
      layout: renderPipelineLayout,
      vertex: {
        module: renderModule,
        entryPoint: 'vs_main',
        buffers: []
      },
      fragment: {
        module: renderModule,
        entryPoint: 'fs_main',
        targets: [
          {
            format: this.renderer.getFormat(),
            blend: {
              color: {
                srcFactor: 'one',
                dstFactor: 'one',
                operation: 'add'
              },
              alpha: {
                srcFactor: 'one',
                dstFactor: 'one-minus-src-alpha',
                operation: 'add'
              }
            }
          }
        ]
      },
      primitive: {
        topology: 'triangle-strip',
        cullMode: 'none'
      },
      depthStencil: {
        format: 'depth24plus',
        depthWriteEnabled: false,
        depthCompare: 'always'
      },
      multisample: {
        count: this.renderer.getSampleCount()
      }
    });
    
    this.createBindGroups();
    
    this.resizeParticleBuffer();
  }
  
  private async createParticleTexture(): Promise<void> {
    const device = this.renderer.getDevice();
    const size = 256;
    
    this.particleTexture = device.createTexture({
      size: [size, size, 1],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
    });
    
    const data = new Uint8Array(size * size * 4);
    
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const u = x / size;
        const v = y / size;
        const dx = u - 0.5;
        const dy = v - 0.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        const edge = 0.5;
        const softEdge = 0.15;
        const alpha = dist < edge ? Math.pow(1 - dist / edge, 1.5) : 0;
        const glow = dist < 0.3 ? Math.pow(1 - dist / 0.3, 2) * 0.5 : 0;
        
        const finalAlpha = Math.min(1, alpha + glow);
        const brightness = 0.8 + 0.2 * Math.sin(dist * 10);
        
        data[idx] = Math.floor(255 * brightness);
        data[idx + 1] = Math.floor(255 * brightness);
        data[idx + 2] = Math.floor(255 * brightness);
        data[idx + 3] = Math.floor(255 * finalAlpha);
      }
    }
    
    device.queue.writeTexture(
      { texture: this.particleTexture },
      data,
      { bytesPerRow: size * 4, rowsPerImage: size },
      [size, size, 1]
    );
  }
  
  private createBindGroups(): void {
    const device = this.renderer.getDevice();
    
    this.computeBindGroup = device.createBindGroup({
      layout: this.computeBindGroupLayout!,
      entries: [
        { binding: 0, resource: { buffer: this.particleBuffer! } },
        { binding: 1, resource: { buffer: this.computeUniformBuffer! } }
      ]
    });
    
    this.renderBindGroup = device.createBindGroup({
      layout: this.renderBindGroupLayout!,
      entries: [
        { binding: 0, resource: { buffer: this.particleBuffer! } },
        { binding: 1, resource: { buffer: this.cameraUniformBuffer! } },
        { binding: 2, resource: { buffer: this.lightUniformBuffer! } },
        { binding: 3, resource: { buffer: this.renderUniformBuffer! } },
        { binding: 4, resource: this.particleTexture!.createView() },
        { binding: 5, resource: this.particleSampler! }
      ]
    });
  }
  
  private resizeParticleBuffer(): void {
    if (this.particleBuffer) {
      this.particleBuffer.destroy();
    }
    
    this.particleBuffer = this.renderer.createStorageBuffer(this.pool.data);
    this.createBindGroups();
  }
  
  update(deltaTime: number): void {
    this.time += deltaTime;
    this.frameCount++;
    
    if (!this.useGPUCompute) {
      this.emitter.update(this.pool, deltaTime, this.currentMaxParticles);
      this.physics.update(this.pool, deltaTime);
      this.syncBuffer();
    } else {
      this.updateGPUCompute(deltaTime);
    }
    
    this.lightManager.update(deltaTime);
    
    if (this.frameCount % 30 === 0) {
      this.currentFPS = 1 / Math.max(deltaTime, 0.001);
      this.fpsHistory.push(this.currentFPS);
      if (this.fpsHistory.length > 60) {
        this.fpsHistory.shift();
      }
      this.adjustParticleCount();
    }
  }
  
  private updateGPUCompute(deltaTime: number): void {
    const device = this.renderer.getDevice();
    
    const behaviorIndex = Object.values(ParticleBehavior).indexOf(this.emitter.config.behavior);
    const mouseActive = this.mouseState.isDown || this.mouseState.isDragging ? 1 : 0;
    
    const data = new Float32Array(64);
    
    data[0] = deltaTime;
    data[1] = this.time;
    
    data[4] = this.physics.config.gravity.x;
    data[5] = this.physics.config.gravity.y;
    data[6] = this.physics.config.gravity.z;
    data[7] = 0;
    
    data[8] = this.physics.config.wind.x;
    data[9] = this.physics.config.wind.y;
    data[10] = this.physics.config.wind.z;
    data[11] = 0;
    
    data[12] = this.physics.config.friction;
    data[13] = this.physics.config.bounce;
    data[14] = behaviorIndex;
    data[15] = 0;
    
    data[16] = this.emitter.config.position.x;
    data[17] = this.emitter.config.position.y;
    data[18] = this.emitter.config.position.z;
    data[19] = 0;
    
    data[20] = this.emitter.config.direction.x;
    data[21] = this.emitter.config.direction.y;
    data[22] = this.emitter.config.direction.z;
    data[23] = 0;
    
    data[24] = this.mouseState.worldX;
    data[25] = this.mouseState.worldY;
    data[26] = this.mouseState.worldZ;
    data[27] = 0;
    
    data[28] = this.physics.config.sceneBounds.min.x;
    data[29] = this.physics.config.sceneBounds.min.y;
    data[30] = this.physics.config.sceneBounds.min.z;
    data[31] = 0;
    
    data[32] = this.physics.config.sceneBounds.max.x;
    data[33] = this.physics.config.sceneBounds.max.y;
    data[34] = this.physics.config.sceneBounds.max.z;
    data[35] = 0;
    
    data[36] = this.physics.config.collisionEnabled ? 1 : 0;
    data[37] = this.physics.config.particleCollision ? 1 : 0;
    data[38] = mouseActive;
    data[39] = 0;
    
    this.computeUniformData.set(data);
    device.queue.writeBuffer(this.computeUniformBuffer!, 0, this.computeUniformData as GPUAllowSharedBufferSource);
    
    const commandEncoder = device.createCommandEncoder();
    
    const computePass = commandEncoder.beginComputePass();
    computePass.setPipeline(this.computePipeline!);
    computePass.setBindGroup(0, this.computeBindGroup!);
    
    const workgroupCount = Math.ceil(this.pool.maxParticles / 256);
    computePass.dispatchWorkgroups(workgroupCount, 1, 1);
    computePass.end();
    
    device.queue.submit([commandEncoder.finish()]);
  }
  
  private syncBuffer(): void {
    this.renderer.writeBuffer(this.particleBuffer!, 0, this.pool.data as BufferSource);
  }
  
  render(): void {
    const device = this.renderer.getDevice();
    
    const viewProj = this.camera.getViewProjMatrix();
    const view = this.camera.getViewMatrix();
    const proj = this.camera.getProjMatrix();
    const camPos = this.camera.getPositionArray();
    
    this.cameraUniformData.set([...viewProj, ...view, ...proj, ...camPos, this.renderer.width, this.renderer.height, 0, 0]);
    device.queue.writeBuffer(this.cameraUniformBuffer!, 0, this.cameraUniformData as GPUAllowSharedBufferSource);
    
    const ambientData = this.lightManager.getAmbientData();
    const pointLightData = this.lightManager.getPointLightData();
    const lightData = new Float32Array(4 + pointLightData.length);
    lightData.set(ambientData, 0);
    lightData.set(pointLightData, 4);
    device.queue.writeBuffer(this.lightUniformBuffer!, 0, lightData as GPUAllowSharedBufferSource);
    
    const pixelSize = 200;
    this.renderUniformData.set([
      this.time,
      pixelSize,
      1,
      1,
      0.5,
      this.performanceConfig.enableLOD ? this.performanceConfig.lodDistance : 0,
      0,
      0
    ]);
    device.queue.writeBuffer(this.renderUniformBuffer!, 0, this.renderUniformData as GPUAllowSharedBufferSource);
    
    const commandEncoder = this.renderer.createCommandEncoder();
    
    const renderPass = this.renderer.beginRenderPass(commandEncoder, { r: 0.02, g: 0.02, b: 0.05, a: 1 });
    
    renderPass.setPipeline(this.renderPipeline!);
    renderPass.setBindGroup(0, this.renderBindGroup!);
    renderPass.draw(4, this.pool.maxParticles, 0, 0);
    
    renderPass.end();
    
    this.renderer.submit([commandEncoder.finish()]);
  }
  
  private adjustParticleCount(): void {
    if (this.fpsHistory.length < 10) return;
    
    const avgFPS = this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length;
    
    if (avgFPS < this.performanceConfig.minFPS) {
      const newMax = Math.max(
        this.performanceConfig.minParticles,
        Math.floor(this.currentMaxParticles * 0.8)
      );
      if (newMax !== this.currentMaxParticles) {
        this.currentMaxParticles = newMax;
        console.log(`降低粒子数量到: ${this.currentMaxParticles}`);
      }
    } else if (avgFPS > this.performanceConfig.targetFPS * 0.95) {
      const newMax = Math.min(
        this.performanceConfig.maxParticles,
        Math.floor(this.currentMaxParticles * 1.1)
      );
      if (newMax !== this.currentMaxParticles) {
        this.currentMaxParticles = newMax;
        console.log(`增加粒子数量到: ${this.currentMaxParticles}`);
      }
    }
  }
  
  setParticleCount(count: number): void {
    const newCount = Math.max(
      this.performanceConfig.minParticles,
      Math.min(this.performanceConfig.maxParticles, count)
    );
    
    if (newCount > this.pool.maxParticles) {
      this.pool.resize(newCount);
      this.resizeParticleBuffer();
    }
    
    this.currentMaxParticles = newCount;
  }
  
  spawnAtPosition(position: Vec3, count: number): void {
    this.emitter.emitAtPosition(this.pool, position, count, this.currentMaxParticles);
    
    if (!this.useGPUCompute) {
      this.syncBuffer();
    }
  }
  
  applyExplosion(position: Vec3, force: number = 20, radius: number = 10): void {
    this.physics.applyExplosion(this.pool, position, force, radius);
    
    if (!this.useGPUCompute) {
      this.syncBuffer();
    }
  }
  
  applyForceField(position: Vec3, force: number, radius: number, type: 'attract' | 'repel' | 'vortex'): void {
    this.physics.applyForceField(this.pool, position, force, radius, type);
    
    if (!this.useGPUCompute) {
      this.syncBuffer();
    }
  }
  
  clearParticles(): void {
    this.pool.clear();
    this.syncBuffer();
  }
  
  setPhysicsConfig(config: PartialPhysicsConfig): void {
    if (config.gravity) this.physics.setGravity(config.gravity as { x?: number; y?: number; z?: number });
    if (config.wind) this.physics.setWind(config.wind as { x?: number; y?: number; z?: number });
    if (config.friction !== undefined) this.physics.setFriction(config.friction);
    if (config.bounce !== undefined) this.physics.setBounce(config.bounce);
    if (config.collisionEnabled !== undefined) this.physics.setCollisionEnabled(config.collisionEnabled);
    if (config.particleCollision !== undefined) this.physics.setParticleCollision(config.particleCollision);
    if (config.sceneBounds) this.physics.setSceneBounds(
      new Vec3(config.sceneBounds.min.x, config.sceneBounds.min.y, config.sceneBounds.min.z),
      new Vec3(config.sceneBounds.max.x, config.sceneBounds.max.y, config.sceneBounds.max.z)
    );
  }
  
  setBehavior(behavior: ParticleBehavior): void {
    this.emitter.setBehavior(behavior);
  }
  
  setUseGPUCompute(use: boolean): void {
    this.useGPUCompute = use;
  }
  
  getActiveParticleCount(): number {
    return this.useGPUCompute ? this.currentMaxParticles : this.pool.getActiveCount();
  }
  
  getStats() {
    return {
      fps: this.currentFPS,
      avgFPS: this.fpsHistory.length > 0 ? this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length : 60,
      activeParticles: this.getActiveParticleCount(),
      maxParticles: this.currentMaxParticles,
      useGPUCompute: this.useGPUCompute,
      behavior: this.emitter.config.behavior
    };
  }
  
  destroy(): void {
    this.pool.destroy();
    
    if (this.particleBuffer) this.particleBuffer.destroy();
    if (this.computeUniformBuffer) this.computeUniformBuffer.destroy();
    if (this.cameraUniformBuffer) this.cameraUniformBuffer.destroy();
    if (this.lightUniformBuffer) this.lightUniformBuffer.destroy();
    if (this.renderUniformBuffer) this.renderUniformBuffer.destroy();
    if (this.particleTexture) this.particleTexture.destroy();
  }
}
