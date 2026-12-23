// Original score and sound design for the promo, composed note by note.
//
//   node music.mjs           -> audio/music.mid, audio/music.wav, audio/sfx.wav,
//                               audio/music-sfx-preview.wav
//
// 96 BPM, D major, 12 bars of 4/4 (one bar = 2.5 s, 30 s total).
// The MIDI file is written here (no library) and rendered with FluidSynth
// using GeneralUser GS (see config.music.soundfont). Sound effects are
// synthesised sample by sample. All "humanising" uses a seeded PRNG, so the
// output is identical on every run.
import { writeFile, mkdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { CONFIG } from './config.mjs'
import { AD_DIR, requireTool } from './lib/local.mjs'

const M = CONFIG.music
const SR = M.sampleRate
const DUR = CONFIG.video.duration
const BEAT = 60 / M.bpm // 0.625 s
const AUDIO = join(AD_DIR, 'audio')

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(M.seed)

// ---------------------------------------------------------------- score
// Pitches (MIDI): D2 38 … D6 86.
const CH = { piano: 0, pad: 1, marimba: 2, bass: 3, drums: 9 }
const PROGRAM = { piano: 0, pad: 89, marimba: 12, bass: 33 } // GM: Grand Piano, Warm Pad, Marimba, Fingered Bass
const MIX = {
  // [volume CC7, reverb CC91, chorus CC93, pan CC10]
  piano: [104, 52, 0, 60],
  pad: [78, 72, 30, 64],
  marimba: [66, 48, 0, 76],
  bass: [96, 14, 0, 64],
  drums: [82, 26, 0, 64],
}

// One chord per bar (bar 10 splits at 26.25 s). bass = root, v = voicing.
const CHORDS = [
  { bass: 38, v: [50, 57, 62, 64, 66] }, // 0  Dadd9
  { bass: 43, v: [55, 59, 62, 66] }, // 1  Gmaj7
  { bass: 47, v: [54, 57, 59, 62] }, // 2  Bm7
  { bass: 43, v: [55, 59, 62, 67] }, // 3  G
  { bass: 42, v: [54, 57, 62, 66] }, // 4  D/F#
  { bass: 45, v: [52, 57, 61, 64] }, // 5  A
  { bass: 47, v: [54, 59, 62, 66] }, // 6  Bm
  { bass: 43, v: [55, 59, 62, 66] }, // 7  Gmaj7
  { bass: 38, v: [54, 57, 62, 66] }, // 8  D
  { bass: 40, v: [55, 59, 62, 64] }, // 9  Em7
  { bass: 43, v: [55, 59, 62, 66], half: { bass: 45, v: [57, 62, 64, 69] } }, // 10 Gmaj7 | Asus4
  { bass: 38, v: [50, 57, 64, 66, 69] }, // 11 Dadd9 (final, rings out)
]

// Melody: [beat in bar, pitch, length in beats, velocity]. Original line.
const MELODY = [
  [
    [0, 78, 1.5, 70],
    [1.5, 76, 0.5, 58],
    [2, 74, 1, 64],
    [3, 69, 1, 58],
  ],
  [
    [0, 71, 1.5, 64],
    [1.5, 74, 0.5, 56],
    [2, 76, 2, 62],
  ],
  [
    [0, 78, 1, 68],
    [1, 76, 0.5, 58],
    [1.5, 74, 0.5, 56],
    [2, 71, 2, 60],
  ],
  [
    [0, 74, 1.5, 66],
    [1.5, 71, 0.5, 58],
    [2, 67, 1, 60],
    [3, 69, 1, 62],
  ],
  [
    [0, 78, 1.5, 72],
    [1.5, 79, 0.5, 62],
    [2, 81, 1, 70],
    [3, 78, 1, 62],
  ],
  [
    [0, 76, 2, 68],
    [2, 73, 1, 60],
    [3, 76, 1, 62],
  ],
  [
    [0, 78, 1, 72],
    [1, 81, 1, 68],
    [2, 83, 1.5, 74],
    [3.5, 81, 0.5, 62],
  ],
  [
    [0, 79, 1.5, 70],
    [1.5, 78, 0.5, 62],
    [2, 76, 1, 64],
    [3, 74, 1, 60],
  ],
  [
    [0, 78, 1, 74],
    [1, 81, 1, 70],
    [2, 86, 2, 78],
  ],
  [
    [0, 83, 1.5, 68],
    [1.5, 81, 0.5, 58],
    [2, 79, 2, 62],
  ],
  [
    [0, 78, 1, 60],
    [1, 76, 1, 56],
    [2, 76, 2, 52],
  ],
  [[0, 74, 4, 66]],
]

const notes = [] // { ch, t (s), dur (s), pitch, vel }
const ccs = [] // { ch, t, cc, value }
const jitter = (ms) => ((rand() - 0.5) * 2 * ms) / 1000
const vj = (v, amt = 5) =>
  Math.max(1, Math.min(127, Math.round(v + (rand() - 0.5) * 2 * amt)))
function note(ch, beat, pitch, lenBeats, vel, { human = true } = {}) {
  const t = Math.max(0, beat * BEAT + (human ? jitter(7) : 0))
  notes.push({
    ch,
    t,
    dur: lenBeats * BEAT * 0.98,
    pitch,
    vel: human ? vj(vel) : vel,
  })
}
const chordAt = (bar, beat) =>
  CHORDS[bar].half && beat >= 2 ? CHORDS[bar].half : CHORDS[bar]

// Piano melody, all bars.
MELODY.forEach((bar, b) =>
  bar.forEach(([beat, p, len, v]) => note(CH.piano, b * 4 + beat, p, len, v)),
)

// Piano left hand: soft broken chords. Quarters at first, eighths from bar 3,
// back to a single held chord at the end.
for (let b = 0; b < 11; b++) {
  const step = b < 3 || b === 10 ? 1 : 0.5
  for (let beat = 0; beat < 4; beat += step) {
    const c = chordAt(b, beat)
    const tones = [c.bass + 12, ...c.v.slice(0, 3)]
    const i = Math.round(beat / step) % tones.length
    note(CH.piano, b * 4 + beat, tones[i], step * 1.6, b < 3 ? 40 : 36)
  }
  // pedal: down just after each chord change, up just before the next
  ccs.push({ ch: CH.piano, t: b * 4 * BEAT + 0.02, cc: 64, value: 100 })
  ccs.push({ ch: CH.piano, t: (b * 4 + 4) * BEAT - 0.03, cc: 64, value: 0 })
  if (CHORDS[b].half) {
    ccs.push({ ch: CH.piano, t: (b * 4 + 2) * BEAT - 0.03, cc: 64, value: 0 })
    ccs.push({ ch: CH.piano, t: (b * 4 + 2) * BEAT + 0.02, cc: 64, value: 100 })
  }
}
// Final chord: rolled, sustained to the end.
CHORDS[11].v
  .concat([CHORDS[11].bass])
  .forEach((p, i) => note(CH.piano, 44 + i * 0.06, p, 7, 58 - i * 2))
ccs.push({ ch: CH.piano, t: 44 * BEAT + 0.02, cc: 64, value: 110 })

// Pad: enters with scene 2 (bar 1.5), swells, holds to the end.
for (let b = 1; b < 12; b++) {
  const halves = CHORDS[b].half
    ? [
        [0, CHORDS[b]],
        [2, CHORDS[b].half],
      ]
    : [[0, CHORDS[b]]]
  halves.forEach(([beat, c], k) => {
    const start = b === 1 ? 6 : b * 4 + beat
    const end = halves[k + 1]
      ? b * 4 + halves[k + 1][0]
      : b === 11
        ? 48
        : b * 4 + 4
    c.v.forEach((p) =>
      note(CH.pad, start, p, end - start + 0.1, 54, { human: false }),
    )
  })
}
for (let i = 0; i <= 20; i++) {
  // expression swell 3.75 s → 6.25 s, fade over the last 2.5 s
  ccs.push({
    ch: CH.pad,
    t: 3.75 + i * 0.125,
    cc: 11,
    value: Math.round(20 + 90 * (i / 20)),
  })
  ccs.push({
    ch: CH.pad,
    t: 27.5 + i * 0.125,
    cc: 11,
    value: Math.round(110 - 70 * (i / 20)),
  })
}

// Bass: from bar 3 (scene 3) to the impact at 26.25 s, then the final root.
for (let b = 3; b < 11; b++) {
  for (const [beat, off, len, v] of [
    [0, 0, 1.5, 84],
    [1.5, 7, 0.5, 64],
    [2, 0, 1, 74],
    [3.5, 12, 0.5, 60],
  ]) {
    if (b === 10 && beat >= 2) break
    const c = chordAt(b, beat)
    note(
      CH.bass,
      b * 4 + beat,
      c.bass + off - (c.bass + off > 55 ? 12 : 0),
      len,
      v,
    )
  }
}
note(CH.bass, 42, 45, 2, 80) // Asus4 root under the impact
note(CH.bass, 44, 38, 6, 78) // final D

// Marimba: light eighth-note arpeggios, bars 3–9, an octave above the chord.
for (let b = 3; b < 10; b++) {
  const c = CHORDS[b],
    tones = c.v.map((p) => p + 12)
  const pattern = [0, 2, 1, 3, 2, 1, 3, 2]
  pattern.forEach((idx, i) =>
    note(
      CH.marimba,
      b * 4 + i * 0.5,
      tones[idx % tones.length],
      0.5,
      i % 2 ? 40 : 50,
    ),
  )
}

// Drums (GM kit): kick from bar 3, hats from bar 5, side-stick bars 7–8.
for (let b = 3; b < 11; b++) {
  const full = b >= 7 && b <= 8
  if (b < 9) note(CH.drums, b * 4, 36, 0.5, b === 3 ? 70 : 82)
  if (full)
    (note(CH.drums, b * 4 + 2.5, 36, 0.5, 62),
      note(CH.drums, b * 4 + 2, 36, 0.5, 74))
  if (full) [1, 3].forEach((beat) => note(CH.drums, b * 4 + beat, 37, 0.25, 58))
  if (b >= 5)
    for (let i = 0; i < 8; i++) {
      if (b === 10 && i >= 4) break
      note(
        CH.drums,
        b * 4 + i * 0.5,
        42,
        0.25,
        (i % 2 ? 28 : 40) + (b >= 7 && b <= 8 ? 8 : 0),
      )
    }
}

// ---------------------------------------------------------------- MIDI file
const PPQ = 480
const tick = (sec) => Math.round((sec / BEAT) * PPQ)
function vlq(n) {
  const bytes = [n & 0x7f]
  while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80)
  return bytes
}
function track(events) {
  // events: { tick, data: [...] }, sorted stably by tick
  events.sort((a, b) => a.tick - b.tick || a.order - b.order)
  const out = []
  let last = 0
  for (const e of events) {
    out.push(...vlq(e.tick - last), ...e.data)
    last = e.tick
  }
  out.push(0, 0xff, 0x2f, 0) // end of track
  const len = out.length
  return [
    0x4d,
    0x54,
    0x72,
    0x6b,
    (len >>> 24) & 255,
    (len >>> 16) & 255,
    (len >>> 8) & 255,
    len & 255,
    ...out,
  ]
}
function buildMidi() {
  const usPerBeat = Math.round(BEAT * 1e6)
  const tracks = [
    track([
      {
        tick: 0,
        order: 0,
        data: [
          0xff,
          0x51,
          3,
          (usPerBeat >> 16) & 255,
          (usPerBeat >> 8) & 255,
          usPerBeat & 255,
        ],
      },
      { tick: 0, order: 1, data: [0xff, 0x58, 4, 4, 2, 24, 8] }, // 4/4
      { tick: 0, order: 2, data: [0xff, 0x59, 2, 2, 0] }, // D major (2 sharps)
    ]),
  ]
  for (const [name, ch] of Object.entries(CH)) {
    const ev = []
    const [vol, rev, cho, pan] = MIX[name]
    if (name !== 'drums')
      ev.push({ tick: 0, order: 0, data: [0xc0 | ch, PROGRAM[name]] })
    ;[
      [7, vol],
      [91, rev],
      [93, cho],
      [10, pan],
      [11, name === 'pad' ? 20 : 127],
    ].forEach(([cc, v], i) =>
      ev.push({ tick: 0, order: 1 + i, data: [0xb0 | ch, cc, v] }),
    )
    for (const c of ccs.filter((c) => c.ch === ch))
      ev.push({ tick: tick(c.t), order: 3, data: [0xb0 | ch, c.cc, c.value] })
    for (const n of notes.filter((n) => n.ch === ch)) {
      ev.push({ tick: tick(n.t), order: 4, data: [0x90 | ch, n.pitch, n.vel] })
      ev.push({
        tick: tick(Math.min(n.t + n.dur, DUR - 0.01)),
        order: 2,
        data: [0x80 | ch, n.pitch, 0],
      })
    }
    tracks.push(track(ev))
  }
  const header = [
    0x4d,
    0x54,
    0x68,
    0x64,
    0,
    0,
    0,
    6,
    0,
    1,
    0,
    tracks.length,
    (PPQ >> 8) & 255,
    PPQ & 255,
  ]
  return Buffer.from([...header, ...tracks.flat()])
}

// ---------------------------------------------------------------- sound effects
const N = Math.round(DUR * SR)
const L = new Float32Array(N),
  R = new Float32Array(N)
const noise = rng(M.seed + 1)
function add(i, l, r = l) {
  if (i >= 0 && i < N) {
    L[i] += l
    R[i] += r
  }
}
// RBJ biquad band-pass, coefficients recomputed per sample for sweeps.
function bandpass() {
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0
  return (x, f, q) => {
    const w = (2 * Math.PI * f) / SR,
      a = Math.sin(w) / (2 * q),
      c = Math.cos(w)
    const b0 = a,
      b2 = -a,
      a0 = 1 + a,
      a1 = -2 * c,
      a2 = 1 - a
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}
const SFX = {
  tick({ at, gain }) {
    // short wooden tick: damped 1.9 kHz tone + filtered noise
    const s = Math.round(at * SR),
      bp = bandpass()
    for (let i = 0; i < 0.06 * SR; i++) {
      const t = i / SR,
        env = Math.exp(-t * 90)
      const v =
        gain *
        env *
        (0.6 * Math.sin(2 * Math.PI * 1900 * t) +
          0.5 * bp(noise() * 2 - 1, 3200, 4))
      add(s + i, v * 0.9, v)
    }
  },
  click({ at, gain }) {
    // UI click: two tiny transients
    for (const [off, g] of [
      [0, 1],
      [0.045, 0.6],
    ]) {
      const s = Math.round((at + off) * SR),
        bp = bandpass()
      for (let i = 0; i < 0.025 * SR; i++) {
        const t = i / SR,
          v =
            gain *
            g *
            Math.exp(-t * 260) *
            (0.7 * bp(noise() * 2 - 1, 4200, 2.5) +
              0.3 * Math.sin(2 * Math.PI * 2600 * t))
        add(s + i, v)
      }
    }
  },
  chime({ at, gain }) {
    // two-note chime, A5 then D6, bell-like partials
    for (const [off, f] of [
      [0, 880],
      [0.11, 1174.66],
    ]) {
      const s = Math.round((at + off) * SR)
      for (let i = 0; i < 1.4 * SR; i++) {
        const t = i / SR,
          env = Math.min(1, t / 0.004) * Math.exp(-t * 3.2)
        const v =
          gain *
          env *
          (Math.sin(2 * Math.PI * f * t) +
            0.35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 6) +
            0.18 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t * 10))
        add(s + i, v * (off ? 0.85 : 1), v * (off ? 1 : 0.85))
      }
    }
  },
  whoosh({ at, dur, gain }) {
    // band-passed noise sweeping up, panned L→R
    const s = Math.round(at * SR),
      bpL = bandpass(),
      bpR = bandpass(),
      n = Math.round(dur * SR)
    for (let i = 0; i < n; i++) {
      const k = i / n,
        env = Math.sin(Math.PI * k) ** 2,
        f = 350 * Math.pow(7, k)
      const x = noise() * 2 - 1
      add(
        s + i,
        gain * env * bpL(x, f, 1.2) * (1 - 0.5 * k),
        gain * env * bpR(x, f * 1.03, 1.2) * (0.5 + 0.5 * k),
      )
    }
  },
  riser({ at, dur, gain }) {
    // rising filtered noise + soft rising tone, stops dead at the impact
    const s = Math.round(at * SR),
      bp = bandpass(),
      n = Math.round(dur * SR)
    let ph = 0
    for (let i = 0; i < n; i++) {
      const k = i / n,
        env = k ** 2.2 * Math.min(1, (n - i) / (0.01 * SR))
      ph += (2 * Math.PI * (220 * Math.pow(4, k))) / SR
      const v =
        gain *
        env *
        (0.8 * bp(noise() * 2 - 1, 500 + 5500 * k ** 1.5, 1.4) +
          0.12 * Math.sin(ph))
      add(s + i, v, v)
    }
  },
  impact({ at, gain }) {
    // soft low thump: pitch-dropping sine + short noise body
    const s = Math.round(at * SR),
      bp = bandpass()
    let ph = 0
    for (let i = 0; i < 1.8 * SR; i++) {
      const t = i / SR,
        f = 45 + 50 * Math.exp(-t * 9),
        env = Math.min(1, t / 0.003) * Math.exp(-t * 2.4)
      ph += (2 * Math.PI * f) / SR
      const v =
        gain *
        (env * Math.sin(ph) +
          0.25 * Math.exp(-t * 30) * bp(noise() * 2 - 1, 180, 0.8))
      add(s + i, v, v)
    }
  },
}

// ---------------------------------------------------------------- WAV I/O
function wavFloat(left, right) {
  const n = left.length,
    data = Buffer.alloc(n * 8)
  for (let i = 0; i < n; i++) {
    data.writeFloatLE(left[i], i * 8)
    data.writeFloatLE(right[i], i * 8 + 4)
  }
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + data.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(3, 20)
  h.writeUInt16LE(2, 22)
  h.writeUInt32LE(SR, 24)
  h.writeUInt32LE(SR * 8, 28)
  h.writeUInt16LE(8, 32)
  h.writeUInt16LE(32, 34)
  h.write('data', 36)
  h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

async function main() {
  await mkdir(AUDIO, { recursive: true })
  const sf = join(AD_DIR, M.soundfont.file)
  if (!existsSync(sf))
    throw new Error(
      `SoundFont missing: download ${M.soundfont.url} to ${M.soundfont.file} (see README)`,
    )
  const hash = createHash('sha256')
    .update(await readFile(sf))
    .digest('hex')
  if (hash !== M.soundfont.sha256)
    throw new Error(`SoundFont checksum mismatch: ${hash}`)
  const mid = join(AUDIO, 'music.mid')
  await writeFile(mid, buildMidi())
  console.log(
    `score: ${notes.length} notes, ${ccs.length} controller events -> audio/music.mid`,
  )
  for (const cue of M.sfx) SFX[cue.type](cue)
  await writeFile(join(AUDIO, 'sfx.wav'), wavFloat(L, R))
  console.log(`synthesised ${M.sfx.length} sound effects -> audio/sfx.wav`)
  requireTool('fluidsynth')
  requireTool('ffmpeg')

  // Render offline at 48 kHz with FluidSynth's reverb/chorus, then trim to
  // exactly 30 s with a short fade so nothing is cut abruptly.
  const raw = join(AUDIO, 'music-raw.wav')
  execFileSync(
    'fluidsynth',
    [
      '-ni',
      '-q',
      '-r',
      String(SR),
      '-g',
      '0.6',
      '-O',
      'float',
      '-T',
      'wav',
      '-F',
      raw,
      '-o',
      'synth.reverb.active=1',
      '-o',
      'synth.reverb.room-size=0.72',
      '-o',
      'synth.reverb.damp=0.35',
      '-o',
      'synth.reverb.width=0.9',
      '-o',
      'synth.reverb.level=0.75',
      '-o',
      'synth.chorus.active=1',
      '-o',
      'synth.polyphony=256',
      sf,
      mid,
    ],
    { stdio: 'inherit' },
  )
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      raw,
      '-af',
      `atrim=0:${DUR},afade=t=out:st=${DUR - 0.6}:d=0.6,aformat=sample_fmts=flt:sample_rates=${SR}:channel_layouts=stereo`,
      '-c:a',
      'pcm_f32le',
      join(AUDIO, 'music.wav'),
    ],
    { stdio: 'inherit' },
  )
  console.log('rendered audio/music.wav')

  // Listening preview only (the real balance is done in mix.mjs).
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      join(AUDIO, 'music.wav'),
      '-i',
      join(AUDIO, 'sfx.wav'),
      '-filter_complex',
      '[0][1]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11',
      '-ar',
      String(SR),
      '-c:a',
      'pcm_s24le',
      join(AUDIO, 'music-sfx-preview.wav'),
    ],
    { stdio: 'inherit' },
  )
  console.log('wrote audio/music-sfx-preview.wav (listening preview)')
}

main().catch((e) => {
  console.error(e.message ?? e)
  process.exit(1)
})
