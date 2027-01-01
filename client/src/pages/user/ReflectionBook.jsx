import DecorationSymbol from '../../features/decorations/DecorationSymbol'
import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import Icon from '../../components/ui/Icon'
import DropdownMenu from '../../components/ui/DropdownMenu'
import ReflectionDictation from '../../features/habits/ReflectionDictation'
import ReflectionWriting, { ReflectionInk } from './ReflectionWriting'
import ReflectionPageTurn from './ReflectionPageTurn'
import { replaceWriting } from './reflectionInk'
import { paperStyle, imageSizes, spreadLabel } from './reflectionJournal'

export default function ReflectionBook({ spread, rightPage, turn, paper, canSwitchFromBlankPaper, switchFromBlankPaper, continueWriting, notebook, cursor, locked, activeText, setDictating, appendText, lastWritingField: lastWritingFieldRef, setSelectedInk, playWriting, typingStyle, edit, setActiveBlock, changeBlock, activeBlock, dictating, canCreateRightPage, visibleFacingPage, facingId, openPage, facingPage, date, location, previousDraftPage, canCreateNextPage, dayPageCount, setTurn, setSpread, playSound }) {
  const {t:uiT} = useUiI18n()

  return <div className={`reflection-book ${spread ? 'reflection-book-spread' : ''} ${rightPage ? 'reflection-editing-right' : ''}`}>
            <div key={`editor-${turn.key}`} ref={paper}
              data-can-edit={canSwitchFromBlankPaper}
              onClick={(event) => {
                if (spread) switchFromBlankPaper(event)
                else if (event.target === event.currentTarget) continueWriting()
              }}
              className="reflection-paper" data-font={notebook.font} data-cursor={cursor}
              style={paperStyle(notebook)}>
              <div className="reflection-mic"><ReflectionDictation disabled={locked || !activeText}
                onRecordingChange={setDictating} onTranscript={appendText} /></div>
              <ReflectionWriting title cursor={cursor} block={{ text: notebook.title, ink_ranges: notebook.title_ink }}
                onFocus={(field) => { lastWritingFieldRef.current = field; setSelectedInk(null) }} onWriting={() => playWriting?.(typingStyle.font ?? notebook.font)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing || locked) return
                  event.preventDefault()
                  const firstParagraph = paper.current?.querySelector('textarea[data-block-index]')
                  if (firstParagraph) firstParagraph.focus()
                  else continueWriting()
                }}
                onSelection={({ start, end }) => setSelectedInk(end > start ? { index: 'title', start, end } : null)}
                onChange={(text, selection) => edit((page) => ({
                  title: text, title_ink: replaceWriting({ text: page.title, ink_ranges: page.title_ink }, text, selection, typingStyle).ink_ranges,
                }))} maxLength={120} aria-label={uiT("Page title")} placeholder={uiT("Untitled page")} readOnly={locked} />
              {notebook.content.map((block, i) => block.type === 'text' ? (
                <ReflectionWriting key={i} data-block-index={i} aria-label={uiT("Paragraph {value1}", {value1: i + 1})} placeholder={i === 0 ? uiT("Start writing…") : uiT("Continue writing…")}
                  block={block} cursor={cursor} maxLength={6000} readOnly={locked}
                  onFocus={(field) => { lastWritingFieldRef.current = field; setActiveBlock(i) }}
                  onSelection={({ start, end }) => setSelectedInk(end > start ? { index: i, start, end } : null)}
                  onWriting={() => playWriting?.(typingStyle.font ?? notebook.font)}
                  onChange={(text, selection) => changeBlock(i, (current) => replaceWriting(current, text, selection, typingStyle))}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || event.nativeEvent.isComposing || locked) return
                    if (event.ctrlKey || event.metaKey) {
                      event.preventDefault()
                      continueWriting(true)
                      return
                    }
                    if (event.shiftKey) return
                    const field = event.currentTarget
                    const { selectionStart: start, selectionEnd: end } = field
                    const lineStart = start ? block.text.lastIndexOf('\n', start - 1) + 1 : 0
                    const line = block.text.slice(lineStart, start)
                    const marker = line.match(/^(• |(\d+)\. )/)
                    if (!marker) return
                    event.preventDefault()
                    const empty = line === marker[0] && start === end && (!block.text[start] || block.text[start] === '\n')
                    const from = empty ? lineStart : start
                    const next = empty ? '' : marker[2] ? `\n${Number(marker[2]) + 1}. ` : '\n• '
                    if (block.text.length + next.length - (end - from) > 6000) return
                    changeBlock(i, (current) => replaceWriting(current, current.text.slice(0, from) + next + current.text.slice(end), { start: from, end }, typingStyle))
                    requestAnimationFrame(() => field.setSelectionRange(from + next.length, from + next.length))
                  }} />
              ) : block.type === 'decoration' ? <div key={i} className="reflection-decoration-sticker" data-image-size={block.size ?? 'small'}>
                <DecorationSymbol value={block.symbol} animated={false} />
                <DropdownMenu label={uiT("Decoration icon options")} portal trigger={<Icon name="more" size={18}/>} items={Object.entries(imageSizes).map(([size,label])=>({label:uiT(label), disabled:locked || size===(block.size??'small'), onSelect:()=>changeBlock(i,()=>({size}))}))}/>
                <button type="button" disabled={locked} aria-label={uiT("Remove decoration icon")} onClick={() => {
                  setSelectedInk(null)
                  if(activeBlock > i) setActiveBlock(activeBlock - 1)
                  edit(current => ({content:current.content.filter((_,j)=>i!==j)}))
                }}><Icon name="trash" size={16}/></button>
              </div> : <figure key={i} data-image-size={block.size ?? 'medium'}>
                <img src={block.src} alt={block.alt} />
                <figcaption>
                  <DropdownMenu label={uiT("Image options")} portal trigger={<Icon name="more" size={18} />}
                    items={Object.entries(imageSizes).map(([size, label]) => ({
                      label: size === (block.size ?? 'medium') ? label + ' (current)' : label,
                      disabled: locked || size === (block.size ?? 'medium'),
                      onSelect: () => changeBlock(i, () => ({ size })),
                    }))} />
                  <input value={block.alt} aria-label={uiT("Image description")} placeholder={uiT("Image description")} maxLength={120} readOnly={locked}
                    onChange={(event) => changeBlock(i, () => ({ alt: event.target.value }))} />
                  <button type="button" disabled={locked} onClick={() => {
                    setSelectedInk(null)
                    if (activeBlock > i) setActiveBlock(activeBlock - 1)
                    edit((current) => ({ content: current.content.filter((_, j) => i !== j) }))
                  }}>{uiT("Remove image")}</button>
                </figcaption>
              </figure>)}
              {notebook.content.at(-1)?.type !== 'text' && <button type="button" className="reflection-continue" disabled={locked || dictating}
                onClick={() => continueWriting()}>{uiT("Continue writing")}</button>}

            </div>
            {spread && <div className="reflection-paper reflection-facing"
              data-can-edit={canSwitchFromBlankPaper || canCreateRightPage}
              onClick={switchFromBlankPaper}
              data-font={visibleFacingPage?.font}
              style={paperStyle(visibleFacingPage)}>
              {!facingId && !rightPage && <button type="button" disabled={locked || dictating} onClick={() => openPage(null, 'forward', true)}>{uiT("Write on this page")}</button>}
              {visibleFacingPage && <>
                <button type="button" className="reflection-facing-title" onClick={() => openPage(facingId, '', !rightPage)} disabled={locked || dictating}
                  aria-label={uiT("Edit facing page: {value1}", {value1: facingPage.title || 'Untitled page'})}><ReflectionInk text={facingPage.title || 'Untitled page'} ranges={facingPage.title_ink} /></button>
                {facingPage.content.map((block, i) => block.type === 'text' ?
                  <button type="button" key={i} className={block.bold ? 'reflection-facing-paragraph reflection-bold' : 'reflection-facing-paragraph'} disabled={locked || dictating} onClick={() => openPage(facingId, '', !rightPage, false, date, i)}><ReflectionInk text={block.text || 'Start writing…'} ranges={block.ink_ranges} underline={block.underline} /></button> :
                  block.type === 'decoration' ? <div key={i} className="reflection-decoration-sticker" data-image-size={block.size ?? 'small'}><DecorationSymbol value={block.symbol}/></div> : <figure key={i} data-image-size={block.size ?? 'medium'}><img src={block.src} alt={block.alt} /></figure>)}
              </>}
            </div>}
                <nav className="reflection-book-arrows" aria-label={uiT("Notebook pages")}>
                  <button type="button" className="reflection-book-prev" aria-label={uiT("Previous page")} title={uiT("Previous page")}
                    disabled={locked || dictating || !(notebook.id ? location.previous && (!rightPage || location.position > 2) : previousDraftPage)}
                    onClick={() => notebook.id ? openPage(location.previous, 'back', false, rightPage) : openPage('previous-draft', 'back')}>
                    <Icon name="left" size={18} strokeWidth={3} />
                  </button>
                  <button type="button" className="reflection-book-next" aria-label={uiT("Next page")} title={uiT("Next page")}
                    disabled={locked || dictating || (!canCreateRightPage && !canCreateNextPage && (!notebook.id || !location?.next || (spread && !rightPage && location.position + 1 >= location.total)))}
                    onClick={() => {
                      const hasNext = location?.next && (!spread || rightPage || location.position + 1 < location.total)
                      if (hasNext) openPage(location.next, 'forward', false, spread && !rightPage)
                      else if (canCreateRightPage) openPage(null, 'forward', true)
                      else if (canCreateNextPage) openPage(null, 'forward', false)
                    }}>
                    <Icon name="right" size={18} strokeWidth={3} />
                  </button>
                </nav>
              <div className="reflection-folio">
                <span aria-live="polite">{notebook.id
                  ? (spread ? spreadLabel(location) : uiT("Page {value1} / {value2}", {value1: location.position, value2: location.total}))
                  : rightPage
                    ? uiT("Pages {value1}–{value2} · Right page is a draft", {value1: dayPageCount, value2: dayPageCount + 1})
                    : uiT("Page {value1} · Draft", {value1: dayPageCount + 1})}</span>
                <button type="button" className="reflection-spread-toggle" aria-pressed={spread} onClick={() => {
                  setTurn((value) => ({ ...value, direction: '' }))
                  setSpread((value) => !value)
                }}>
                  {spread ? uiT("Two-page view") : uiT("One-page view")}
                </button>
              </div>
            {turn.direction && turn.pages?.length === (spread ? 2 : 1) && <ReflectionPageTurn key={`flip-${turn.key}`} direction={turn.direction} spread={spread} onTurn={() => playSound?.('page-turn')}>
              {[...turn.pages, ...(spread
                ? rightPage ? [visibleFacingPage, notebook] : [notebook, visibleFacingPage]
                : [notebook])].map((page, index) => <div key={index} className="reflection-paper reflection-turn-sheet"
                data-page-key={page?.id ?? page?.draft_key}
                data-font={page?.font}
                style={paperStyle(page)}>
                {page?.title && <div className="reflection-title"><ReflectionInk text={page.title} ranges={page.title_ink} /></div>}
                {page?.content.map((block, index) => block.type === 'text' ?
                  <div key={index} className={block.bold ? 'reflection-bold' : undefined}><ReflectionInk text={block.text} ranges={block.ink_ranges} underline={block.underline} /></div> :
                  block.type === 'decoration' ? <div key={index} className="reflection-decoration-sticker" data-image-size={block.size ?? 'small'}><DecorationSymbol value={block.symbol}/></div> : <figure key={index} data-image-size={block.size ?? 'medium'}><img src={block.src} alt="" /></figure>)}
              </div>)}
            </ReflectionPageTurn>}
          </div>
}
