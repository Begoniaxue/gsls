import { Camera } from '../scene/Camera';
import { ParticleSystem } from '../particles/ParticleSystem';
import { Vec3 } from '../utils/math';
import { PartialPhysicsConfig } from '../types';

export class InputManager {
  private canvas: HTMLCanvasElement;
  private camera: Camera;
  private particleSystem: ParticleSystem;
  
  private isDragging: boolean = false;
  private isRightDragging: boolean = false;
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;
  private mouseDownPos: { x: number; y: number } | null = null;
  private dragThreshold: number = 5;
  
  private rotateSpeed: number = 0.005;
  private panSpeed: number = 1;
  private zoomSpeed: number = 0.1;
  
  private keyStates: Map<string, boolean> = new Map();
  
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  
  constructor(canvas: HTMLCanvasElement, camera: Camera, particleSystem: ParticleSystem) {
    this.canvas = canvas;
    this.camera = camera;
    this.particleSystem = particleSystem;
    
    this.onMouseMoveBound = this.onMouseMove.bind(this);
    this.onMouseDownBound = this.onMouseDown.bind(this);
    this.onMouseUpBound = this.onMouseUp.bind(this);
    this.onWheelBound = this.onWheel.bind(this);
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onContextMenuBound = (e) => e.preventDefault();
    
    this.attachEvents();
  }
  
  private attachEvents(): void {
    this.canvas.addEventListener('mousemove', this.onMouseMoveBound);
    this.canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.canvas.addEventListener('wheel', this.onWheelBound, { passive: false });
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.canvas.addEventListener('contextmenu', this.onContextMenuBound);
  }
  
  private detachEvents(): void {
    this.canvas.removeEventListener('mousemove', this.onMouseMoveBound);
    this.canvas.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.canvas.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.canvas.removeEventListener('contextmenu', this.onContextMenuBound);
  }
  
  private getScreenPos(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    };
  }
  
  private onMouseDown(e: MouseEvent): void {
    const pos = this.getScreenPos(e);
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    this.mouseDownPos = { x: e.clientX, y: e.clientY };
    
    this.particleSystem.mouseState.x = pos.x;
    this.particleSystem.mouseState.y = pos.y;
    this.particleSystem.mouseState.buttons = e.buttons;
    this.particleSystem.mouseState.isDown = true;
    
    const worldPos = this.camera.screenToWorld(pos.x, pos.y, 0.5);
    this.particleSystem.mouseState.worldX = worldPos.x;
    this.particleSystem.mouseState.worldY = worldPos.y;
    this.particleSystem.mouseState.worldZ = worldPos.z;
    
    if (e.button === 0) {
      this.isDragging = false;
    } else if (e.button === 2) {
      this.isRightDragging = true;
    }
  }
  
  private onMouseMove(e: MouseEvent): void {
    const pos = this.getScreenPos(e);
    this.particleSystem.mouseState.x = pos.x;
    this.particleSystem.mouseState.y = pos.y;
    
    const worldPos = this.camera.screenToWorld(pos.x, pos.y, 0.5);
    this.particleSystem.mouseState.worldX = worldPos.x;
    this.particleSystem.mouseState.worldY = worldPos.y;
    this.particleSystem.mouseState.worldZ = worldPos.z;
    
    if (this.mouseDownPos && !this.isDragging && !this.isRightDragging) {
      const dx = e.clientX - this.mouseDownPos.x;
      const dy = e.clientY - this.mouseDownPos.y;
      if (Math.sqrt(dx * dx + dy * dy) > this.dragThreshold) {
        if (e.buttons === 1) {
          this.isDragging = true;
          this.particleSystem.mouseState.isDragging = true;
        }
      }
    }
    
    if (this.isDragging && e.buttons === 1) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      
      if (this.keyStates.has('Shift') || e.shiftKey) {
        this.camera.pan(dx * this.panSpeed, dy * this.panSpeed);
      } else {
        this.camera.rotate(dx * this.rotateSpeed, -dy * this.rotateSpeed);
      }
      
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
    
    if (this.isRightDragging && e.buttons === 2) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      
      this.camera.pan(dx * this.panSpeed, dy * this.panSpeed);
      
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
    
    if (e.buttons === 1 && this.isDragging) {
      this.particleSystem.applyForceField(
        new Vec3(
          this.particleSystem.mouseState.worldX,
          this.particleSystem.mouseState.worldY,
          this.particleSystem.mouseState.worldZ
        ),
        10,
        5,
        'vortex'
      );
    }
  }
  
  private onMouseUp(e: MouseEvent): void {
    const pos = this.getScreenPos(e);
    
    this.particleSystem.mouseState.isDown = false;
    this.particleSystem.mouseState.buttons = 0;
    
    if (this.isDragging) {
      this.particleSystem.mouseState.isDragging = false;
      this.isDragging = false;
    }
    
    if (this.isRightDragging) {
      this.isRightDragging = false;
    }
    
    if (e.button === 0 && this.mouseDownPos) {
      const dx = e.clientX - this.mouseDownPos.x;
      const dy = e.clientY - this.mouseDownPos.y;
      
      if (Math.sqrt(dx * dx + dy * dy) < this.dragThreshold) {
        const worldPos = this.camera.screenToWorld(pos.x, pos.y, 0.5);
        
        if (this.keyStates.has('Shift')) {
          this.particleSystem.applyExplosion(
            new Vec3(worldPos.x, worldPos.y, worldPos.z),
            30,
            8
          );
        } else if (this.keyStates.has('Control')) {
          this.particleSystem.spawnAtPosition(
            new Vec3(worldPos.x, worldPos.y, worldPos.z),
            5000
          );
        } else {
          this.particleSystem.spawnAtPosition(
            new Vec3(worldPos.x, worldPos.y, worldPos.z),
            1000
          );
        }
      }
    }
    
    this.mouseDownPos = null;
  }
  
  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    
    const delta = e.deltaY > 0 ? 1 : -1;
    this.camera.zoom(delta * this.zoomSpeed);
  }
  
  private onKeyDown(e: KeyboardEvent): void {
    this.keyStates.set(e.key, true);
    
    const speed = 0.5;
    const force = 20;
    const radius = 10;
    const worldPos = new Vec3(
      this.particleSystem.mouseState.worldX,
      this.particleSystem.mouseState.worldY,
      this.particleSystem.mouseState.worldZ
    );
    
    switch (e.key) {
      case '1':
        this.particleSystem.emitter.setRate(500);
        break;
      case '2':
        this.particleSystem.emitter.setRate(2000);
        break;
      case '3':
        this.particleSystem.emitter.setRate(5000);
        break;
      case 'c':
      case 'C':
        this.particleSystem.clearParticles();
        break;
      case 'g':
      case 'G':
        const newGravity = this.particleSystem.physics.config.gravity.y === 0 ? -9.8 : 0;
        const gravityConfig: PartialPhysicsConfig = { gravity: { y: newGravity } };
        this.particleSystem.setPhysicsConfig(gravityConfig);
        break;
      case 'w':
      case 'W':
        const newWind = this.particleSystem.physics.config.wind.x === 0 ? 2 : 0;
        const windConfig: PartialPhysicsConfig = { wind: { x: newWind } };
        this.particleSystem.setPhysicsConfig(windConfig);
        break;
      case ' ':
        e.preventDefault();
        this.particleSystem.applyExplosion(worldPos, force, radius);
        break;
      case 'ArrowUp':
        this.camera.zoom(-this.zoomSpeed);
        break;
      case 'ArrowDown':
        this.camera.zoom(this.zoomSpeed);
        break;
      case 'ArrowLeft':
        this.camera.rotate(-this.rotateSpeed * 10, 0);
        break;
      case 'ArrowRight':
        this.camera.rotate(this.rotateSpeed * 10, 0);
        break;
    }
  }
  
  private onKeyUp(e: KeyboardEvent): void {
    this.keyStates.delete(e.key);
  }
  
  isKeyPressed(key: string): boolean {
    return this.keyStates.has(key);
  }
  
  setRotateSpeed(speed: number): void {
    this.rotateSpeed = speed;
  }
  
  setPanSpeed(speed: number): void {
    this.panSpeed = speed;
  }
  
  setZoomSpeed(speed: number): void {
    this.zoomSpeed = speed;
  }
  
  update(deltaTime: number): void {
    const moveSpeed = 5 * deltaTime;
    const forward = new Vec3(0, 0, -1);
    const right = new Vec3(1, 0, 0);
    
    if (this.keyStates.has('w') || this.keyStates.has('W')) {
      if (!this.isDragging && !this.isRightDragging) {
        this.camera.pan(0, -moveSpeed * 100);
      }
    }
    if (this.keyStates.has('s') || this.keyStates.has('S')) {
      if (!this.isDragging && !this.isRightDragging) {
        this.camera.pan(0, moveSpeed * 100);
      }
    }
    if (this.keyStates.has('a') || this.keyStates.has('A')) {
      if (!this.isDragging && !this.isRightDragging) {
        this.camera.pan(-moveSpeed * 100, 0);
      }
    }
    if (this.keyStates.has('d') || this.keyStates.has('D')) {
      if (!this.isDragging && !this.isRightDragging) {
        this.camera.pan(moveSpeed * 100, 0);
      }
    }
  }
  
  destroy(): void {
    this.detachEvents();
    this.keyStates.clear();
  }
}
