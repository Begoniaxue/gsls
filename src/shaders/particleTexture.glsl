#version 450
#extension GL_EXT_buffer_reference : require

layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 fragColor;

uniform float uTime;
uniform int uTextureType;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  
  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(p * frequency);
    amplitude *= 0.5;
    frequency *= 2.0;
  }
  
  return value;
}

void main() {
  vec2 uv = vUv;
  vec2 center = uv - 0.5;
  float dist = length(center);
  
  if (uTextureType == 0) {
    float circle = smoothstep(0.5, 0.0, dist);
    float glow = smoothstep(0.5, 0.2, dist) * 0.5;
    float alpha = circle + glow;
    alpha = pow(alpha, 1.5);
    
    vec3 color = vec3(1.0);
    float soft = smoothstep(0.5, 0.45, dist);
    color = mix(vec3(0.8), vec3(1.0), soft);
    
    fragColor = vec4(color, alpha);
    
  } else if (uTextureType == 1) {
    float angle = atan(center.y, center.x);
    float radius = dist * 2.0;
    
    float spark = pow(max(0.0, 1.0 - radius), 4.0);
    float rays = pow(abs(sin(angle * 8.0 + uTime * 2.0)), 3.0) * 0.3;
    rays *= smoothstep(0.5, 0.1, radius);
    
    float n = fbm(uv * 8.0 + uTime * 0.5);
    float turbulence = n * smoothstep(0.5, 0.0, radius) * 0.5;
    
    vec3 coreColor = vec3(1.0, 0.9, 0.7);
    vec3 outerColor = vec3(1.0, 0.5, 0.2);
    float colorMix = smoothstep(0.0, 0.4, radius);
    vec3 color = mix(coreColor, outerColor, colorMix);
    
    float alpha = spark + rays + turbulence;
    alpha = clamp(alpha, 0.0, 1.0);
    
    fragColor = vec4(color * alpha, alpha);
    
  } else if (uTextureType == 2) {
    float n1 = fbm(uv * 4.0 + vec2(uTime * 0.1, 0.0));
    float n2 = fbm(uv * 8.0 + vec2(0.0, uTime * 0.15));
    float combined = (n1 + n2) * 0.5;
    
    float softEdge = smoothstep(0.5, 0.1, dist);
    float alpha = combined * softEdge;
    
    float pulse = 0.8 + 0.2 * sin(uTime * 3.0);
    alpha *= pulse;
    
    vec3 color1 = vec3(0.6, 0.8, 1.0);
    vec3 color2 = vec3(0.3, 0.5, 0.9);
    vec3 color = mix(color1, color2, combined);
    
    float brightness = pow(1.0 - dist, 2.0);
    color += brightness * 0.5;
    
    fragColor = vec4(color * alpha, alpha);
    
  } else {
    float star = 1.0 - dist * 2.0;
    star = max(0.0, star);
    star = pow(star, 2.0);
    
    float twinkle = 0.7 + 0.3 * sin(uTime * 4.0 + hash(uv) * 6.28);
    star *= twinkle;
    
    float rays = abs(sin(atan(center.y, center.x) * 4.0)) * 0.3;
    rays *= smoothstep(0.5, 0.2, dist);
    
    float alpha = star + rays;
    alpha = clamp(alpha, 0.0, 1.0);
    
    vec3 color = vec3(1.0, 0.95, 0.8);
    color += vec3(1.0) * pow(star, 3.0);
    
    fragColor = vec4(color * alpha, alpha);
  }
}
