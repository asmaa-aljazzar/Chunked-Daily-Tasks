const base = import.meta.env.BASE_URL

export const backgroundPresets = [
  { source: 'site', type: 'theme', label: 'Chunked theme' },
  { source: 'site', type: 'image', url: `${base}focus/rainy-window.png`, label: 'Rainy window' },
  { source: 'site', type: 'image', url: `${base}focus/rainy-window.png`, label: 'Rainy window in motion', animated: true },
  { source: 'site', type: 'video', label: 'Autumn cabin fireplace', url: 'https://cdn.pixabay.com/video/2025/12/24/324169_large.mp4', ambience: 'fireplace' },
]

export const roomBackgroundPresets = backgroundPresets.map((media, index) => ({ ...media, preset: ['theme', 'rainy-window', 'rainy-motion', 'autumn-cabin'][index] }))
