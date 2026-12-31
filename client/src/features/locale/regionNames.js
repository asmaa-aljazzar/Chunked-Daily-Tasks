let regions

export function countryLabel(name, language) {
  if (language !== 'ar' || !name || typeof Intl.DisplayNames !== 'function') return name
  if (!regions) {
    regions = new Map()
    const english = new Intl.DisplayNames('en', { type: 'region' })
    const arabic = new Intl.DisplayNames('ar-JO', { type: 'region' })
    for (let first = 65; first <= 90; first++) for (let second = 65; second <= 90; second++) {
      const code = String.fromCharCode(first, second)
      const label = english.of(code)
      if (label && label !== code) regions.set(label, arabic.of(code))
    }
  }
  return regions.get(name) ?? name
}
