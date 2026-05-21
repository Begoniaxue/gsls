import { mat4, quat, vec3, vec4 } from 'gl-matrix';
import { Vec3, degToRad, clamp } from '../utils/math';

export class Camera {
  position: Vec3;
  target: Vec3;
  up: Vec3;
  fov: number;
  aspect: number;
  near: number;
  far: number;

  yaw: number = 0;
  pitch: number = 0;
  distance: number = 10;
  minDistance: number = 2;
  maxDistance: number = 50;

  viewMatrix: mat4 = mat4.create();
  projMatrix: mat4 = mat4.create();
  viewProjMatrix: mat4 = mat4.create();
  inverseViewMatrix: mat4 = mat4.create();
  inverseProjMatrix: mat4 = mat4.create();

  private isDirty: boolean = true;

  constructor(
    position: Vec3 = new Vec3(0, 2, 5),
    target: Vec3 = new Vec3(0, 0, 0),
    fov: number = 60,
    near: number = 0.1,
    far: number = 100
  ) {
    this.position = position.clone();
    this.target = target.clone();
    this.up = new Vec3(0, 1, 0);
    this.fov = fov;
    this.aspect = 1;
    this.near = near;
    this.far = far;

    this.updateSpherical();
  }

  updateSpherical(): void {
    const toTarget = Vec3.sub(this.position, this.target);
    this.distance = toTarget.length();
    this.yaw = Math.atan2(toTarget.x, toTarget.z);
    this.pitch = Math.asin(toTarget.y / this.distance);
    this.isDirty = true;
  }

  setAspect(aspect: number): void {
    this.aspect = aspect;
    this.isDirty = true;
  }

  setPosition(position: Vec3): void {
    this.position.copy(position);
    this.updateSpherical();
  }

  setTarget(target: Vec3): void {
    this.target.copy(target);
    this.updateSpherical();
  }

  setDistance(distance: number): void {
    this.distance = clamp(distance, this.minDistance, this.maxDistance);
    this.isDirty = true;
  }

  rotate(deltaYaw: number, deltaPitch: number): void {
    this.yaw += deltaYaw;
    this.pitch += deltaPitch;
    this.pitch = clamp(this.pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
    this.isDirty = true;
  }

  pan(deltaX: number, deltaY: number): void {
    const toTarget = Vec3.sub(this.position, this.target);
    const forward = toTarget.clone().normalize();
    const right = Vec3.cross(forward, this.up).normalize();
    const actualUp = Vec3.cross(right, forward).normalize();

    const panSpeed = this.distance * 0.001;
    const offset = new Vec3(
      -deltaX * panSpeed,
      deltaY * panSpeed,
      0
    );

    const worldOffset = new Vec3(
      right.x * offset.x + actualUp.x * offset.y,
      right.y * offset.x + actualUp.y * offset.y,
      right.z * offset.x + actualUp.z * offset.y
    );

    this.position.add(worldOffset);
    this.target.add(worldOffset);
    this.isDirty = true;
  }

  zoom(delta: number): void {
    this.distance += delta * this.distance * 0.1;
    this.distance = clamp(this.distance, this.minDistance, this.maxDistance);
    this.isDirty = true;
  }

  update(): void {
    if (!this.isDirty) return;

    const targetVec: vec3 = [this.target.x, this.target.y, this.target.z];
    
    const positionVec: vec3 = [
      this.target.x + this.distance * Math.sin(this.yaw) * Math.cos(this.pitch),
      this.target.y + this.distance * Math.sin(this.pitch),
      this.target.z + this.distance * Math.cos(this.yaw) * Math.cos(this.pitch)
    ];
    
    this.position.set(positionVec[0], positionVec[1], positionVec[2]);

    const upVec: vec3 = [this.up.x, this.up.y, this.up.z];
    
    mat4.lookAt(this.viewMatrix, positionVec, targetVec, upVec);
    mat4.perspective(this.projMatrix, degToRad(this.fov), this.aspect, this.near, this.far);
    mat4.multiply(this.viewProjMatrix, this.projMatrix, this.viewMatrix);
    
    mat4.invert(this.inverseViewMatrix, this.viewMatrix);
    mat4.invert(this.inverseProjMatrix, this.projMatrix);

    this.isDirty = false;
  }

  getViewMatrix(): mat4 {
    this.update();
    return this.viewMatrix;
  }

  getProjMatrix(): mat4 {
    this.update();
    return this.projMatrix;
  }

  getViewProjMatrix(): mat4 {
    this.update();
    return this.viewProjMatrix;
  }

  getPositionArray(): [number, number, number, number] {
    return [this.position.x, this.position.y, this.position.z, 1.0];
  }

  screenToWorld(screenX: number, screenY: number, depth: number = 0.5): Vec3 {
    const ndcX = (screenX * 2) - 1;
    const ndcY = 1 - (screenY * 2);
    const ndcZ = depth * 2 - 1;
    const ndcW = 1;

    const clipPos: vec4 = [ndcX, ndcY, ndcZ, ndcW];
    const viewPos: vec4 = [0, 0, 0, 0];
    const worldPos: vec4 = [0, 0, 0, 0];

    vec4.transformMat4(viewPos, clipPos, this.inverseProjMatrix);
    viewPos[3] = 0;
    vec4.transformMat4(worldPos, viewPos, this.inverseViewMatrix);

    const w = worldPos[3];
    return new Vec3(worldPos[0] / w, worldPos[1] / w, worldPos[2] / w);
  }

  getRay(screenX: number, screenY: number): { origin: Vec3; direction: Vec3 } {
    const far = this.screenToWorld(screenX, screenY, 1);
    const near = this.screenToWorld(screenX, screenY, 0);
    
    const direction = Vec3.sub(far, near).normalize();
    
    return {
      origin: this.position.clone(),
      direction
    };
  }
}
