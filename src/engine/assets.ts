import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { outlineMaterial, smoothNormals, toon } from './sculpt.ts'

/** Feitos no Blockbench sobre o corpo base; ver tools/personagens. */
export const CHARACTERS = ['viajante', 'viajante_f', 'goblin', 'samurai', 'mira', 'borin', 'lyra', 'eldric', 'bento', 'varek', 'tomas'] as const
export type CharacterName = (typeof CHARACTERS)[number]
const MODELS = [
  'espada_aventureiro', 'espada_pedraluz', 'montante_guardiao', 'cajado_arcanista', ...CHARACTERS, 'cabelo_solto', 'cabelo_liso', 'cabelo_longo', 'cabelo_rabo',
  'mob_bolota', 'mob_galho', 'mob_musgoso', 'mob_cogumelao', 'lobo_branco', 'lobo_marrom', 'lobo_cinza', 'tharok', 'espada_espadachim',
  'commontree_3', 'commontree_5', 'pine_4', 'pine_5', 'twistedtree_1', 'deadtree_1', 'arvore_carmesim_1', 'arvore_carmesim_2', 'arvore_carmesim_3', 'broto_carmesim', 'anciao_casca', 'bush_common', 'bush_common_flowers', 'fern_1', 'mushroom_common', 'rock_medium_1', 'rock_medium_2', 'rock_medium_3', 'flower_3_group', 'flower_4_group',
] as const
const TEXTURES = ['paleta_equipamentos.png', 'cajado_arcanista.webp',
  'mobs.webp', 'lobos.webp', 'tharok.webp', 'personagem_base.webp', 'personagem_goblin.webp', 'paleta_espadachim.png',
  'paleta_viajante.png', 'paleta_viajante_f.png', 'paleta_goblin.png', 'paleta_samurai.png', 'paleta_mira.png', 'paleta_borin.png', 'paleta_lyra.png', 'paleta_eldric.png', 'paleta_bento.png', 'paleta_varek.png', 'paleta_tomas.png',
  'carmesim.png', 'bark_normaltree.webp', 'bark_twistedtree.webp', 'bark_deadtree.webp', 'leaves_normaltree_c.webp', 'leaves_cerejeira.webp', 'leaf_pine_c.webp', 'leaves_twistedtree_c.webp', 'leaves.webp', 'flowers.webp', 'mushrooms.webp', 'rocks_diffuse.webp',
] as const
export type ModelName = (typeof MODELS)[number]
export type TextureName = (typeof TEXTURES)[number]
type Gltf = { scene: THREE.Group; animations: THREE.AnimationClip[] }

const models = new Map<ModelName, Gltf>()
const textures = new Map<TextureName, THREE.Texture>()

function prepare(map: THREE.Texture, palette: boolean): THREE.Texture {
  map.colorSpace = THREE.SRGBColorSpace
  map.flipY = false
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  if (palette) {
    // Paleta de cores chapadas: filtrar misturaria quadradinhos vizinhos.
    map.magFilter = map.minFilter = THREE.NearestFilter
    map.generateMipmaps = false
  }
  return map
}

/** Carrega tudo; numa nova tentativa, busca só o que faltou. */
export async function loadAssets(progress: (done: number, total: number) => void): Promise<void> {
  const total = MODELS.length + TEXTURES.length
  const tick = () => progress(models.size + textures.size, total)
  const [gltf, image] = [new GLTFLoader(), new THREE.TextureLoader()]
  const base = `${import.meta.env.BASE_URL}assets/`
  const results = await Promise.allSettled([
    ...MODELS.filter((name) => !models.has(name)).map(async (name) => {
      const file = await gltf.loadAsync(`${base}models/${name}.glb`)
      models.set(name, { scene: file.scene, animations: file.animations })
      tick()
    }),
    ...TEXTURES.filter((name) => !textures.has(name)).map(async (name) => {
      const map = await image.loadAsync(`${base}textures/${name}`)
      textures.set(name, prepare(map, name.startsWith('paleta')))
      tick()
    }),
  ])
  const missing = [...MODELS.filter((name) => !models.has(name)), ...TEXTURES.filter((name) => !textures.has(name))]
  if (missing.length) {
    for (const result of results) if (result.status === 'rejected') console.error(result.reason)
    throw new Error(`Não foi possível carregar: ${missing.join(', ')}`)
  }
}

export const texture = (name: TextureName) => textures.get(name)!

/** Geometrias de um modelo por material, para instanciar árvores e plantas. */
export function parts(name: ModelName): { material: string; geometry: THREE.BufferGeometry }[] {
  const found: { material: string; geometry: THREE.BufferGeometry }[] = []
  models.get(name)!.scene.traverse((node) => {
    if (node instanceof THREE.Mesh) found.push({ material: (node.material as THREE.Material).name, geometry: node.geometry })
  })
  return found
}

const outline = outlineMaterial(0.012)
/** Cópia do modelo com material toon e contorno, dividindo geometria com as outras cópias. Parte sem material sai da cópia. */
export function instantiate(model: ModelName, materialFor: (name: string) => THREE.Material | undefined): THREE.Group {
  const copy = clone(models.get(model)!.scene) as THREE.Group
  const meshes: THREE.Mesh[] = []
  copy.traverse((node) => {
    if (node instanceof THREE.Mesh) meshes.push(node)
  })
  for (const mesh of meshes) {
    if (!mesh.geometry.attributes.aSmooth) mesh.geometry.setAttribute('aSmooth', smoothNormals(mesh.geometry))
    const { name } = mesh.material as THREE.Material
    const material = materialFor(name)
    if (!material) {
      mesh.removeFromParent()
      continue
    }
    mesh.material = material
    mesh.castShadow = true
    mesh.frustumCulled = false
    if (name === 'detalhe' || name === 'folhas' || name === 'brilho') continue // traços finos e cartas: o contorno cobriria tudo
    const shell = mesh.clone()
    shell.material = outline
    shell.castShadow = false
    if (mesh instanceof THREE.SkinnedMesh) (shell as THREE.SkinnedMesh).bind(mesh.skeleton, mesh.bindMatrix)
    mesh.parent!.add(shell)
  }
  return copy
}

const skins = new Map<TextureName, THREE.Material>()
export function skin(name: TextureName): THREE.Material {
  if (!skins.has(name)) skins.set(name, toon({ map: texture(name), rim: 0.3 }))
  return skins.get(name)!
}

const dyes = new Map<string, THREE.Material>()
/** Material com os pixels RGBA de uma textura retocados por `paint`; `key` identifica o resultado para reaproveitar. */
export function dyed(name: TextureName, key: string, paint: (rgba: Uint8ClampedArray) => void): THREE.Material {
  const id = `${name} ${key}`
  const known = dyes.get(id)
  if (known) {
    // Reinsere: a ordem do mapa diz qual foi usada há mais tempo.
    dyes.delete(id)
    dyes.set(id, known)
  } else {
    const image = texture(name).image as HTMLImageElement
    const canvas = document.createElement('canvas')
    ;[canvas.width, canvas.height] = [image.width, image.height]
    const g = canvas.getContext('2d', { willReadFrequently: true })!
    g.drawImage(image, 0, 0)
    const pixels = g.getImageData(0, 0, canvas.width, canvas.height)
    paint(pixels.data)
    g.putImageData(pixels, 0, 0)
    dyes.set(id, toon({ map: prepare(new THREE.CanvasTexture(canvas), name.startsWith('paleta')), rim: 0.3 }))
    // A pele tem 2048 px: guardar cada combinação testada na criação encheria a memória de vídeo.
    const kept = [...dyes.keys()].filter((other) => other.startsWith(`${name} `))
    if (image.width >= 2048 && kept.length > 2) {
      const old = dyes.get(kept[0]) as THREE.MeshToonMaterial
      old.map?.dispose()
      old.dispose()
      dyes.delete(kept[0])
    }
  }
  return dyes.get(id)!
}

/** Criatura com esqueleto e clipes prontos. */
export class Actor {
  readonly group: THREE.Group
  private mixer: THREE.AnimationMixer
  private actions = new Map<string, THREE.AnimationAction>()
  private playing?: THREE.AnimationAction

  constructor(model: ModelName, map: TextureName, materialFor: (part: string) => THREE.Material = () => skin(map)) {
    this.group = instantiate(model, materialFor)
    this.mixer = new THREE.AnimationMixer(this.group)
    for (const clip of models.get(model)!.animations) {
      const action = this.mixer.clipAction(clip)
      if (!['Idle', 'Walk', 'Run'].includes(clip.name)) {
        action.setLoop(THREE.LoopOnce, 1)
        action.clampWhenFinished = true
      }
      this.actions.set(clip.name, action)
    }
  }

  play(name: string, fade = 0.18): THREE.AnimationAction {
    const next = this.actions.get(name)!
    if (next !== this.playing) {
      next.reset().play()
      if (this.playing) next.crossFadeFrom(this.playing, fade, false)
      this.playing = next
    }
    return next
  }
  update(dt: number): void {
    this.mixer.update(dt)
  }
}
