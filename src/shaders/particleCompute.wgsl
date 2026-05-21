struct ParticleData {
  position: vec4<f32>,
  velocity: vec4<f32>,
  acceleration: vec4<f32>,
  color: vec4<f32>,
  sizeLife: vec4<f32>,
};

struct Uniforms {
  deltaTime: f32,
  time: f32,
  gravity: vec4<f32>,
  wind: vec4<f32>,
  friction: f32,
  bounce: f32,
  behavior: u32,
  pad0: u32,
  emitterPos: vec4<f32>,
  emitterDir: vec4<f32>,
  mouseWorld: vec4<f32>,
  boundsMin: vec4<f32>,
  boundsMax: vec4<f32>,
  collisionEnabled: u32,
  particleCollision: u32,
  mouseActive: u32,
  pad1: u32,
};

@group(0) @binding(0)
var<storage, read_write> particles: array<ParticleData>;

@group(0) @binding(1)
var<uniform> uniforms: Uniforms;

fn hash11(p: f32) -> f32 {
  var p2 = fract(p * 0.1031);
  p2 = p2 * (p2 + 33.33);
  p2 = p2 * (p2 + p2);
  return fract(p2);
}

fn hash33(p: vec3<f32>) -> vec3<f32> {
  var p3 = fract(p * vec3<f32>(0.1031, 0.1030, 0.0973));
  p3 = p3 + dot(p3, p3.yzx + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

fn makeParticle(pos: vec3<f32>, vel: vec3<f32>, col: vec4<f32>, size: f32, maxLife: f32) -> ParticleData {
  var p: ParticleData;
  p.position = vec4<f32>(pos, 1.0);
  p.velocity = vec4<f32>(vel, 0.0);
  p.acceleration = vec4<f32>(0.0, 0.0, 0.0, 0.0);
  p.color = col;
  p.sizeLife = vec4<f32>(maxLife, 0.0, size, maxLife);
  return p;
}

fn updateEmitter(idx: u32, p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  let rand = hash33(vec3<f32>(f32(idx), uniforms.time, f32(idx) * 0.123));
  
  if (result.sizeLife.x <= 0.0) {
    let emitChance = hash11(f32(idx) + uniforms.time * 10.0);
    if (emitChance < 0.3) {
      let spread = rand * 2.0 - 1.0;
      let vel = normalize(uniforms.emitterDir.xyz + spread * 0.5) * (2.0 + rand.x * 3.0);
      let col = vec4<f32>(1.0, 0.5 + rand.y * 0.5, 0.2 + rand.z * 0.3, 1.0);
      let size = 0.05 + rand.x * 0.1;
      let maxLife = 2.0 + rand.y * 3.0;
      result = makeParticle(uniforms.emitterPos.xyz, vel, col, size, maxLife);
    }
  }
  return result;
}

fn updateExplosion(idx: u32, p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  let rand = hash33(vec3<f32>(f32(idx), uniforms.time, f32(idx) * 0.456));
  
  if (result.sizeLife.x <= 0.0) {
    let emitChance = hash11(f32(idx) + uniforms.time * 5.0);
    if (emitChance < 0.1) {
      let dir = normalize(rand * 2.0 - 1.0);
      let vel = dir * (5.0 + rand.x * 10.0);
      let hotColor = vec3<f32>(1.0, 0.8 + rand.y * 0.2, 0.3 + rand.z * 0.3);
      let col = vec4<f32>(hotColor, 1.0);
      let size = 0.1 + rand.x * 0.2;
      let maxLife = 1.0 + rand.y * 2.0;
      result = makeParticle(uniforms.emitterPos.xyz, vel, col, size, maxLife);
    }
  }
  return result;
}

fn updateVortex(idx: u32, p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  let rand = hash33(vec3<f32>(f32(idx), uniforms.time * 0.5, f32(idx) * 0.789));
  
  if (result.sizeLife.x <= 0.0) {
    let emitChance = hash11(f32(idx) + uniforms.time * 8.0);
    if (emitChance < 0.2) {
      let angle = rand.x * 6.28318;
      let radius = 1.0 + rand.y * 3.0;
      let pos = vec3<f32>(
        uniforms.emitterPos.x + cos(angle) * radius,
        uniforms.emitterPos.y + rand.z * 2.0 - 1.0,
        uniforms.emitterPos.z + sin(angle) * radius
      );
      let vel = vec3<f32>(0.0, 0.0, 0.0);
      let hue = fract(angle / 6.28318 + uniforms.time * 0.1);
      let col = vec4<f32>(
        0.5 + 0.5 * sin(hue * 6.28318),
        0.5 + 0.5 * sin(hue * 6.28318 + 2.094),
        0.5 + 0.5 * sin(hue * 6.28318 + 4.188),
        1.0
      );
      let size = 0.08 + rand.x * 0.15;
      let maxLife = 3.0 + rand.y * 4.0;
      result = makeParticle(pos, vel, col, size, maxLife);
    }
  }
  
  if (result.sizeLife.x > 0.0) {
    let pos = result.position.xyz - uniforms.emitterPos.xyz;
    let dist = length(pos.xz);
    let angle = atan2(pos.z, pos.x);
    
    let vortexStrength = 3.0;
    let liftStrength = 2.0;
    let pullStrength = 0.5;
    
    let tangent = vec3<f32>(-sin(angle), 0.0, cos(angle));
    let radial = normalize(vec3<f32>(pos.x, 0.0, pos.z));
    
    result.velocity.xyz = result.velocity.xyz + tangent * vortexStrength * dt;
    result.velocity.y = result.velocity.y + liftStrength * dt;
    result.velocity.xyz = result.velocity.xyz - radial * pullStrength * dt;
  }
  return result;
}

fn updateDrift(idx: u32, p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  let rand = hash33(vec3<f32>(f32(idx) * 0.321, uniforms.time * 0.3, f32(idx) * 0.654));
  
  if (result.sizeLife.x <= 0.0) {
    let emitChance = hash11(f32(idx) + uniforms.time * 3.0);
    if (emitChance < 0.15) {
      let spawnPos = uniforms.emitterPos.xyz + (rand * 2.0 - 1.0) * 5.0;
      let finalPos = vec3<f32>(spawnPos.x, uniforms.boundsMax.y, spawnPos.z);
      let vel = vec3<f32>(0.0, -1.0 - rand.y * 2.0, 0.0);
      let white = vec3<f32>(0.8 + rand.x * 0.2, 0.9 + rand.y * 0.1, 1.0);
      let col = vec4<f32>(white, 0.8);
      let size = 0.03 + rand.x * 0.05;
      let maxLife = 5.0 + rand.y * 5.0;
      result = makeParticle(finalPos, vel, col, size, maxLife);
    }
  }
  
  if (result.sizeLife.x > 0.0) {
    let noise = sin(result.position.x * 0.5 + uniforms.time) * 
                cos(result.position.z * 0.5 + uniforms.time * 0.7);
    result.velocity.x = result.velocity.x + noise * dt * 0.5;
    result.velocity.z = result.velocity.z + noise * dt * 0.3;
  }
  return result;
}

fn updateFollow(idx: u32, p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  let rand = hash33(vec3<f32>(f32(idx) * 0.111, uniforms.time * 0.2, f32(idx) * 0.222));
  
  if (result.sizeLife.x <= 0.0) {
    let emitChance = hash11(f32(idx) + uniforms.time * 15.0);
    if (emitChance < 0.25) {
      let offset = (rand * 2.0 - 1.0) * 0.5;
      let pos = uniforms.emitterPos.xyz + offset;
      let vel = vec3<f32>(0.0, 0.0, 0.0);
      let col = vec4<f32>(0.2 + rand.x * 0.3, 0.6 + rand.y * 0.4, 1.0, 1.0);
      let size = 0.05 + rand.x * 0.1;
      let maxLife = 1.5 + rand.y * 2.0;
      result = makeParticle(pos, vel, col, size, maxLife);
    }
  }
  
  if (result.sizeLife.x > 0.0 && uniforms.mouseActive == 1u) {
    let toMouse = uniforms.mouseWorld.xyz - result.position.xyz;
    let dist = length(toMouse);
    if (dist > 0.1) {
      let followStrength = 5.0 / max(dist, 0.5);
      result.velocity.xyz = result.velocity.xyz + normalize(toMouse) * followStrength * dt;
    }
  }
  return result;
}

fn updateRandom(idx: u32, p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  let rand = hash33(vec3<f32>(f32(idx) * 0.999, uniforms.time * 0.4, f32(idx) * 0.888));
  
  if (result.sizeLife.x <= 0.0) {
    let emitChance = hash11(f32(idx) + uniforms.time * 6.0);
    if (emitChance < 0.12) {
      let bounds = uniforms.boundsMax.xyz - uniforms.boundsMin.xyz;
      let pos = uniforms.boundsMin.xyz + rand * bounds;
      let vel = (rand * 2.0 - 1.0) * 3.0;
      let col = vec4<f32>(rand.x, rand.y, rand.z, 1.0);
      let size = 0.05 + rand.x * 0.15;
      let maxLife = 2.0 + rand.y * 4.0;
      result = makeParticle(pos, vel, col, size, maxLife);
    }
  }
  
  if (result.sizeLife.x > 0.0) {
    let noise = hash33(result.position.xyz + uniforms.time) * 2.0 - 1.0;
    result.velocity.xyz = result.velocity.xyz + noise * dt * 2.0;
  }
  return result;
}

fn checkSceneCollision(p: ParticleData, dt: f32) -> ParticleData {
  var result = p;
  if (uniforms.collisionEnabled == 0u) {
    return result;
  }
  
  let pos = result.position.xyz;
  let vel = result.velocity.xyz;
  let radius = result.sizeLife.z * 0.5;
  
  if (pos.x - radius < uniforms.boundsMin.x) {
    result.position.x = uniforms.boundsMin.x + radius;
    result.velocity.x = abs(vel.x) * uniforms.bounce;
  }
  if (pos.x + radius > uniforms.boundsMax.x) {
    result.position.x = uniforms.boundsMax.x - radius;
    result.velocity.x = -abs(vel.x) * uniforms.bounce;
  }
  if (pos.y - radius < uniforms.boundsMin.y) {
    result.position.y = uniforms.boundsMin.y + radius;
    result.velocity.y = abs(vel.y) * uniforms.bounce;
    result.velocity.x = result.velocity.x * (1.0 - uniforms.friction * dt);
    result.velocity.z = result.velocity.z * (1.0 - uniforms.friction * dt);
  }
  if (pos.y + radius > uniforms.boundsMax.y) {
    result.position.y = uniforms.boundsMax.y - radius;
    result.velocity.y = -abs(vel.y) * uniforms.bounce;
  }
  if (pos.z - radius < uniforms.boundsMin.z) {
    result.position.z = uniforms.boundsMin.z + radius;
    result.velocity.z = abs(vel.z) * uniforms.bounce;
  }
  if (pos.z + radius > uniforms.boundsMax.z) {
    result.position.z = uniforms.boundsMax.z - radius;
    result.velocity.z = -abs(vel.z) * uniforms.bounce;
  }
  return result;
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) global_id: vec3<u32>) {
  let idx = global_id.x;
  if (idx >= arrayLength(&particles)) {
    return;
  }
  
  let dt = uniforms.deltaTime;
  var p = particles[idx];
  
  switch (uniforms.behavior) {
    case 0u: { p = updateEmitter(idx, p, dt); }
    case 1u: { p = updateExplosion(idx, p, dt); }
    case 2u: { p = updateVortex(idx, p, dt); }
    case 3u: { p = updateDrift(idx, p, dt); }
    case 4u: { p = updateFollow(idx, p, dt); }
    case 5u: { p = updateRandom(idx, p, dt); }
    default: { p = updateEmitter(idx, p, dt); }
  }
  
  if (p.sizeLife.x > 0.0) {
    p.velocity.xyz = p.velocity.xyz + uniforms.gravity.xyz * dt;
    p.velocity.xyz = p.velocity.xyz + uniforms.wind.xyz * dt;
    
    let drag = pow(1.0 - uniforms.friction, dt * 60.0);
    p.velocity.xyz = p.velocity.xyz * drag;
    
    let maxSpeed = 20.0;
    let speed = length(p.velocity.xyz);
    if (speed > maxSpeed) {
      p.velocity.xyz = normalize(p.velocity.xyz) * maxSpeed;
    }
    
    p.position.xyz = p.position.xyz + p.velocity.xyz * dt;
    p.acceleration.xyz = (p.velocity.xyz - p.acceleration.xyz) / max(dt, 0.001);
    
    p = checkSceneCollision(p, dt);
    
    p.sizeLife.x = p.sizeLife.x - dt;
    p.sizeLife.y = p.sizeLife.y + dt;
    
    let lifeRatio = p.sizeLife.y / max(p.sizeLife.w, 0.001);
    let alpha = smoothstep(0.0, 0.1, lifeRatio) * (1.0 - smoothstep(0.7, 1.0, lifeRatio));
    p.color.w = alpha;
  }
  
  particles[idx] = p;
}
