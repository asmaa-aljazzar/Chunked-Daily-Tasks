import { useEffect, useState } from 'react'

export default function useLoopedTyping(text) {
  const [typedText, setTypedText] = useState('')
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (reducedMotion) return

    let position = 0
    let deleting = false
    let timer
    const tick = () => {
      if (!deleting) {
        position += 1
        setTypedText(text.slice(0, position))
        if (position >= text.length) {
          deleting = true
          timer = window.setTimeout(tick, 4500)
        } else timer = window.setTimeout(tick, 110)
      } else {
        position -= 1
        setTypedText(text.slice(0, position))
        if (position <= 0) {
          deleting = false
          timer = window.setTimeout(tick, 1200)
        } else timer = window.setTimeout(tick, 65)
      }
    }

    timer = window.setTimeout(tick, 800)
    return () => window.clearTimeout(timer)
  }, [reducedMotion, text])

  return reducedMotion ? text : typedText
}
