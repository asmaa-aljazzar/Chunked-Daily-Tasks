const attributes = ['color', 'font', 'size', 'bold', 'underline']

function expandStyles(text, ranges) {
  const styles = Array(text.length).fill(null)
  for (const { start, end, ...style } of ranges ?? []) styles.fill(style, start, end)
  return styles
}

function packStyles(styles) {
  const ranges = []
  const key = (style) => attributes.map((name) => style?.[name]).join('|')
  for (let start = 0; start < styles.length;) {
    let end = start + 1
    const style = styles[start]
    const signature = key(style)
    while (end < styles.length && key(styles[end]) === signature) end++
    if (style && Object.keys(style).length) ranges.push({ start, end, ...style })
    start = end
  }
  return ranges
}

export function formatSelection(text, ranges, start, end, name, value) {
  const styles = expandStyles(text, ranges)
  for (let index = start; index < Math.min(end, text.length); index++) {
    const next = { ...styles[index] }
    if (value == null) delete next[name]
    else next[name] = value
    styles[index] = next
  }
  return packStyles(styles)
}

export function replaceWriting(block, text, previousSelection, typingStyle) {
  const before = block.text
  let start = 0
  let suffix = 0
  if (previousSelection && previousSelection.start <= text.length &&
    before.slice(0, previousSelection.start) === text.slice(0, previousSelection.start) &&
    text.endsWith(before.slice(previousSelection.end)) &&
    previousSelection.start + before.length - previousSelection.end <= text.length) {
    start = previousSelection.start
    suffix = before.length - previousSelection.end
  } else {
    while (start < Math.min(before.length, text.length) && before[start] === text[start]) start++
    while (suffix < Math.min(before.length, text.length) - start &&
      before[before.length - suffix - 1] === text[text.length - suffix - 1]) suffix++
  }
  const styles = expandStyles(before, block.ink_ranges)
  const inserted = text.length - start - suffix
  const style = typingStyle ? {} : { ...(styles[start] ?? styles[start - 1]) }
  for (const [name, value] of Object.entries(typingStyle ?? {})) {
    if (value === null) delete style[name]
    else style[name] = value
  }
  styles.splice(start, before.length - start - suffix, ...Array(inserted).fill(style))
  return { text, ink_ranges: packStyles(styles) }
}
