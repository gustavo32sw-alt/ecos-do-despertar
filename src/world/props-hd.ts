import * as THREE from 'three'
import { createWoodMaps } from '../engine/procedural-textures.ts'
import { addOutline, getToonRamp } from '../engine/toon.ts'

let barrelWood: ReturnType<typeof createWoodMaps> | undefined

/** Barril torneado com bojo real, aros de ferro e contorno fino. */
export function buildDetailedBarrel(scale = 1): THREE.Group {
  const g = new THREE.Group()
  const wood = (barrelWood ??= createWoodMaps(2, 1))
  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.37, 0.25),
    new THREE.Vector2(0.4, 0.48),
    new THREE.Vector2(0.37, 0.72),
    new THREE.Vector2(0.28, 0.96),
    new THREE.Vector2(0.01, 0.96),
  ]
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 14),
    new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bumpMap, bumpScale: 0.04, roughnessMap: wood.roughnessMap, roughness: 1, flatShading: true }),
  )
  body.castShadow = body.receiveShadow = true
  addOutline(body, 1.025, 0x1a151c)
  g.add(body)

  const ironMat = new THREE.MeshToonMaterial({ color: 0x3a404f, gradientMap: getToonRamp() })
  for (const [y, r] of [[0.18, 0.35], [0.48, 0.405], [0.78, 0.35]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 6, 16), ironMat)
    hoop.rotation.x = Math.PI / 2
    hoop.position.y = y
    g.add(hoop)
  }

  g.scale.setScalar(scale)
  return g
}

/** Faixa de oclusão falsa (AO) para colar muros/paredes ao chão. */
export function createContactShadow(width: number, depth = 0.7): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2)
  const mat = new THREE.MeshBasicMaterial({
    color: 0x161426,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  })
  const m = new THREE.Mesh(geo, mat)
  m.position.y = 0.03
  return m
}
