import * as THREE from 'three'

let cachedRamp: THREE.DataTexture | undefined

/** Rampa de 3 tons (sombra / meio-tom / luz) estilo anime cel-shaded. */
export function getToonRamp(): THREE.DataTexture {
  if (cachedRamp) return cachedRamp
  const ramp = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat)
  ramp.minFilter = THREE.NearestFilter
  ramp.magFilter = THREE.NearestFilter
  ramp.generateMipmaps = false
  ramp.needsUpdate = true
  cachedRamp = ramp
  return ramp
}

/** Aplica contorno back-face em malhas estilizadas. */
export function addOutline(mesh: THREE.Mesh, thickness = 1.03, color = 0x111018): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  const outline = new THREE.Mesh(mesh.geometry, mat)
  outline.scale.multiplyScalar(thickness)
  mesh.add(outline)
  return outline
}
