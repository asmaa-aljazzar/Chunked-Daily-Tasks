// A theme hint only; authentication and the server's saved preference remain authoritative.
// Run before first paint on workspace URLs to avoid a default-theme flash on refresh.
try {
  const workspace = /^\/(overview|dashboard|insights|day|goals|habits|reflections|settings|profile|pet-settings|focus-room)(\/|$)/.test(location.pathname)
  const hint = workspace && JSON.parse(sessionStorage.getItem('chunked:theme-boot') || 'null')
  if (hint) {
    const colors = ['--primary', '--theme-primary', '--theme-on-primary', '--theme-background', '--theme-surface', '--theme-text', '--theme-accent', '--chunked-scroll-thumb']
    for (const name of colors) if (/^#[0-9a-f]{3,8}$/i.test(hint[name] || '')) document.documentElement.style.setProperty(name, hint[name])
    if (['light', 'dark'].includes(hint['--theme-scheme'])) document.documentElement.style.setProperty('--theme-scheme', hint['--theme-scheme'])
    if (/^#[0-9a-f]{3,8}$/i.test(hint['--theme-background'] || '')) document.documentElement.style.backgroundColor = hint['--theme-background']
    document.documentElement.dataset.themeBoot = 'true'
  }
} catch { /* Storage can be unavailable. The normal theme loader remains usable. */ }
