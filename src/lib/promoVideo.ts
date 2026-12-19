// Media for the landing-page video tour (see src/components/PromoVideo.tsx).
// The files are built by marketing/ad/ and copied by `node render.mjs publish`.

// Same breakpoint as the CSS below: phones held upright get the 9x16 cut.
export const PORTRAIT_QUERY = '(max-width: 639px) and (orientation: portrait)'

export const MEDIA = {
  landscape: {
    video: '/media/promo-16x9.mp4',
    poster: '/media/poster-16x9.jpg',
  },
  portrait: {
    video: '/media/promo-9x16.mp4',
    poster: '/media/poster-9x16.jpg',
  },
} as const
export const CAPTIONS = '/media/promo-captions.vtt'

// The words shown on screen, for anyone who can't watch the video.
export const ON_SCREEN_TEXT = [
  'A number without a source is just a guess.',
  '40.4%: United States, 2022, Our World in Data (WHO data).',
  'Obesity Learning Explorer: 199 countries, adults (18+), 1990–2022.',
  'Pick a country. Copy the citation.',
  'Every number has a year and a source.',
  'Compare two countries, 1990 → 2022.',
  'Rank. Learn. Cite.',
  'Explore the data: obesity-explorer-ved.netlify.app. Free, no sign-in needed. For education only. Not medical advice.',
]

export function pickFormat(): keyof typeof MEDIA {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia(PORTRAIT_QUERY).matches
    ? 'portrait'
    : 'landscape'
}
