import { Fragment, useState } from 'react'
import writingHand from '../../assets/animated-emoji/270d.webp'
import flutteringLeaf from '../../assets/animated-emoji/1f343.webp'

// Google Noto Animated Emoji, CC BY 4.0.
const caretEmoji = { pen: [writingHand, '✍️'], leaf: [flutteringLeaf, '🍃'] }
const fontFamilies = {
  handwriting: "'Caveat', 'Segoe Print', cursive",
  print: "'DM Sans', system-ui, sans-serif",
  serif: 'Georgia, serif',
  journal: "'Kalam', 'Segoe Print', cursive",
  mono: "'Space Mono', monospace",
  book: "Palatino, 'Palatino Linotype', serif",
}

export function ReflectionInk({ text, ranges, caret, cursor, underline = false, selection }) {
  const breaks = [...new Set([0, text.length, ...(ranges ?? []).flatMap(({ start, end }) => [start, end]), ...(caret == null ? [] : [caret]), ...(selection ? [selection.start, selection.end] : [])])]
    .filter((value) => value >= 0 && value <= text.length).sort((a, b) => a - b)
  return <>{breaks.map((at, index) => {
    const end = breaks[index + 1]
    const format = ranges?.find((range) => range.start <= at && at < range.end)
    return <Fragment key={at}>
      {at === caret && caretEmoji[cursor] && <span className="reflection-caret" data-shape={cursor}>
        <img src={caretEmoji[cursor][0]} alt="" draggable={false} />
        <span>{caretEmoji[cursor][1]}</span>
      </span>}
      {end !== undefined && <span data-offset={at} className={at >= selection?.start && at < selection.end ? 'reflection-selected-ink' : undefined} style={{
        color: format?.color,
        fontFamily: fontFamilies[format?.font],
        fontSize: format?.size ? `${format.size}px` : undefined,
        fontWeight: format?.bold == null ? undefined : format.bold ? 700 : 400,
        textDecoration: (format?.underline ?? underline) ? 'underline' : undefined,
      }}>{text.slice(at, end)}</span>}
    </Fragment>
  })}{text.endsWith('\n') && '\u200b'}</>
}

export default function ReflectionWriting({ block, cursor, onSelection, onChange, onFocus, onWriting, onKeyDown, title = false, ...props }) {
  const [selection, setSelection] = useState(null)
  const [scroll, setScroll] = useState(0)
  const custom = cursor !== 'default'
  const caret = custom && selection && selection.start === selection.end && !props.readOnly ? selection.start : null
  const scrollStyle = scroll ? { transform: `translateY(-${scroll}px)` } : undefined

  function readSelection(field) {
    const range = { start: field.selectionStart, end: field.selectionEnd }
    setSelection(range)
    onSelection(range)
  }

  return <div className={`reflection-writing ${title ? 'reflection-title reflection-writing-title' : ''} ${block.bold ? 'reflection-bold' : ''}`}>
    <div className="reflection-writing-ink" aria-hidden="true">
      <div style={scrollStyle}>
        <ReflectionInk text={block.text} ranges={block.ink_ranges} underline={block.underline} selection={selection} />
      </div>
    </div>
    {caret != null && <div className="reflection-writing-ink reflection-writing-caret-layer" aria-hidden="true">
      <div style={scrollStyle}>
        <ReflectionInk text={block.text} ranges={block.ink_ranges} caret={caret} cursor={cursor} underline={block.underline} />
      </div>
    </div>}
    <textarea {...props} rows={1} value={block.text} data-custom-caret={caret != null || undefined}
      onFocus={(event) => { onFocus(event.currentTarget); readSelection(event.currentTarget) }}
      onBlur={() => setSelection(null)} onSelect={(event) => readSelection(event.currentTarget)}
      onScroll={(event) => setScroll(event.currentTarget.scrollTop)}
      onChange={(event) => {
        const field = event.currentTarget
        if (field.value !== block.text) onWriting()
        onChange(field.value, selection)
        readSelection(field)
      }} onKeyDown={onKeyDown} />
  </div>
}
