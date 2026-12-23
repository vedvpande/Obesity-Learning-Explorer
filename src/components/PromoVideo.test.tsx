import { fireEvent, render, screen } from '@testing-library/react'
import { CAPTIONS, ON_SCREEN_TEXT } from '../lib/promoVideo.ts'
import PromoVideo from './PromoVideo.tsx'

// jsdom has no media playback.
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

const wideButton = () =>
  screen.getByRole('button', { name: /Play the Widescreen \(16:9\) video/ })
const tallButton = () =>
  screen.getByRole('button', { name: /Play the Vertical \(9:16\) video/ })

test('shows both cuts, each as a poster and a play button, with no video yet', () => {
  const { container } = render(<PromoVideo />)
  expect(wideButton()).toBeInTheDocument()
  expect(tallButton()).toBeInTheDocument()
  expect(container.querySelector('video')).toBeNull()
  const posters = [...container.querySelectorAll('img')]
  expect(posters.map((img) => img.getAttribute('src'))).toEqual([
    '/media/poster-16x9.jpg',
    '/media/poster-9x16.jpg',
  ])
  for (const img of posters) expect(img).toHaveAttribute('loading', 'lazy')
  expect(screen.getByText('Widescreen (16:9).')).toBeInTheDocument()
  expect(screen.getByText('Vertical (9:16).')).toBeInTheDocument()
})

test('pressing play on the widescreen loads only that video, caption track off', () => {
  const { container } = render(<PromoVideo />)
  fireEvent.click(wideButton())

  const videos = container.querySelectorAll('video')
  expect(videos).toHaveLength(1)
  const video = videos[0]
  expect(video).toHaveAttribute('src', '/media/promo-16x9.mp4')
  expect(video).toHaveAttribute('poster', '/media/poster-16x9.jpg')
  expect(video).toHaveAttribute('preload', 'none')
  expect(video).toHaveAttribute('controls')
  expect(video).not.toHaveAttribute('autoplay')
  expect(video).toHaveAccessibleName(/Widescreen \(16:9\) video tour/)
  expect(video).toHaveFocus()
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)

  const track = container.querySelector('track')
  expect(track).toHaveAttribute('kind', 'captions')
  expect(track).toHaveAttribute('src', CAPTIONS)
  expect(track).toHaveAttribute('srclang', 'en')
  // Captions are burned into the picture, so the track starts off.
  expect(track).not.toHaveAttribute('default')
  // The vertical one is still just a poster.
  expect(tallButton()).toBeInTheDocument()
})

test('pressing play on the vertical loads the 9:16 cut', () => {
  const { container } = render(<PromoVideo />)
  fireEvent.click(tallButton())
  const video = container.querySelector('video')
  expect(video).toHaveAttribute('src', '/media/promo-9x16.mp4')
  expect(video).toHaveAccessibleName(/Vertical \(9:16\) video tour/)
})

test('starting one video pauses the other', () => {
  const { container } = render(<PromoVideo />)
  fireEvent.click(wideButton())
  fireEvent.click(tallButton())
  const videos = [...container.querySelectorAll('video')]
  expect(videos).toHaveLength(2)
  const [wide, tall] = videos as [HTMLVideoElement, HTMLVideoElement]
  Object.defineProperty(wide, 'paused', { value: false })
  fireEvent.play(tall)
  expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1)
  expect(vi.mocked(HTMLMediaElement.prototype.pause).mock.contexts[0]).toBe(
    wide,
  )
})

test('the play buttons work from the keyboard', () => {
  const { container } = render(<PromoVideo />)
  wideButton().focus()
  expect(wideButton()).toHaveFocus()
  // A native <button>: Enter and Space trigger click.
  fireEvent.click(wideButton())
  expect(container.querySelector('video')).not.toBeNull()
})

test('the on-screen text is available as text', () => {
  render(<PromoVideo />)
  fireEvent.click(screen.getByText('Read the text shown in the video'))
  for (const line of ON_SCREEN_TEXT) {
    expect(screen.getByText(line)).toBeInTheDocument()
  }
  expect(screen.getByText(/There is no narration/)).toBeInTheDocument()
})
