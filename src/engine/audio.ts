import { settings } from './settings.ts'

/** Sons sintetizados na hora: placeholders próprios, sem arquivo nem licença de terceiros. */
let context: AudioContext | undefined
let effects: GainNode
let ambience: GainNode
let noise: AudioBuffer
let windFilter: BiquadFilterNode | undefined
let cave = false

export function startAudio(): void {
  if (context) return void context.resume()
  context = new AudioContext()
  effects = context.createGain()
  ambience = context.createGain()
  effects.connect(context.destination)
  ambience.connect(context.destination)
  noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const wind = context.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const filter = (windFilter = context.createBiquadFilter())
  filter.type = 'lowpass'
  filter.frequency.value = cave ? 130 : 320
  const level = context.createGain()
  level.gain.value = 0.07
  const swell = context.createOscillator()
  const depth = context.createGain()
  swell.frequency.value = 0.09
  depth.gain.value = 0.035
  swell.connect(depth).connect(level.gain)
  wind.connect(filter).connect(level).connect(ambience)
  wind.start()
  swell.start()
  const bird = () => {
    if (document.visibilityState === 'visible' && cave) tone(1500 + Math.random() * 500, 900, 0.12, 0.03, 'sine', 0, ambience)
    else if (document.visibilityState === 'visible') {
      const base = 2100 + Math.random() * 1500
      for (let i = 0; i < 2 + Math.random() * 3; i++) tone(base + Math.random() * 500, base * 0.82, 0.09, 0.025, 'sine', i * 0.13, ambience)
    }
    setTimeout(bird, 3500 + Math.random() * 8000)
  }
  bird()
  applyVolume()
}
/** Na mina o vento fica grave e os pássaros dão lugar a goteiras. */
export function setCave(value: boolean): void {
  cave = value
  if (windFilter) windFilter.frequency.value = cave ? 130 : 320
}
export function applyVolume(): void {
  if (!context) return
  effects.gain.value = settings.sfx
  ambience.gain.value = settings.ambience
}

function tone(from: number, to: number, time: number, gain: number, type: OscillatorType = 'sine', delay = 0, out = effects): void {
  if (!context) return
  const at = context.currentTime + delay
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(from, at)
  oscillator.frequency.exponentialRampToValueAtTime(to, at + time)
  envelope.gain.setValueAtTime(0.0001, at)
  envelope.gain.exponentialRampToValueAtTime(gain, at + 0.012)
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + time)
  oscillator.connect(envelope).connect(out)
  oscillator.start(at)
  oscillator.stop(at + time)
}
function hiss(frequency: number, time: number, gain: number, q = 1): void {
  if (!context) return
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(frequency, context.currentTime)
  filter.frequency.exponentialRampToValueAtTime(frequency * 0.4, context.currentTime + time)
  const envelope = context.createGain()
  envelope.gain.setValueAtTime(gain, context.currentTime)
  envelope.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + time)
  source.connect(filter).connect(envelope).connect(effects)
  source.start(0, Math.random())
  source.stop(context.currentTime + time)
}

export const sound = {
  swing: () => hiss(2200, 0.18, 0.28),
  heavy: () => (hiss(1100, 0.32, 0.42), tone(150, 60, 0.3, 0.2)),
  hit: () => (hiss(900, 0.12, 0.6), tone(210, 80, 0.13, 0.35, 'triangle')),
  hurt: () => (hiss(500, 0.2, 0.5), tone(170, 70, 0.22, 0.35, 'sawtooth')),
  block: () => (tone(900, 620, 0.16, 0.22, 'square'), hiss(3500, 0.1, 0.35)),
  dodge: () => hiss(700, 0.26, 0.3),
  step: () => hiss(420, 0.07, 0.1),
  pick: () => (tone(660, 880, 0.09, 0.16), tone(990, 1320, 0.12, 0.13, 'sine', 0.07)),
  mine: () => (tone(1900, 1250, 0.09, 0.09, 'square'), hiss(3200, 0.12, 0.4)),
  talk: () => tone(420 + Math.random() * 90, 380, 0.05, 0.08, 'triangle'),
  flame: () => (hiss(600, 0.55, 0.45, 0.6), tone(220, 520, 0.4, 0.16)),
  thunder: () => {
    hiss(260, 1.3, 0.5, 0.5)
    tone(78, 34, 1.1, 0.32, 'triangle', 0.04)
  },
  quest: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.5, 0.13, 'triangle', i * 0.11)),
  menu: () => tone(720, 860, 0.05, 0.07, 'triangle'),
  warn: () => tone(520, 700, 0.12, 0.1, 'square'),
}
