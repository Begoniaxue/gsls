import { Color, Vec3 } from '../utils/math';

export class PointLight {
  position: Vec3;
  color: Color;
  intensity: number;
  range: number;
  attenuation: number;

  constructor(
    position: Vec3 = new Vec3(5, 5, 5),
    color: Color = new Color(1, 1, 1),
    intensity: number = 1,
    range: number = 20,
    attenuation: number = 2
  ) {
    this.position = position.clone();
    this.color = color.clone();
    this.intensity = intensity;
    this.range = range;
    this.attenuation = attenuation;
  }

  getColorArray(): [number, number, number, number] {
    return [this.color.r, this.color.g, this.color.b, this.intensity];
  }

  getPositionArray(): [number, number, number, number] {
    return [this.position.x, this.position.y, this.position.z, 1.0];
  }

  getParamsArray(): [number, number, number, number] {
    return [this.intensity, this.range, this.attenuation, 0.0];
  }
}

export class AmbientLight {
  color: Color;
  intensity: number;

  constructor(color: Color = new Color(1, 1, 1), intensity: number = 0.3) {
    this.color = color.clone();
    this.intensity = intensity;
  }

  getArray(): [number, number, number, number] {
    return [this.color.r, this.color.g, this.color.b, this.intensity];
  }
}

export class LightManager {
  ambient: AmbientLight;
  pointLights: PointLight[] = [];
  maxPointLights: number = 4;

  constructor() {
    this.ambient = new AmbientLight(new Color(0.3, 0.3, 0.4), 0.3);
    this.addPointLight(new PointLight(
      new Vec3(5, 8, 5),
      new Color(1, 0.95, 0.85),
      1.5,
      30,
      2
    ));
    this.addPointLight(new PointLight(
      new Vec3(-5, 3, -5),
      new Color(0.6, 0.8, 1),
      0.8,
      25,
      2.5
    ));
  }

  addPointLight(light: PointLight): boolean {
    if (this.pointLights.length >= this.maxPointLights) {
      return false;
    }
    this.pointLights.push(light);
    return true;
  }

  removePointLight(index: number): boolean {
    if (index >= 0 && index < this.pointLights.length) {
      this.pointLights.splice(index, 1);
      return true;
    }
    return false;
  }

  getPointLight(index: number): PointLight | null {
    if (index >= 0 && index < this.pointLights.length) {
      return this.pointLights[index];
    }
    return null;
  }

  getAmbientData(): Float32Array {
    return new Float32Array(this.ambient.getArray());
  }

  getPointLightData(): Float32Array {
    const data = new Float32Array(this.maxPointLights * 12);
    
    for (let i = 0; i < this.maxPointLights; i++) {
      const light = this.pointLights[i];
      const offset = i * 12;
      
      if (light) {
        data.set(light.getPositionArray(), offset);
        data.set(light.getColorArray(), offset + 4);
        data.set(light.getParamsArray(), offset + 8);
      } else {
        data.set([0, 0, 0, 0], offset);
        data.set([0, 0, 0, 0], offset + 4);
        data.set([0, 0, 0, 0], offset + 8);
      }
    }
    
    return data;
  }

  update(deltaTime: number): void {
    const time = performance.now() * 0.001;
    for (let i = 0; i < this.pointLights.length; i++) {
      const light = this.pointLights[i];
      const phase = time * (1 + i * 0.3);
      light.position.x = Math.sin(phase) * 8 + (i * 3 - 3);
      light.position.y = 3 + Math.cos(phase * 0.7) * 4;
      light.position.z = Math.cos(phase * 1.3) * 8 + (i * 2 - 2);
    }
  }
}
