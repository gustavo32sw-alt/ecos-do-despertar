import * as THREE from 'three'

const cache = [new WeakMap<THREE.Material, THREE.Material>(), new WeakMap<THREE.Material, THREE.Material>()]

/** Paleta original do modelo e as cores dela que não são tecido (pele, olhos). */
export type Weave = { palette: THREE.Texture; bare: readonly string[] }

/** Cópia de um material toon com luz de borda fria e, se pedida, trama de tecido presa à pose de repouso. */
export function dressed(source: THREE.Material, cloth?: Weave): THREE.Material {
  const weave = !!cloth
  const known = cache[+weave].get(source)
  if (known) return known
  const material = source.clone()
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    if (cloth) {
      shader.uniforms.uPalette = { value: cloth.palette }
      shader.uniforms.uBare = { value: cloth.bare.map((hex) => new THREE.Color(hex)) }
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 vWeave;\nvoid main() {\nvWeave = position;')
      // Fios a cada 4 cm; somem quando ficariam menores que o pixel, para não cintilar.
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `varying vec3 vWeave;\nuniform sampler2D uPalette;\nuniform vec3 uBare[${cloth.bare.length}];\nvoid main() {`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 thread = sin(vWeave * 160.0);
        float near = 1.0 - smoothstep(1.0, 2.4, length(fwidth(vWeave)) * 160.0);
        // A máscara lê a paleta original: a textura do material já pode estar repintada com outra pele.
        vec3 paint = texture2D(uPalette, vMapUv).rgb;
        for (int i = 0; i < ${cloth.bare.length}; i++) near *= step(0.02, distance(paint, uBare[i]));
        diffuseColor.rgb *= 1.0 + (thread.x + thread.z) * thread.y * 0.09 * near;`)
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight += smoothstep(0.55, 0.75, 1.0 - saturate(dot(normal, normalize(vViewPosition)))) * vec3(0.05, 0.09, 0.17);
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `dressed-${cloth?.bare.length ?? 0}`
  cache[+weave].set(source, material)
  return material
}
