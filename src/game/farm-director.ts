import { ELITE_AFFIXES, FARM_ZONES, WORLD_EVENTS, rollFarmRune, rollGold, type EliteAffixId, type FarmZone, type WorldEventDef } from '../data/farms.ts'
import { ITEMS, type ItemId } from '../data/items.ts'
import { RUNES, type RuneId } from '../data/recipes.ts'
import { height, type Point } from '../world/layout.ts'

export type ActiveWorldEvent = {
  def: WorldEventDef
  zone: FarmZone
  at: Point
  remaining: number
  wavesLeft: number
  cleared: boolean
}

export type FarmReward = {
  gold: number
  rune?: RuneId
  bonusItems: ItemId[]
  affix?: EliteAffixId
}

export class FarmDirector {
  private event: ActiveWorldEvent | null = null
  private nextEventIn = 45
  private readonly zoneCooldowns = new Map<string, number>()

  get activeEvent(): ActiveWorldEvent | null {
    return this.event
  }

  pickEliteAffix(zone: FarmZone): EliteAffixId | undefined {
    if (!zone.affixes.length) return undefined
    if (Math.random() > zone.eliteChance) return undefined
    return zone.affixes[Math.floor(Math.random() * zone.affixes.length)]
  }

  zoneAt(point: Point): FarmZone | undefined {
    return FARM_ZONES.find((z) => Math.hypot(point.x - z.center.x, point.z - z.center.z) <= z.radius + 8)
  }

  rollMonsterReward(point: Point, isElite: boolean, affix?: EliteAffixId): FarmReward {
    const zone = this.zoneAt(point) ?? FARM_ZONES[0]
    const gold = rollGold(zone.goldRange, isElite, affix)
    const bonusItems: ItemId[] = []
    for (const b of zone.bonusDrops) {
      const ch = isElite ? Math.min(0.85, b.chance * 1.6) : b.chance * 0.5
      if (Math.random() < ch) bonusItems.push(b.item)
    }
    const rune = rollFarmRune(zone, isElite) ?? undefined
    return { gold, rune, bonusItems, affix }
  }

  update(
    dt: number,
    callbacks: {
      onEventStart: (ev: ActiveWorldEvent) => void
      onSpawnWave: (ev: ActiveWorldEvent, wave: number) => void
      onEventExpire: (ev: ActiveWorldEvent) => void
    },
  ): void {
    for (const [id, cd] of this.zoneCooldowns) {
      if (cd - dt <= 0) this.zoneCooldowns.delete(id)
      else this.zoneCooldowns.set(id, cd - dt)
    }

    if (this.event) {
      this.event.remaining -= dt
      if (this.event.remaining <= 0) {
        const expired = this.event
        this.event = null
        this.nextEventIn = 95
        callbacks.onEventExpire(expired)
      }
      return
    }

    this.nextEventIn -= dt
    if (this.nextEventIn > 0) return

    const def = WORLD_EVENTS[Math.floor(Math.random() * WORLD_EVENTS.length)]
    const zoneId = def.zoneIds[Math.floor(Math.random() * def.zoneIds.length)]
    const zone = FARM_ZONES.find((z) => z.id === zoneId) ?? FARM_ZONES[0]
    const angle = Math.random() * Math.PI * 2
    const rad = Math.min(zone.radius * 0.45, 5)
    const at = { x: zone.center.x + Math.cos(angle) * rad, z: zone.center.z + Math.sin(angle) * rad }
    const ev: ActiveWorldEvent = {
      def, zone, at,
      remaining: def.durationSec,
      wavesLeft: def.kind === 'blue_rift' ? 2 : 1,
      cleared: false,
    }
    this.event = ev
    this.nextEventIn = 120
    callbacks.onEventStart(ev)
    callbacks.onSpawnWave(ev, 1)
  }

  completeEvent(
    onGrant: (gold: number, xp: number, runeItem?: ItemId, label?: string) => void,
  ): void {
    if (!this.event || this.event.cleared) return
    const ev = this.event
    ev.cleared = true
    const [minG, maxG] = ev.def.bonusGold
    const gold = minG + Math.floor(Math.random() * (maxG - minG + 1))
    let runeItem: ItemId | undefined
    if (ev.def.runeReward && Math.random() < ev.def.runeReward.chance) {
      runeItem = RUNES[ev.def.runeReward.rune].item
    }
    const label = runeItem ? `${ev.def.title} (+${ITEMS[runeItem].name})` : ev.def.title
    onGrant(gold, ev.def.bonusXp, runeItem, label)
    this.event = null
    this.nextEventIn = 110
  }

  affixLabel(affix?: EliteAffixId): string | undefined {
    return affix ? ELITE_AFFIXES[affix].name : undefined
  }

  spawnOffset(center: Point, index: number): Point {
    const a = index * 1.9 + 0.5
    const r = 2.2 + (index % 3) * 1.5
    const x = center.x + Math.cos(a) * r
    const z = center.z + Math.sin(a) * r
    return { x, z }
  }

  markerHeight(p: Point): number {
    return height(p.x, p.z) + 1.2
  }
}
