import { useEffect, useMemo, useRef, useState } from 'react'

export default function CountUp({ value, decimals = 0, locale }) {
  const target = Number(value)
  const started = useRef(false)
  const [displayed, setDisplayed] = useState(0)
  const formatter = useMemo(() => locale ? new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : null, [locale, decimals])
  const format = (number) => formatter ? formatter.format(number) : number.toFixed(decimals)

  useEffect(() => {
    if (!Number.isFinite(target) || target === 0) {
      setDisplayed(0)
      return
    }
    if (started.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayed(target)
      return
    }
    let frame
    const start = performance.now()
    function draw(now) {
      const progress = Math.min(1, (now - start) / 640)
      setDisplayed(target * (1 - (1 - progress) ** 2))
      if (progress < 1) frame = requestAnimationFrame(draw)
      else started.current = true
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [target])

  if (!Number.isFinite(target)) return value
  return <span className="inline-grid tabular-nums">
    <span aria-hidden="true" className="justify-self-end [grid-area:1/1]">{format(displayed)}</span>
    <span className="sr-only">{format(target)}</span>
    <span aria-hidden="true" className="invisible [grid-area:1/1]">{format(target)}</span>
  </span>
}
