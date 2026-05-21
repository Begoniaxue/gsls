export class WebGPURenderer {
  private canvas: HTMLCanvasElement;
  private adapter: GPUAdapter | null = null;
  private device: GPUDevice | null = null;
  private context: GPUCanvasContext | null = null;
  private format: GPUTextureFormat = 'bgra8unorm';
  private depthTexture: GPUTexture | null = null;
  private depthTextureView: GPUTextureView | null = null;
  private _width: number = 0;
  private _height: number = 0;
  private sampleCount: number = 4;
  private msaaTexture: GPUTexture | null = null;
  private msaaTextureView: GPUTextureView | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  get width(): number {
    return this._width;
  }

  get height(): number {
    return this._height;
  }

  getDevice(): GPUDevice {
    if (!this.device) {
      throw new Error('WebGPU device not initialized');
    }
    return this.device;
  }

  getContext(): GPUCanvasContext {
    if (!this.context) {
      throw new Error('WebGPU context not initialized');
    }
    return this.context;
  }

  getFormat(): GPUTextureFormat {
    return this.format;
  }

  getDepthTextureView(): GPUTextureView {
    if (!this.depthTextureView) {
      throw new Error('Depth texture not initialized');
    }
    return this.depthTextureView;
  }

  getMSAATextureView(): GPUTextureView | null {
    return this.msaaTextureView;
  }

  getSampleCount(): number {
    return this.sampleCount;
  }

  async init(): Promise<void> {
    if (!navigator.gpu) {
      throw new Error('WebGPU is not supported in this browser');
    }

    this.adapter = await navigator.gpu.requestAdapter({
      powerPreference: 'high-performance',
    });

    if (!this.adapter) {
      throw new Error('No WebGPU adapter found');
    }

    const requiredFeatures: GPUFeatureName[] = [];
    if (this.adapter.features.has('timestamp-query')) {
      requiredFeatures.push('timestamp-query');
    }

    this.device = await this.adapter.requestDevice({
      requiredFeatures,
      requiredLimits: {
        maxComputeWorkgroupStorageSize: this.adapter.limits.maxComputeWorkgroupStorageSize,
        maxStorageBufferBindingSize: this.adapter.limits.maxStorageBufferBindingSize,
        maxBufferSize: this.adapter.limits.maxBufferSize,
        maxComputeWorkgroupSizeX: this.adapter.limits.maxComputeWorkgroupSizeX,
        maxComputeWorkgroupSizeY: this.adapter.limits.maxComputeWorkgroupSizeY,
        maxComputeWorkgroupSizeZ: this.adapter.limits.maxComputeWorkgroupSizeZ,
        maxComputeInvocationsPerWorkgroup: this.adapter.limits.maxComputeInvocationsPerWorkgroup,
      },
    });

    this.device.lost.then((info) => {
      console.error('WebGPU device lost:', info);
    });

    this.context = this.canvas.getContext('webgpu');
    if (!this.context) {
      throw new Error('Failed to get WebGPU canvas context');
    }

    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: 'premultiplied',
    });

    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const displayWidth = Math.floor(this.canvas.clientWidth * dpr);
    const displayHeight = Math.floor(this.canvas.clientHeight * dpr);

    if (this._width === displayWidth && this._height === displayHeight) {
      return;
    }

    this._width = displayWidth;
    this._height = displayHeight;
    this.canvas.width = displayWidth;
    this.canvas.height = displayHeight;

    if (this.device) {
      this.createDepthTexture();
      this.createMSAATexture();
    }
  }

  private createDepthTexture(): void {
    if (!this.device) return;

    if (this.depthTexture) {
      this.depthTexture.destroy();
    }

    this.depthTexture = this.device.createTexture({
      size: [this._width, this._height],
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
      sampleCount: this.sampleCount,
    });

    this.depthTextureView = this.depthTexture.createView();
  }

  private createMSAATexture(): void {
    if (!this.device) return;

    if (this.msaaTexture) {
      this.msaaTexture.destroy();
    }

    if (this.sampleCount > 1) {
      this.msaaTexture = this.device.createTexture({
        size: [this._width, this._height],
        format: this.format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
        sampleCount: this.sampleCount,
      });

      this.msaaTextureView = this.msaaTexture.createView();
    } else {
      this.msaaTexture = null;
      this.msaaTextureView = null;
    }
  }

  beginRenderPass(
    commandEncoder: GPUCommandEncoder,
    clearColor: { r: number; g: number; b: number; a: number } = { r: 0.0, g: 0.0, b: 0.0, a: 1.0 }
  ): GPURenderPassEncoder {
    const view = this.msaaTextureView ?? this.context!.getCurrentTexture().createView();

    const renderPass = commandEncoder.beginRenderPass({
      colorAttachments: [
        {
          view,
          resolveTarget: this.msaaTextureView ? this.context!.getCurrentTexture().createView() : undefined,
          clearValue: clearColor,
          loadOp: 'clear',
          storeOp: this.msaaTextureView ? 'discard' : 'store',
        },
      ],
      depthStencilAttachment: {
        view: this.depthTextureView!,
        depthClearValue: 1.0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });

    return renderPass;
  }

  createShaderModule(code: string, label?: string): GPUShaderModule {
    return this.device!.createShaderModule({
      label,
      code,
    });
  }

  createBuffer(
    size: number,
    usage: GPUBufferUsageFlags,
    mappedAtCreation: boolean = false
  ): GPUBuffer {
    return this.device!.createBuffer({
      size,
      usage,
      mappedAtCreation,
    });
  }

  createUniformBuffer(data: Float32Array): GPUBuffer {
    const buffer = this.createBuffer(data.byteLength, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.device!.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
    return buffer;
  }

  createStorageBuffer(data: Float32Array | Uint32Array): GPUBuffer {
    const buffer = this.createBuffer(
      data.byteLength,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC
    );
    this.device!.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
    return buffer;
  }

  createVertexBuffer(data: Float32Array): GPUBuffer {
    const buffer = this.createBuffer(
      data.byteLength,
      GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
    );
    this.device!.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
    return buffer;
  }

  createIndexBuffer(data: Uint16Array | Uint32Array): GPUBuffer {
    const buffer = this.createBuffer(
      data.byteLength,
      GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST
    );
    this.device!.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
    return buffer;
  }

  createBindGroup(layout: GPUBindGroupLayout, entries: GPUBindGroupEntry[], label?: string): GPUBindGroup {
    return this.device!.createBindGroup({
      label,
      layout,
      entries,
    });
  }

  createBindGroupLayout(entries: GPUBindGroupLayoutEntry[], label?: string): GPUBindGroupLayout {
    return this.device!.createBindGroupLayout({
      label,
      entries,
    });
  }

  createPipelineLayout(
    bindGroupLayouts: GPUBindGroupLayout[],
    label?: string
  ): GPUPipelineLayout {
    return this.device!.createPipelineLayout({
      label,
      bindGroupLayouts,
    });
  }

  createRenderPipeline(
    descriptor: GPURenderPipelineDescriptor
  ): GPURenderPipeline {
    return this.device!.createRenderPipeline(descriptor);
  }

  createComputePipeline(
    descriptor: GPUComputePipelineDescriptor
  ): GPUComputePipeline {
    return this.device!.createComputePipeline(descriptor);
  }

  createCommandEncoder(label?: string): GPUCommandEncoder {
    return this.device!.createCommandEncoder({ label });
  }

  submit(commands: GPUCommandBuffer[]): void {
    this.device!.queue.submit(commands);
  }

  writeBuffer(buffer: GPUBuffer, offset: number, data: BufferSource): void {
    this.device!.queue.writeBuffer(buffer, offset, data);
  }

  destroy(): void {
    if (this.depthTexture) {
      this.depthTexture.destroy();
    }
    if (this.msaaTexture) {
      this.msaaTexture.destroy();
    }
    if (this.context) {
      this.context.unconfigure();
    }
  }
}
