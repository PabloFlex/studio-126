// Le son du Studio 126 : tout est synthétisé en Web Audio (aucun fichier à charger).
// Une boucle synthwave à 90 BPM avec une vraie partie de batterie, les instruments
// jouables de la pièce, les jingles des projets et quelques bruitages.

const BPM = 90
const STEP = 60 / BPM / 4 // double-croche
const A = 220
const hz = (semi: number) => A * Math.pow(2, semi / 12)

// La mineur : Am – F – C – G (en demi-tons depuis La)
const CHORDS = [
  [0, 3, 7],
  [-4, 0, 3],
  [3, 7, 10],
  [-2, 2, 5],
]
const BASS = [0, -4, 3, -2]
const SCALE = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19] // pour jouer « juste » quoi qu'on touche

export type DrumHit = 'kick' | 'snare' | 'hihat' | 'tom1' | 'tom2' | 'floortom' | 'crash' | 'ride'

export class Audio {
  ctx: BaseAudioContext | null = null
  master!: GainNode
  music!: GainNode
  fx!: GainNode
  reverb!: ConvolverNode
  noise!: AudioBuffer
  playing = false
  step = 0
  nextTime = 0
  timer: number | null = null
  onStep: ((step: number) => void) | null = null
  musicStart = 0

  /** À appeler dans un geste de l'utilisateur (politique d'autoplay). */
  ensure(): BaseAudioContext {
    if (this.ctx) {
      if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') this.ctx.resume()
      return this.ctx
    }
    return this.init(new AudioContext())
  }

  /** Construit la chaîne de sortie sur un contexte donné (un OfflineAudioContext dans les tests). */
  init(ctx: BaseAudioContext) {
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0.8
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.ratio.value = 4
    this.master.connect(comp).connect(ctx.destination)
    this.music = ctx.createGain()
    this.music.gain.value = 0
    this.music.connect(this.master)
    this.fx = ctx.createGain()
    this.fx.gain.value = 0.9
    this.fx.connect(this.master)
    // réverbe de petite pièce
    this.reverb = ctx.createConvolver()
    const len = ctx.sampleRate * 2.2
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
    }
    this.reverb.buffer = ir
    const wet = ctx.createGain()
    wet.gain.value = 0.28
    this.reverb.connect(wet).connect(this.master)
    // bruit blanc partagé
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const nd = this.noise.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    return ctx
  }

  // ---------- Musique ----------
  startMusic() {
    const ctx = this.ensure()
    if (this.playing) return
    this.playing = true
    this.step = 0
    this.nextTime = ctx.currentTime + 0.08
    this.musicStart = this.nextTime
    this.music.gain.cancelScheduledValues(ctx.currentTime)
    this.music.gain.setTargetAtTime(0.75, ctx.currentTime, 0.6)
    const tick = () => {
      while (this.nextTime < ctx.currentTime + 0.15) {
        this.scheduleStep(this.step, this.nextTime)
        const s = this.step
        const delay = Math.max(0, (this.nextTime - ctx.currentTime) * 1000)
        setTimeout(() => this.onStep?.(s), delay)
        this.nextTime += STEP
        this.step++
      }
      this.timer = window.setTimeout(tick, 25)
    }
    tick()
  }

  stopMusic() {
    if (!this.ctx || !this.playing) return
    this.playing = false
    this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25)
    if (this.timer) clearTimeout(this.timer)
  }

  /** Position dans la mesure en temps (noires), pour caler les animations. */
  beat() {
    if (!this.ctx || !this.playing) return 0
    return (this.ctx.currentTime - this.musicStart) / (STEP * 4)
  }

  private scheduleStep(step: number, t: number) {
    const s16 = step % 16
    const bar = Math.floor(step / 16) % 4
    const phrase = Math.floor(step / 64) % 2
    const chord = CHORDS[bar]
    // batterie : kick 1 et 3 (+ une croche fantôme), caisse claire 2 et 4, charleston en croches
    if (s16 === 0 || s16 === 8 || (s16 === 10 && bar % 2 === 1)) this.drum('kick', t, this.music, 0.9)
    if (s16 === 4 || s16 === 12) this.drum('snare', t, this.music, 0.7)
    if (s16 === 14 && bar === 3) this.drum('snare', t, this.music, 0.25) // ghost note
    if (s16 % 2 === 0) this.drum('hihat', t, this.music, s16 % 4 === 0 ? 0.35 : 0.22)
    if (step % 64 === 0 && step > 0) this.drum('crash', t, this.music, 0.45)
    if (bar === 3 && s16 >= 12 && phrase === 1) this.drum(s16 < 14 ? 'tom1' : 'floortom', t, this.music, 0.6)
    // basse en croches
    if (s16 % 2 === 0) this.synth(hz(BASS[bar] - 24), t, STEP * 1.8, 'sawtooth', 0.22, 600, this.music)
    // nappe à chaque mesure
    if (s16 === 0) for (const n of chord) this.pad(hz(n), t, STEP * 16)
    // arpège en seconde moitié de phrase
    if (phrase === 1 && s16 % 2 === 0) {
      const n = chord[(s16 / 2) % 3] + 12 + (s16 >= 8 ? 12 : 0)
      this.synth(hz(n), t, STEP * 1.5, 'square', 0.05, 2400, this.music, true)
    }
  }

  // ---------- Instruments ----------
  drum(kind: DrumHit, t?: number, out?: AudioNode, vel = 1) {
    const ctx = this.ensure()
    const when = t ?? ctx.currentTime
    const dest = out ?? this.fx
    const g = ctx.createGain()
    g.connect(dest)
    const noise = (dur: number, type: BiquadFilterType, freq: number, q = 1) => {
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      const f = ctx.createBiquadFilter()
      f.type = type
      f.frequency.value = freq
      f.Q.value = q
      src.connect(f).connect(g)
      src.start(when)
      src.stop(when + dur)
    }
    const tone = (f0: number, f1: number, dur: number, type: OscillatorType = 'sine', level = 1) => {
      const o = ctx.createOscillator()
      o.type = type
      const og = ctx.createGain()
      o.frequency.setValueAtTime(f0, when)
      o.frequency.exponentialRampToValueAtTime(f1, when + dur)
      og.gain.setValueAtTime(level, when)
      og.gain.exponentialRampToValueAtTime(0.001, when + dur)
      o.connect(og).connect(g)
      o.start(when)
      o.stop(when + dur + 0.02)
    }
    switch (kind) {
      case 'kick':
        g.gain.value = 1.1 * vel
        tone(150, 42, 0.42)
        break
      case 'snare':
        g.gain.setValueAtTime(0.7 * vel, when)
        g.gain.exponentialRampToValueAtTime(0.001, when + 0.22)
        tone(220, 160, 0.1, 'triangle', 0.6)
        noise(0.22, 'bandpass', 2200, 0.7)
        g.connect(this.reverb)
        break
      case 'hihat':
        g.gain.setValueAtTime(0.5 * vel, when)
        g.gain.exponentialRampToValueAtTime(0.001, when + 0.06)
        noise(0.07, 'highpass', 8000)
        break
      case 'tom1':
      case 'tom2':
      case 'floortom': {
        const f = kind === 'tom1' ? 200 : kind === 'tom2' ? 160 : 110
        g.gain.value = 0.9 * vel
        tone(f, f * 0.6, 0.35)
        g.connect(this.reverb)
        break
      }
      case 'crash':
      case 'ride': {
        const dur = kind === 'crash' ? 1.6 : 0.9
        g.gain.setValueAtTime((kind === 'crash' ? 0.45 : 0.3) * vel, when)
        g.gain.exponentialRampToValueAtTime(0.001, when + dur)
        noise(dur, 'highpass', kind === 'crash' ? 5000 : 7000)
        if (kind === 'ride') tone(520, 510, 0.6, 'triangle', 0.15)
        g.connect(this.reverb)
        break
      }
    }
  }

  synth(f: number, t: number, dur: number, type: OscillatorType, level: number, cutoff: number, out: AudioNode, wet = false) {
    const ctx = this.ensure()
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = f
    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.setValueAtTime(cutoff, t)
    filt.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.3), t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(filt).connect(g).connect(out)
    if (wet) g.connect(this.reverb)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private pad(f: number, t: number, dur: number) {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.05, t + 0.8)
    g.gain.linearRampToValueAtTime(0.0001, t + dur)
    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.value = 1400
    g.connect(filt).connect(this.music)
    filt.connect(this.reverb)
    for (const det of [-9, 9]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = f
      o.detune.value = det
      o.connect(g)
      o.start(t)
      o.stop(t + dur + 0.1)
    }
  }

  /**
   * Note de guitare ou de basse : corde pincée (Karplus-Strong simplifié).
   * La boucle retard → filtre → retour doit perdre un peu d'énergie à chaque passage :
   * le filtre est sans résonance (Butterworth, Q = -3 dB) et le retour reste sous 1,
   * sinon la corde s'amplifie au lieu de s'éteindre et sature.
   */
  pluck(semi: number, bass = false) {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const f = hz(semi + (bass ? -24 : -12))
    const period = 1 / f
    // l'attaque : un bref souffle de bruit, adouci
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const soften = ctx.createBiquadFilter()
    soften.type = 'lowpass'
    soften.frequency.value = bass ? 900 : 2500
    soften.Q.value = -3
    const burst = ctx.createGain()
    burst.gain.setValueAtTime(0.5, t)
    burst.gain.setValueAtTime(0, t + period)
    // la corde
    const delay = ctx.createDelay(1)
    delay.delayTime.value = period
    const damp = ctx.createBiquadFilter()
    damp.type = 'lowpass'
    damp.frequency.value = bass ? 1400 : 3200
    damp.Q.value = -3.01 // pas de bosse de résonance : gain ≤ 1 à toutes les fréquences
    const feedback = ctx.createGain()
    feedback.gain.value = bass ? 0.975 : 0.965
    // sortie, à un niveau raisonnable
    const out = ctx.createGain()
    out.gain.setValueAtTime(bass ? 0.28 : 0.18, t)
    out.gain.exponentialRampToValueAtTime(0.0005, t + (bass ? 1.8 : 1.3))
    src.connect(soften).connect(burst).connect(delay)
    delay.connect(damp).connect(feedback).connect(delay)
    damp.connect(out).connect(this.fx)
    if (!bass) out.connect(this.reverb)
    src.start(t)
    src.stop(t + period + 0.01)
    // on coupe la boucle une fois la note éteinte
    setTimeout(() => {
      out.disconnect()
      feedback.disconnect()
      delay.disconnect()
      damp.disconnect()
    }, (bass ? 1.9 : 1.4) * 1000)
  }

  riff(bass: boolean) {
    const notes = bass ? [0, 0, 12, 10, 7] : [12, 15, 17, 19, 22, 19]
    notes.forEach((n, i) => setTimeout(() => this.pluck(n, bass), i * (bass ? 170 : 120)))
  }

  /** Une note du clavier MIDI, toujours dans la gamme. */
  key(index: number) {
    const ctx = this.ensure()
    const n = SCALE[((index % SCALE.length) + SCALE.length) % SCALE.length]
    this.synth(hz(n + 12), ctx.currentTime, 0.6, 'triangle', 0.18, 3000, this.fx, true)
    this.synth(hz(n + 24), ctx.currentTime, 0.4, 'sine', 0.06, 4000, this.fx, true)
  }

  jingle(wave: OscillatorType, notes: number[]) {
    const ctx = this.ensure()
    const t0 = ctx.currentTime + 0.05
    notes.forEach((n, i) => this.synth(hz(n + 12), t0 + i * 0.13, 0.5, wave, 0.12, 3500, this.fx, true))
  }

  // ---------- Bruitages ----------
  needle() {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1800
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.25, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
    src.connect(f).connect(g).connect(this.fx)
    src.start(t)
    src.stop(t + 0.15)
  }

  /** Miaou (une voyelle filtrée qui glisse) suivi d'un petit ronron. */
  meow() {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(520, t)
    o.frequency.linearRampToValueAtTime(760, t + 0.18)
    o.frequency.exponentialRampToValueAtTime(430, t + 0.6)
    const formant = ctx.createBiquadFilter()
    formant.type = 'bandpass'
    formant.Q.value = 3
    formant.frequency.setValueAtTime(900, t)
    formant.frequency.linearRampToValueAtTime(1600, t + 0.2)
    formant.frequency.linearRampToValueAtTime(800, t + 0.6)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.06)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65)
    o.connect(formant).connect(g).connect(this.fx)
    g.connect(this.reverb)
    o.start(t)
    o.stop(t + 0.7)
    // ronron : bruit grave modulé à ~25 Hz
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 160
    const pg = ctx.createGain()
    pg.gain.value = 0
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 25
    const depth = ctx.createGain()
    depth.gain.value = 0.25
    lfo.connect(depth).connect(pg.gain)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t + 0.7)
    env.gain.exponentialRampToValueAtTime(0.9, t + 1)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 2.6)
    src.connect(lp).connect(pg).connect(env).connect(this.fx)
    src.start(t + 0.7)
    lfo.start(t + 0.7)
    src.stop(t + 2.7)
    lfo.stop(t + 2.7)
  }

  /** Les bruitages 8 bits de la Game Boy : des carrés courts, comme une vraie console. */
  private motor: { o: OscillatorNode; g: GainNode } | null = null
  /** Le moteur de Route 126 : un ronflement carré qui monte avec la vitesse (null = coupé). */
  engine(speed: number | null) {
    if (speed === null) {
      if (this.motor) {
        const { o, g } = this.motor
        this.motor = null
        g.gain.setTargetAtTime(0, o.context.currentTime, 0.04)
        o.stop(o.context.currentTime + 0.3)
        o.onended = () => g.disconnect()
      }
      return
    }
    const ctx = this.ensure()
    if (!this.motor) {
      const o = ctx.createOscillator()
      o.type = 'square'
      const g = ctx.createGain()
      g.gain.value = 0
      o.connect(g).connect(this.fx)
      o.start()
      this.motor = { o, g }
    }
    const t = ctx.currentTime
    this.motor.o.frequency.setTargetAtTime(48 + speed * 150, t, 0.05)
    this.motor.g.gain.setTargetAtTime(0.012 + speed * 0.014, t, 0.05)
  }

  chip(kind: 'start' | 'catch' | 'combo' | 'coffee' | 'hurt' | 'miss' | 'over' | 'hi' | 'move') {
    const ctx = this.ensure()
    const t = ctx.currentTime + 0.01
    const seq: Record<typeof kind, [number, number][]> = {
      start: [[523, 0.07], [659, 0.07], [784, 0.07], [1047, 0.14]],
      catch: [[988, 0.04], [1319, 0.06]],
      combo: [[784, 0.05], [988, 0.05], [1175, 0.05], [1568, 0.1]],
      coffee: [[660, 0.06], [880, 0.06], [660, 0.06], [880, 0.1]],
      hurt: [[220, 0.08], [165, 0.14]],
      miss: [[330, 0.05]],
      over: [[523, 0.12], [392, 0.12], [330, 0.12], [262, 0.3]],
      hi: [[784, 0.08], [988, 0.08], [1175, 0.08], [1568, 0.08], [1319, 0.08], [1568, 0.25]],
      move: [[1400, 0.02]],
    }
    let at = t
    for (const [f, d] of seq[kind]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.setValueAtTime(f, at)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.045, at)
      g.gain.setValueAtTime(0.045, at + d * 0.8)
      g.gain.linearRampToValueAtTime(0, at + d)
      o.connect(g).connect(this.fx)
      o.start(at)
      o.stop(at + d + 0.01)
      o.onended = () => g.disconnect()
      at += d
    }
  }

  click() {
    const ctx = this.ensure()
    this.synth(1800, ctx.currentTime, 0.03, 'square', 0.05, 4000, this.fx)
  }

  zap() {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(300, t)
    o.frequency.exponentialRampToValueAtTime(1800, t + 0.6)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.12, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7)
    o.connect(g).connect(this.fx)
    g.connect(this.reverb)
    o.start(t)
    o.stop(t + 0.75)
  }
}
