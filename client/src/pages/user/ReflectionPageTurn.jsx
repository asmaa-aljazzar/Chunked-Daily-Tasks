import { useLayoutEffect, useRef } from 'react'
import pageFlipScript from 'page-flip/dist/js/page-flip.browser.js?url'

export default function ReflectionPageTurn({ direction, spread, onTurn, children }) {
  const layer = useRef(null)
  const snapshot = useRef(null)
  const sound = useRef(onTurn)
  useLayoutEffect(() => { sound.current = onTurn }, [onTurn])

  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const container = layer.current
    const source = snapshot.current
    const { width, height } = container.getBoundingClientRect()
    const pageWidth = Math.floor(width / (spread ? 2 : 1))
    if (width < 1 || height < 1) return
    const frame = document.createElement('iframe')
    frame.title = 'Notebook page turn'
    frame.tabIndex = -1
    frame.className = 'reflection-flip-frame'
    const reverseSinglePage = !spread && direction === 'back'
    if (reverseSinglePage) frame.style.transform = 'scaleX(-1)'
    let timeout
    let fallback
    let revealFrame
    let started = false

    function finish() {
      clearTimeout(fallback)
      clearTimeout(timeout)
      cancelAnimationFrame(revealFrame)
      container.style.display = 'none'
      frame.remove()
    }

    frame.addEventListener('load', () => {
      if (!frame.isConnected) return
      const doc = frame.contentDocument
      const book = doc.createElement('div')
      const back = direction === 'back'
      book.style.width = `${spread ? 2 * pageWidth : pageWidth}px`
      book.style.height = `${height}px`
      const styles = doc.createElement('style')
      const paperColor = getComputedStyle(container.parentElement.querySelector(':scope > .reflection-paper')).backgroundColor
      styles.textContent = `
        html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background-color: ${paperColor}; }
        *, *::before, *::after { box-sizing: border-box; }
        .reflection-flip-paper { background-color: ${paperColor}; }
        img { display: block; max-width: 100%; max-height: 15rem; object-fit: contain; }
      `
      doc.head.append(styles)
      doc.body.append(book)
      const papers = Array.from(source.children, (sheet) => {
        const page = doc.importNode(sheet, true)
        const originals = [sheet, ...sheet.querySelectorAll('*')]
        const copies = [page, ...page.querySelectorAll('*')]
        originals.forEach((element, index) => {
          const computed = getComputedStyle(element)
          for (const property of ['font', 'color', 'background', 'padding', 'margin', 'border',
            'display', 'flex-direction', 'gap', 'text-decoration', 'white-space', 'overflow-wrap', 'object-fit']) {
            copies[index].style.setProperty(property, computed.getPropertyValue(property))
          }
        })
        Object.assign(page.style, { position: 'absolute', inset: '0', overflow: 'hidden' })
        // Mirror the sheet inside the mirrored frame so its text reads normally.
        if (reverseSinglePage) page.style.transform = 'scaleX(-1)'
        const paper = doc.createElement('div')
        paper.className = 'reflection-flip-paper'
        paper.append(page)
        return paper
      })
      if (!spread) {
        const [outgoing, incoming] = papers
        book.append(outgoing, incoming)
      } else {
        const stationary = back ? 1 : 0
        const moving = stationary + 2
        const pageKey = source.children[moving].dataset.pageKey
        if (pageKey && pageKey === source.children[stationary].dataset.pageKey) {
          papers[stationary].firstElementChild.replaceChildren()
        }
        if (back) book.append(...papers.slice(2), ...papers.slice(0, 2))
        else book.append(...papers)
      }

      const script = doc.createElement('script')
      script.src = new URL(pageFlipScript, window.location.href).href
      script.onload = () => {
        if (!frame.isConnected || !frame.contentWindow.St?.PageFlip) return
        const flip = new frame.contentWindow.St.PageFlip(book, {
          width: pageWidth, height, autoSize: false, usePortrait: !spread, useMouseEvents: false,
          showPageCorners: false, startPage: back && spread ? papers.length / 2 : 0, maxShadowOpacity: .45,
        })
        flip.on('init', () => {
          if (!frame.isConnected) return
          started = true
          clearTimeout(fallback)
          flip.on('changeState', ({ data }) => {
            if (data === 'flipping') {
              container.dataset.flipping = ''
              sound.current?.()
            }
            if (data === 'read' && 'flipping' in container.dataset) {
              // Give StPageFlip a paint with the previous sheet fully laid down.
              revealFrame = requestAnimationFrame(finish)
            }
          })
          if (back && spread) flip.flipPrev('top')
          else flip.flipNext('top')
          timeout = window.setTimeout(finish, 1250)
        })
        flip.loadFromHTML(Array.from(book.children))
      }
      doc.head.append(script)
    }, { once: true })

    frame.src = 'about:blank'
    container.append(frame)
    fallback = window.setTimeout(() => {
      if (started) return
      frame.remove()
      sound.current?.()
      finish()
    }, 450)
    return () => {
      clearTimeout(fallback)
      clearTimeout(timeout)
      cancelAnimationFrame(revealFrame)
      frame.remove()
      container.style.display = ''
      delete container.dataset.flipping
    }
  }, [direction, spread])

  return <div ref={layer} aria-hidden="true" className={`reflection-turn-layer reflection-turn-layer-${direction}`}>
    <div ref={snapshot} className="reflection-turn-snapshot">{children}</div>
  </div>
}
