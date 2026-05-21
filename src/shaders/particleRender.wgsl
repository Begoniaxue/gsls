struct ParticleData {
  position: vec4<f32>,
  velocity: vec4<f32>,
  acceleration: vec4<f32>,
  color: vec4<f32>,
  sizeLife: vec4<f32>,
};

struct CameraUniforms {
  viewProj: mat4x4<f32>,
  view: mat4x4<f32>,
  proj: mat4x4<f32>,
  cameraPos: vec4<f32>,
  viewport: vec4<f32>,
};

struct LightUniforms {
  ambient: vec4<f32>,
  pointLightPos: vec4<f32>,
  pointLightColor: vec4<f32>,
  pointLightParams: vec4<f32>,
};

struct RenderUniforms {
  time: f32,
  pixelSize: f32,
  enableLighting: u32,
  enableGlow: u32,
  glowIntensity: f32,
  lodBias: f32,
  pad0: u32,
  pad1: u32,
};

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) worldPos: vec3<f32>,
  @location(3) pointSize: f32,
};

@group(0) @binding(0)
var<storage, read> particles: array<ParticleData>;

@group(0) @binding(1)
var<uniform> cameraUniforms: CameraUniforms;

@group(0) @binding(2)
var<uniform> lightUniforms: LightUniforms;

@group(0) @binding(3)
var<uniform> renderUniforms: RenderUniforms;

@group(0) @binding(4)
var particleTexture: texture_2d<f32>;

@group(0) @binding(5)
var particleSampler: sampler;

const quadPositions = array<vec2<f32>, 4>(
  vec2<f32>(-1.0, -1.0),
  vec2<f32>(1.0, -1.0),
  vec2<f32>(-1.0, 1.0),
  vec2<f32>(1.0, 1.0),
);

const quadUVs = array<vec2<f32>, 4>(
  vec2<f32>(0.0, 0.0),
  vec2<f32>(1.0, 0.0),
  vec2<f32>(0.0, 1.0),
  vec2<f32>(1.0, 1.0),
);

fn getBillboardMatrix(camPos: vec3<f32>, particlePos: vec3<f32>) -> mat3x3<f32> {
  let toCamera = normalize(camPos - particlePos);
  let up = vec3<f32>(0.0, 1.0, 0.0);
  let right = normalize(cross(up, toCamera));
  let newUp = cross(toCamera, right);
  
  return mat3x3<f32>(right, newUp, toCamera);
}

@vertex
fn vs_main(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> VertexOutput {
  var output: VertexOutput;
  
  let particle = particles[instanceIndex];
  let life = particle.sizeLife.x;
  let maxLife = particle.sizeLife.w;
  let age = particle.sizeLife.y;
  let ageRatio = select(0.0, age / max(maxLife, 0.001), maxLife > 0.0);
  
  var visible = life > 0.0 && particle.color.w > 0.01;
  
  if (!visible) {
    output.position = vec4<f32>(0.0, 0.0, -10000.0, 1.0);
    output.uv = vec2<f32>(0.0, 0.0);
    output.color = vec4<f32>(0.0, 0.0, 0.0, 0.0);
    output.worldPos = vec3<f32>(0.0, 0.0, 0.0);
    output.pointSize = 0.0;
    return output;
  }
  
  let quadPos = quadPositions[vertexIndex];
  let quadUV = quadUVs[vertexIndex];
  
  let camPos = cameraUniforms.cameraPos.xyz;
  let particlePos = particle.position.xyz;
  let billboard = getBillboardMatrix(camPos, particlePos);
  
  let baseSize = particle.sizeLife.z;
  let sizeScale = 1.0 + sin(ageRatio * 3.14159) * 0.5;
  let size = baseSize * sizeScale * renderUniforms.pixelSize;
  let lodFactor = 1.0;
  let dist = distance(camPos, particlePos);
  if (renderUniforms.lodBias > 0.0) {
    lodFactor = clamp(1.0 - dist / renderUniforms.lodBias, 0.2, 1.0);
  }
  
  let scaledQuad = quadPos * size * lodFactor;
  let worldPos = particlePos + billboard * vec3<f32>(scaledQuad.x, scaledQuad.y, 0.0);
  
  output.position = cameraUniforms.viewProj * vec4<f32>(worldPos, 1.0);
  output.uv = quadUV;
  output.color = particle.color;
  output.worldPos = worldPos;
  output.pointSize = size;
  
  return output;
}

fn calcLighting(worldPos: vec3<f32>, baseColor: vec3<f32>) -> vec3<f32> {
  if (renderUniforms.enableLighting == 0u) {
    return baseColor;
  }
  
  let ambient = lightUniforms.ambient.rgb * lightUniforms.ambient.a;
  var finalColor = baseColor * ambient;
  
  let lightPos = lightUniforms.pointLightPos.xyz;
  let lightColor = lightUniforms.pointLightColor.rgb * lightUniforms.pointLightColor.a;
  let lightIntensity = lightUniforms.pointLightParams.x;
  let lightRange = lightUniforms.pointLightParams.y;
  let lightAtten = lightUniforms.pointLightParams.z;
  
  let toLight = lightPos - worldPos;
  let dist = length(toLight);
  
  if (dist < lightRange) {
    let atten = pow(1.0 - dist / lightRange, lightAtten) * lightIntensity;
    let normal = vec3<f32>(0.0, 0.0, -1.0);
    let diff = max(dot(normal, normalize(toLight)), 0.0);
    finalColor = finalColor + baseColor * lightColor * diff * atten;
  }
  
  return finalColor;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
  if (input.color.a <= 0.01) {
    discard;
  }
  
  let uv = input.uv;
  let texColor = textureSample(particleTexture, particleSampler, uv);
  
  if (texColor.a < 0.1) {
    discard;
  }
  
  var color = input.color;
  color.rgb = calcLighting(input.worldPos, color.rgb);
  
  let centerDist = length(uv - vec2<f32>(0.5, 0.5));
  let edgeFade = smoothstep(0.5, 0.3, centerDist);
  color.a = color.a * texColor.a * edgeFade;
  
  color.rgb = color.rgb * texColor.rgb;
  
  if (renderUniforms.enableGlow == 1u) {
    let glow = pow(1.0 - centerDist * 2.0, 2.0) * renderUniforms.glowIntensity;
    color.rgb = color.rgb + color.rgb * glow;
  }
  
  color.rgb = color.rgb * color.a;
  
  return color;
}
