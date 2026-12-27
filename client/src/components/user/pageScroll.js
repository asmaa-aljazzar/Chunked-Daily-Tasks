export function passedFirstScreen(scrollTop, viewportHeight) {
  return viewportHeight > 0 && scrollTop >= viewportHeight
}

export function isPlainLinkClick(event) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
}

export function scrollPageToTop(origin, behavior = 'instant', view = window) {
  origin?.closest('main')?.scrollTo({ top: 0, behavior })
  view.scrollTo({ top: 0, behavior })
}
