// Media for the landing-page video tour (see src/components/PromoVideo.tsx).
// The files are built by marketing/ad/ and copied by `node render.mjs publish`.

export type PromoFormat = 'landscape' | 'portrait'

// Both cuts are shown, widescreen first.
export const MEDIA: Record<
  PromoFormat,
  {
    video: string
    poster: string
    width: number
    height: number
    title: string
    hint: string
  }
> = {
  landscape: {
    video: '/media/promo-16x9.mp4',
    poster: '/media/poster-16x9.jpg',
    width: 1920,
    height: 1080,
    title: 'Widescreen (16:9)',
    hint: 'For laptops, classrooms and TVs.',
  },
  portrait: {
    video: '/media/promo-9x16.mp4',
    poster: '/media/poster-9x16.jpg',
    width: 1080,
    height: 1920,
    title: 'Vertical (9:16)',
    hint: 'For phones.',
  },
}
export const FORMATS: PromoFormat[] = ['landscape', 'portrait']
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
