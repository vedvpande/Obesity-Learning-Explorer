// Single source of truth for the promo video. Every script and ad.html read
// from here, so copy, timing, layout and audio settings change in one place.
// Must stay plain data (JSON-serialisable): ad.html imports it in the browser.

export const CONFIG = {
  product: {
    name: 'Obesity Learning Explorer',
    strapline: 'Adult obesity data for students',
    url: 'obesity-explorer-ved.netlify.app',
    fullUrl: 'https://obesity-explorer-ved.netlify.app',
    cta: 'Explore the data',
    ctaSub: 'Free · No sign-in needed',
    disclaimer: 'For education only. Not medical advice.',
  },

  // Tokens copied from src/index.css (light theme) so the ad matches the site.
  brand: {
    navy: '#10243A',
    navyInk: '#FFFFFF',
    navyMuted: '#C9D3DC',
    page: '#F8F9F6',
    surface: '#FFFFFF',
    sunken: '#F1F3EF',
    ink: '#182533',
    ink2: '#526174',
    ink3: '#667281',
    line: '#DFE5E2',
    accent: '#176B65',
    accentSoft: '#E8F2F0',
    accentOnNavy: '#5EC4B8',
    gold: '#B69B65',
    goldOnNavy: '#D2BB8C',
    fonts: {
      serif: {
        family: 'Source Serif 4 Variable',
        file: 'assets/fonts/source-serif-4-latin-wght-normal.woff2',
      },
      sans: {
        family: 'Inter Variable',
        file: 'assets/fonts/inter-latin-wght-normal.woff2',
      },
    },
  },

  video: {
    duration: 30,
    fps: 60,
    seed: 20221990,
    formats: {
      '16x9': { width: 1920, height: 1080 },
      '9x16': { width: 1080, height: 1920 },
    },
    // Fractions of the frame kept clear of social-app overlays (9x16 only).
    safeArea: {
      '16x9': { top: 0.05, bottom: 0.05, left: 0.05, right: 0.05 },
      '9x16': { top: 0.1, bottom: 0.2, left: 0.06, right: 0.12 },
    },
    encode: {
      codec: 'libx264',
      crf: 17,
      pixFmt: 'yuv420p',
      preset: 'slow',
      audioCodec: 'aac',
      audioBitrate: '256k',
    },
  },

  music: {
    bpm: 96, // one 4/4 bar = 2.5 s, so cuts land on bar lines
    key: 'D major',
    style:
      'calm, warm, piano-led; felt piano, pad, plucked bass, light percussion',
    sampleRate: 48000,
    seed: 96,
    soundfont: {
      file: 'assets/soundfonts/GeneralUser-GS.sf2',
      name: 'GeneralUser GS v2.0.3',
      url: 'https://raw.githubusercontent.com/mrbumpy409/GeneralUser-GS/684543d5e5efaef08d02be50dcda8d552478fa60/GeneralUser-GS.sf2',
      sha256:
        '9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe',
      license:
        'GeneralUser GS License v2.0 (commercial music production permitted)',
    },
    // Synthesised sound effects, in seconds. Kept sparse on purpose.
    sfx: [
      { type: 'tick', at: 2.5, gain: 0.5 },
      { type: 'tick', at: 2.59, gain: 0.42 },
      { type: 'tick', at: 2.68, gain: 0.46 },
      { type: 'whoosh', at: 3.8, dur: 0.75, gain: 0.32 },
      { type: 'click', at: 10.0, gain: 0.55 },
      { type: 'chime', at: 10.07, gain: 0.34 },
      { type: 'tick', at: 13.2, gain: 0.22 },
      { type: 'tick', at: 14.45, gain: 0.22 },
      { type: 'tick', at: 15.7, gain: 0.22 },
      { type: 'whoosh', at: 17.3, dur: 0.45, gain: 0.18 },
      { type: 'riser', at: 24.6, dur: 1.65, gain: 0.3 },
      { type: 'impact', at: 26.25, gain: 0.75 },
    ],
  },

  // Scene boundaries (seconds). Voiceover text is also the caption text.
  scenes: [
    {
      id: 'hook',
      start: 0,
      end: 3.75,
      vo: 'A number without a source… is just a guess.',
      headline: 'A number without a source is just a guess.',
      number: '40.4%',
      questions: ['Who?', 'When?', 'Says who?'],
      tags: ['United States', '2022', 'Our World in Data (WHO data)'],
      tagsAt: 2.5,
    },
    {
      id: 'promise',
      start: 3.75,
      end: 7.5,
      vo: 'Obesity Learning Explorer: data for 199 countries, sources included.',
      stats: [
        { value: 199, label: 'countries' },
        { text: '1990–2022', label: 'adults (18+)' },
      ],
    },
    {
      id: 'explore',
      start: 7.5,
      end: 12.5,
      vo: 'Pick a country, and copy its rate as a ready-made citation.',
      headline: 'Pick a country.\nCopy the citation.',
      screen: 'exploreFact',
      clickAt: 10.0,
    },
    {
      id: 'trust',
      start: 12.5,
      end: 17.5,
      vo: 'Every number shows what it measures, the year, and where it came from.',
      headline: 'Every number has\na year and a source.',
      screen: 'exploreFact',
      highlights: ['measure', 'year', 'source'],
      highlightStart: 13.2,
      highlightStep: 1.25,
    },
    {
      id: 'compare',
      start: 17.5,
      end: 22.5,
      vo: "Compare two countries, and see how they've changed since 1990.",
      headline: 'Compare two countries,\n1990 → 2022',
      screen: 'compareChart',
      revealFrom: 17.9,
      revealTo: 20.6,
    },
    {
      id: 'breadth',
      start: 22.5,
      end: 26.25,
      vo: 'Rank every country, and learn what the numbers really mean.',
      headline: 'Rank. Learn. Cite.',
      screens: ['rankingsA', 'rankingsB', 'learn'],
      swapAt: 23.4,
      learnAt: 24.4,
    },
    {
      id: 'cta',
      start: 26.25,
      end: 30,
      vo: 'Obesity Learning Explorer. Free, with no sign-in.',
    },
  ],

  // Real product screens, captured by capture.mjs (see its manifest.json for
  // files, sizes, DOM-measured highlight rectangles and verification). 16x9
  // uses the desktop capture, 9x16 the mobile one. `crop` is [x, y, w, h] as
  // fractions of the captured image.
  screens: {
    manifest: 'assets/screens/manifest.json',
    variant: { '16x9': 'desktop', '9x16': 'mobile' },
    items: {
      exploreFact: { crop: { '16x9': [0, 0, 1, 1], '9x16': [0, 0, 1, 0.78] } },
      compareChart: { crop: { '16x9': [0, 0, 1, 1], '9x16': [0, 0, 1, 0.64] } },
      rankingsA: { crop: { '16x9': [0, 0, 1, 0.78], '9x16': [0, 0, 1, 0.62] } },
      rankingsB: { crop: { '16x9': [0, 0, 1, 0.78], '9x16': [0, 0, 1, 0.62] } },
      learn: { crop: { '16x9': [0, 0, 1, 0.78], '9x16': [0, 0, 1, 0.62] } },
    },
  },

  // Layout per aspect ratio, in output pixels. Same engine, own composition.
  layout: {
    '16x9': {
      hook: {
        numberSize: 260,
        numberY: 520,
        headlineY: 200,
        headlineSize: 64,
        tagY: 760,
        tagSize: 34,
      },
      promise: {
        markSize: 200,
        markY: 360,
        wordSize: 88,
        wordY: 600,
        statY: 760,
        statSize: 56,
      },
      screenScene: {
        textX: 140,
        textY: 520,
        textW: 640,
        textSize: 68,
        screenX: 860,
        screenY: 180,
        screenW: 960,
        screenH: 720,
      },
      cta: {
        markSize: 150,
        markY: 230,
        wordSize: 92,
        wordY: 450,
        eyebrowY: 575,
        eyebrowSize: 26,
        pillY: 630,
        pillSize: 46,
        subY: 790,
        subSize: 34,
        discY: 960,
        discSize: 24,
      },
    },
    '9x16': {
      hook: {
        numberSize: 230,
        numberY: 860,
        headlineY: 330,
        headlineSize: 70,
        tagY: 1120,
        tagSize: 38,
      },
      promise: {
        markSize: 220,
        markY: 560,
        wordSize: 92,
        wordY: 840,
        statY: 1120,
        statSize: 60,
      },
      screenScene: {
        textX: 80,
        textY: 250,
        textW: 860,
        textSize: 76,
        screenX: 70,
        screenY: 520,
        screenW: 860,
        screenH: 1000,
      },
      cta: {
        markSize: 180,
        markY: 400,
        wordSize: 96,
        wordY: 660,
        eyebrowY: 900,
        eyebrowSize: 30,
        pillY: 970,
        pillSize: 38,
        subY: 1120,
        subSize: 38,
        discY: 1380,
        discSize: 28,
      },
    },
  },

  // Website poster: a still from the hook, once the citation chips are in.
  poster: { at: 3.4, quality: 3 }, // ffmpeg -q:v (2-31, lower = better)

  // Burned-in captions (node render.mjs burn). One fixed band at the bottom
  // of each cut, below all on-screen text: nothing in the 16x9 cut goes
  // lower than the CTA disclaimer (91.4% of the height), and nothing in the
  // 9x16 cut lower than 82%. Sizes in pixels at full resolution.
  burnedCaptions: {
    '16x9': { fontPx: 34, bottomPx: 22 },
    '9x16': { fontPx: 44, bottomPx: 150 },
    fade: 0.12,
  },

  // No narration, so captions describe the sound (WebVTT, seconds).
  captions: [
    { start: 0, end: 2.4, text: '[Soft piano music]' },
    { start: 2.5, end: 3.6, text: '[Three gentle ticks]' },
    { start: 3.75, end: 7.4, text: '[Warm synth pad joins the piano]' },
    { start: 7.5, end: 9.9, text: '[A light beat and bass come in]' },
    { start: 10.0, end: 11.2, text: '[Click, then a soft two-note chime]' },
    { start: 12.5, end: 17.4, text: '[Music continues, with soft ticks]' },
    { start: 17.5, end: 22.4, text: '[Music builds to its fullest]' },
    { start: 22.5, end: 26.2, text: '[Music thins out and rises]' },
    { start: 26.25, end: 27.4, text: '[Soft low hit]' },
    { start: 27.5, end: 30, text: '[Music settles on a final chord]' },
  ],

  anim: {
    sceneFade: 0.35, // crossfade at each boundary (s)
    cameraPush: 0.04, // slow push-in per scene (fraction)
    rise: 28, // px an element travels as it fades in
  },

  // Delivery loudness (measured in verify.mjs).
  audio: {
    loudness: { integrated: -14, truePeak: -1.5, lra: 11 }, // -1.5 target leaves margin for AAC; limit is -1 dBTP
    limits: { integrated: [-15, -13], truePeakMax: -1 },
    voiceover: false, // Phase 8/9 skipped at the user's request: music + SFX only
    gainDb: { music: 10, sfx: -5 }, // balance before loudness normalisation
  },

  voice: {
    model: 'google/gemini-2.5-pro-tts',
    voice: null, // chosen in Phase 8 after listing available voices
    direction:
      'Warm, clear, mid-pitched and unhurried, like a friendly teacher. Calm, never salesy.',
  },

  paths: {
    frames: 'frames',
    output: 'output',
    audio: 'audio',
  },
}
