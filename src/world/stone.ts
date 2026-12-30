import type * as THREE from 'three'
import { toon } from '../engine/sculpt.ts'

/** Pedra cel: blocos com junta escura, tom por bloco, sujeira na base e musgo. A cor de cada peça vem do vértice. */
export function stoneMaterial(baseY: number): THREE.MeshToonMaterial {
  const material = toon({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseY = { value: baseY }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vStonePos;\nvarying vec3 vStoneNormal;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vStonePos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vStoneNormal = mat3(modelMatrix) * objectNormal;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vStonePos;
varying vec3 vStoneNormal;
uniform float uBaseY;
float stoneHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float stoneNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(stoneHash(i), stoneHash(i + vec2(1, 0)), u.x), mix(stoneHash(i + vec2(0, 1)), stoneHash(i + 1.0), u.x), u.y);
}
void main() {`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 sn = normalize(vStoneNormal);
bool flatTop = abs(sn.y) > 0.6;
vec2 uv = flatTop ? vStonePos.xz * 0.55 : vec2(dot(vStonePos.xz, normalize(vec2(-sn.z, sn.x) + 1e-5)) * 0.55, vStonePos.y * 1.1);
uv.x += mod(floor(uv.y), 2.0) * 0.5;
vec2 cell = fract(uv);
vec2 edge = min(cell, 1.0 - cell);
vec2 soft = fwidth(uv);
float joint = smoothstep(0.03, 0.03 + soft.x + 0.02, edge.x) * smoothstep(0.05, 0.05 + soft.y + 0.02, edge.y);
diffuseColor.rgb *= mix(0.6, 1.0, joint) * (0.82 + stoneHash(floor(uv)) * 0.36);
float height = vStonePos.y - uBaseY;
diffuseColor.rgb *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 4.0, height));
float patches = stoneNoise(vStonePos.xz * 0.45 + vStonePos.y * 0.2) * 0.7 + stoneNoise(uv * 3.0) * 0.3;
float moss = smoothstep(0.55, 0.8, patches) * (flatTop ? 1.0 : 1.0 - smoothstep(0.5, 3.5, height));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.14, 0.05), moss * 0.75);`,
      )
  }
  return material
}
