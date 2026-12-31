import UpgradeButton from '../../features/billing/UpgradeButton'
import { useI18n } from '../../features/locale/useI18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { useBlocker, useOutletContext, useSearchParams } from 'react-router'
import { setAiUsage } from '../../store/slices/aiUsageSlice.js'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import SproutMascot from '../../components/user/SproutMascot'
import CollapsedSidebarStreak from '../../components/user/CollapsedSidebarStreak'
import HabitCoachingDialog from '../../features/habits/HabitCoachingDialog'
import ReflectionCalendar from './ReflectionCalendar'
import { formatSelection, replaceWriting } from './reflectionInk'
import api from '../../api'
import ReflectionToolbar from './ReflectionToolbar'
import ReflectionBook from './ReflectionBook'
import ReflectionSavedDays from './ReflectionSavedDays'
import { ToolMenu, PageButtons } from './ReflectionMenus'
import { cursors, draft, formatDate, errorMessage, containsContent, textBlock } from './reflectionJournal'
import './reflections.css'

const endpoint = '/api/reflections'
export default function Reflections() {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  const dispatch = useDispatch()
  const [searchParams] = useSearchParams()
  const openToday = searchParams.get('today') === '1'
  const { playSound, playWriting } = useOutletContext() ?? {}
  const [cursor, setCursor] = useState(() => {
    try {
      const saved = localStorage.getItem('chunked:reflection-caret')
      return Object.hasOwn(cursors, saved) ? saved : 'default'
    } catch { return 'default' }
  })
  useEffect(() => {
    try { localStorage.setItem('chunked:reflection-caret', cursor) } catch { /* Keep the current choice in memory. */ }
  }, [cursor])
  const [selectedInk, setSelectedInk] = useState(null)
  const [typingStyle, setTypingStyle] = useState({})
  const lastWritingField = useRef(null)
  const textSettings = useRef(null)
  const [swatch, setSwatch] = useState('#3b6959')
  const [editingRight, setEditingRight] = useState(false)
  const lastWrittenPage = useRef(null)
  const suggestedPages = useRef(new Set())
  const initialized = useRef(false)
  const [index, setIndex] = useState(null)
  const [dayListPage, setDayListPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [historyExpanded, setHistoryExpanded] = useState(true)
  const [calendarSurface, setCalendarSurface] = useState(null)
  const [spread, setSpread] = useState(false)
  const [facingPage, setFacingPage] = useState(null)
  const pageRequests = useRef(new Map())
  const savedPanel = useRef(null)
  const paper = useRef(null)
  const [day, setDay] = useState(null)
  const [dayPage, setDayPage] = useState(1)
  const [cards, setCards] = useState(null)
  const [dayError, setDayError] = useState('')
  const [notebook, setNotebook] = useState(() => draft('ask'))
  const latestNotebook = useRef(notebook)
  const revision = useRef(0)
  const savedRevision = useRef(0)
  const saveRequest = useRef(null)
  const [location, setLocation] = useState(null)
  const [activeBlock, setActiveBlock] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [turn, setTurn] = useState({ key: 0, direction: '' })
  const [busy, setBusy] = useState('')
  const [saveStatus, setSaveStatus] = useState('')
  const [energyFeedback, setEnergyFeedback] = useState(null)
  const [error, setError] = useState('')
  const [indexError, setIndexError] = useState('')
  const [dictating, setDictating] = useState(false)
  const mode = index?.mode ?? 'ask'
  const date = notebook.written_on ?? index?.today
  const dayPageCount = location?.total ?? Number(index?.days.data.find((entry) => entry.written_on === date)?.page_count ?? 0)
  const previousDraftPage = location?.returnTo ?? (date === index?.today ? index?.latest_today : null)
  const locked = Boolean(busy) || !index
  const activeText = notebook.content[activeBlock]?.type === 'text'
  const hasContent = containsContent(notebook)
  const needsSave = dirty && (hasContent || Boolean(notebook.id))
  const rightPage = spread && (notebook.id ? location?.position % 2 === 0 : editingRight)
  const adjacentId = rightPage ? location?.previous : location?.next
  const facingId = adjacentId && String(adjacentId) !== String(notebook.id) ? adjacentId : null
  const visibleFacingPage = facingId && String(facingPage?.id) === String(facingId) && facingPage.written_on === date
    ? facingPage
    : null
  const canSwitchFromBlankPaper = spread && !locked && !dictating && Boolean(visibleFacingPage)
  const canCreateRightPage = spread && !rightPage && !facingId && !locked && !dictating
  const canCreateNextPage = !locked && !dictating && Boolean(notebook.id) && !location?.next
  const hasWriting = notebook.content.some((block) => block.text?.trim())
  const blocker = useBlocker(({ currentLocation, nextLocation }) => needsSave && currentLocation.pathname !== nextLocation.pathname)

  const loadPage = useCallback((id) => {
    const cache = pageRequests.current
    if (!cache.has(id)) {
      if (cache.size >= 8) cache.delete(cache.keys().next().value)
      const request = api.get(`${endpoint}/pages/${id}`, { timeout: 12000 }).then(({ data }) => data)
      cache.set(id, request)
      request.catch(() => { if (cache.get(id) === request) cache.delete(id) })
    }
    return cache.get(id)
  }, [])

  useEffect(() => {
    let active = true
    const next = facingId
    if (location?.previous) loadPage(location.previous).catch(() => {})
    if (next) loadPage(next).then((data) => { if (active) setFacingPage(data.page) }).catch(() => {})
    return () => { active = false }
  }, [location, loadPage, facingId])

  useEffect(() => {
    const controller = new AbortController()
    api.get(endpoint, { params: { page: dayListPage }, signal: controller.signal, timeout: 10000 }).then(async ({ data }) => {
      if (controller.signal.aborted) return
      if (!initialized.current) {
        let savedPage = null
        if (openToday && data.latest_today) {
          try {
            const result = await loadPage(data.latest_today)
            if (controller.signal.aborted) return
            if (result.page?.written_on === data.today) savedPage = result
          } catch (failure) {
            if (controller.signal.aborted) return
            setError(errorMessage(failure, 'Could not load today’s reflection.'))
          }
        }
        initialized.current = true
        latestNotebook.current = savedPage?.page ?? draft(data.mode, data.today)
        setNotebook(latestNotebook.current)
        if (savedPage) {
          setLocation(savedPage)
          setSaveStatus('saved')
          setActiveBlock(Math.max(0, savedPage.page.content.findIndex((block) => block.type === 'text')))
        } else requestAnimationFrame(() => paper.current?.querySelector('textarea[aria-label="Page title"]')?.focus({ preventScroll: true }))
      }
      setIndex(data)
      setIndexError('')
    }).catch((failure) => {
      if (!controller.signal.aborted) setIndexError(errorMessage(failure, 'Could not load saved days.'))
    })
    return () => controller.abort()
  }, [dayListPage, reload, openToday, loadPage])

  useEffect(() => {
    if (!day) return
    const controller = new AbortController()
    api.get(`${endpoint}/days/${day}`, { params: { page: dayPage }, signal: controller.signal, timeout: 10000 }).then(({ data }) => setCards(data))
      .catch((failure) => { if (!controller.signal.aborted) setDayError(errorMessage(failure, 'Could not load these pages.')) })
    return () => controller.abort()
  }, [day, dayPage, reload])

  function edit(change) {
    const current = latestNotebook.current
    latestNotebook.current = { ...current, ...(typeof change === 'function' ? change(current) : change) }
    revision.current += 1
    setNotebook(latestNotebook.current)
    setDirty(true)
    setSaveStatus((status) => status === 'saving' ? status : '')
  }

  function changeBlock(blockIndex, change) {
    edit((current) => ({ content: current.content.map((block, i) => i === blockIndex ? { ...block, ...change(block) } : block) }))
  }

  function appendText(value) {
    if (!activeText) return
    changeBlock(activeBlock, (block) => replaceWriting(block, `${block.text}${block.text && !/\s$/.test(block.text) ? ' ' : ''}${value}`.slice(0, 6000), null, typingStyle))
  }

  function styleSelection(name, value) {
    if (!selectedInk) {
      setTypingStyle((style) => ({ ...style, [name]: value }))
      if (textSettings.current?.matches(':popover-open')) textSettings.current.hidePopover()
      requestAnimationFrame(() => {
        const field = lastWritingField.current
        if (field?.isConnected) field.focus({ preventScroll: true })
        else paper.current?.querySelector('textarea[aria-label="Page title"]')?.focus({ preventScroll: true })
      })
      return
    }
    const { index, start, end } = selectedInk
    if (index === 'title') {
      edit((page) => ({ title_ink: formatSelection(page.title, page.title_ink, start, end, name, value) }))
    } else {
      changeBlock(index, (block) => ({ ink_ranges: formatSelection(block.text, block.ink_ranges, start, end, name, value) }))
    }
  }

  function colorSelection(color) {
    styleSelection('color', color)
    if (color) setSwatch(color)
  }

  function selectionStyle(name, fallback) {
    if (!selectedInk) return typingStyle[name] ?? fallback
    const { index, start } = selectedInk
    const block = notebook.content[index]
    const ranges = index === 'title' ? notebook.title_ink : block?.ink_ranges
    const base = name === 'bold' || name === 'underline' ? block?.[name] ?? fallback : fallback
    return ranges?.find((range) => range.start <= start && start < range.end)?.[name] ?? base
  }

  function addBlock(block) {
    if (notebook.content.length >= 35) return
    edit((current) => ({ content: [...current.content, block] }))
    if (block.type === 'text') setActiveBlock(notebook.content.length)
  }

  function insertListMarker(numbered) {
    const field = lastWritingField.current
    const fromParagraph = field?.dataset.blockIndex !== undefined
    const index = fromParagraph ? Number(field.dataset.blockIndex) : activeBlock
    const block = notebook.content[index]
    if (block?.type !== 'text') return
    const caret = fromParagraph ? field.selectionStart : block.text.length
    const start = caret ? block.text.lastIndexOf('\n', caret - 1) + 1 : 0
    const marker = numbered ? '1. ' : '• '
    const end = start + (block.text.slice(start).match(/^(• |\d+\. )/)?.[0].length ?? 0)
    if (block.text.length + marker.length - (end - start) > 6000) return
    changeBlock(index, (current) => replaceWriting(current, current.text.slice(0, start) + marker + current.text.slice(end),
      { start, end }, typingStyle))
    requestAnimationFrame(() => {
      const paragraph = paper.current?.querySelector(`textarea[data-block-index="${index}"]`)
      paragraph?.focus()
      const nextCaret = Math.max(caret, end) - (end - start) + marker.length
      paragraph?.setSelectionRange(nextCaret, nextCaret)
    })
  }

  async function addImage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      setError('Choose a PNG, JPEG, or WebP image up to 1 MB.')
      return
    }
    setBusy('image')
    setError('')
    const reader = new FileReader()
    reader.onload = () => {
      addBlock({ type: 'image', src: reader.result, alt: '', size: 'medium' })
      setBusy('')
      save(true).catch(() => {})
    }
    reader.onerror = () => { setError('Could not read this image.'); setBusy('') }
    reader.readAsDataURL(file)
  }

  function continueWriting(newParagraph = false) {
    if (locked || dictating) return
    const focusLastField = () => {
      const field = Array.from(paper.current?.querySelectorAll('textarea[data-block-index]') ?? []).at(-1)
      field?.focus()
      field?.setSelectionRange(field.value.length, field.value.length)
    }
    if (newParagraph || notebook.content.at(-1)?.type !== 'text') {
      if (notebook.content.length >= 35) return
      addBlock(textBlock())
      requestAnimationFrame(focusLastField)
    } else {
      focusLastField()
    }
  }

  const save = useCallback(async (flush = false) => {
    let result
    do {
      if (!saveRequest.current) {
        const page = latestNotebook.current
        if (revision.current === savedRevision.current || (!page.id && !containsContent(page))) break
        const savingRevision = revision.current
        const { id, title, title_ink, font, font_size, ink, ai_allowed, content } = page
        const body = { title, title_ink: title_ink ?? [], font, font_size, ink, ai_allowed, content, ...(id ? {} : { draft_key: page.draft_key, written_on: page.written_on }) }
        // Small writes can finish after a browser tab starts unloading.
        const keepalive = new Blob([JSON.stringify(body)]).size < 60 * 1024
        setSaveStatus('saving')
        saveRequest.current = api.request({
          method: id ? 'put' : 'post', url: id ? `${endpoint}/pages/${id}` : `${endpoint}/pages`,
          data: body, timeout: 15000,
          ...(keepalive ? { adapter: 'fetch', fetchOptions: { keepalive: true } } : {}),
        }).then(({ data }) => {
          lastWrittenPage.current = data.page.id
          const isCurrent = savingRevision === revision.current
          latestNotebook.current = isCurrent ? data.page : {
            ...latestNotebook.current, id: data.page.id, written_on: data.page.written_on,
          }
          savedRevision.current = savingRevision
          if (!id) pageRequests.current.clear()
          pageRequests.current.set(data.page.id, Promise.resolve(data))
          setNotebook(latestNotebook.current)
          setLocation(data)
          setDirty(!isCurrent)
          setSaveStatus(isCurrent ? 'saved' : '')
          if (!id) setReload((value) => value + 1)
          return data
        }).catch((failure) => {
          setSaveStatus('failed')
          throw failure
        }).finally(() => { saveRequest.current = null })
      }
      result = await saveRequest.current
    } while (flush)
    return result
  }, [setReload])

  useEffect(() => {
    if (!needsSave || busy || saveStatus === 'failed' || saveStatus === 'saving') return
    const timer = window.setTimeout(() => { save().catch(() => {}) }, 1000)
    return () => window.clearTimeout(timer)
  }, [notebook, needsSave, busy, saveStatus, save])

  useEffect(() => {
    if (!needsSave) return
    const beforeUnload = (event) => {
      save(true).catch(() => {})
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [needsSave, save])

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    save(true).then(blocker.proceed).catch(blocker.reset)
  }, [blocker, save])

  async function openPage(id, direction = 'forward', right = false, skipFacing = false, draftDate = date, focusParagraph = null, animateWithinSpread = false) {
    if (locked || dictating) return
    setBusy('turn')
    setError('')
    try {
      const current = await save(true) ?? location
      const oldEditor = latestNotebook.current
      const previousPages = !spread ? [oldEditor] : rightPage ? [visibleFacingPage, oldEditor] : [oldEditor, visibleFacingPage]
      if (id === 'previous-draft') id = current?.returnTo ?? current?.previous ?? previousDraftPage
      let result = id ? await loadPage(id) : null
      if (skipFacing && result) {
        const adjacent = direction === 'back' ? result.previous : result.next
        if (!adjacent) return
        result = await loadPage(adjacent)
      }
      latestNotebook.current = result?.page ?? draft(mode, draftDate)
      savedRevision.current = revision.current
      setNotebook(latestNotebook.current)
      const previousId = oldEditor.id ?? previousDraftPage
      setLocation(result ?? { previous: right ? previousId : null, returnTo: draftDate === date ? previousId : null, total: draftDate === date ? current?.total ?? dayPageCount : 0 })
      if (!result && right && oldEditor.id) setFacingPage(oldEditor)
      setActiveBlock(Math.max(0, result?.page.content.findIndex((block) => block.type === 'text') ?? 0))
      setDirty(false)
      setSaveStatus(result ? 'saved' : '')
      setDay(null)
      setEditingRight(right)
      setSelectedInk(null)
      setTypingStyle({})
      const savedCount = current?.total ?? dayPageCount
      const oldPosition = current?.position ?? savedCount + 1
      const newPosition = result?.position ?? savedCount + 1
      const sameSpread = spread && oldEditor.written_on === latestNotebook.current.written_on
        && Math.floor((oldPosition - 1) / 2) === Math.floor((newPosition - 1) / 2)
      const flipDirection = sameSpread && !animateWithinSpread ? '' : direction
      if (flipDirection && matchMedia('(prefers-reduced-motion: reduce)').matches) playSound?.('page-turn')
      setTurn((value) => ({ key: value.key + 1, direction: flipDirection, pages: previousPages }))
      requestAnimationFrame(() => {
        const editor = paper.current
        const field = focusParagraph === null
          ? (result && editor?.querySelector('textarea[data-block-index]')) || editor?.querySelector('textarea[aria-label="Page title"]')
          : editor?.querySelector(`textarea[data-block-index="${focusParagraph}"]`)
        field?.focus({ preventScroll: true })
      })
    } catch (failure) {
      setError(errorMessage(failure, 'Could not turn the page. Your current page is still here.'))
    } finally {
      setBusy('')
    }
  }

  function switchFromBlankPaper(event) {
    if (event.target !== event.currentTarget) return
    if (canSwitchFromBlankPaper) openPage(visibleFacingPage.id, rightPage ? 'back' : 'forward', !rightPage, false, date, null, true)
    else if (event.currentTarget.classList.contains('reflection-facing') && canCreateRightPage) openPage(null, 'forward', true)
  }

  async function changeMode(value) {

    setBusy('mode')
    setError('')
    try {
      await api.patch(`${endpoint}/ai-mode`, { mode: value })
      setIndex((current) => ({ ...current, mode: value }))
    } catch (failure) {
      setError(errorMessage(failure, 'Could not save AI settings.'))
    } finally {
      setBusy('')
    }
  }

  useEffect(() => {
    if (!index?.automatic_energy || mode === 'private' || !notebook.id || date !== index.today ||
      lastWrittenPage.current !== notebook.id || !notebook.ai_allowed || !hasWriting || saveStatus !== 'saved' || suggestedPages.current.has(notebook.id)) return
    suggestedPages.current.add(notebook.id)
    api.post(`${endpoint}/energy-suggestion`, { automatic: true }).then(({ data }) => {
      if (data.usage) dispatch(setAiUsage(data.usage))
      if (data.energy !== 'unknown') setEnergyFeedback({ text: `Suggested energy: ${data.energy}.` })
    }).catch(() => {})
  }, [index, mode, notebook.id, notebook.ai_allowed, date, hasWriting, saveStatus, dispatch])
  async function chooseDay(value) {
    if (locked || dictating) return
    if (savedPanel.current?.matches(':popover-open')) savedPanel.current.hidePopover()
    setBusy('turn')
    try {
      await save(true)
    } catch {
      return
    } finally {
      setBusy('')
    }
    setCards(null)
    setDayError('')
    setDayPage(1)
    setDay(value)
  }

  const savedDays = <ReflectionSavedDays {...{ index, indexError, setReload, chooseDay, dayListPage, setDayListPage }} />

  function calendarButton(surface) {
    const open = calendarSurface === surface
    return <button type="button" className="reflection-calendar-toggle" aria-label={uiT("Filter saved days by calendar")}
        aria-expanded={open} aria-controls={`reflection-calendar-${surface}`}
        disabled={!index} onClick={() => {
          if (surface === 'desktop') setHistoryExpanded(true)
          setCalendarSurface(open ? null : surface)
        }}>
        <Icon name="calendar" size={17} />
      </button>
  }

  function historyContent(surface) {
    const open = calendarSurface === surface
    return <>
      <div id={`reflection-calendar-${surface}`} hidden={!open}>
        {open && index && <ReflectionCalendar initialMonth={(date ?? index.today).slice(0, 7)} onChoose={(value, saved) => {
          if (saved) chooseDay(value)
          else {
            if (savedPanel.current?.matches(':popover-open')) savedPanel.current.hidePopover()
            setCalendarSurface(null)
            openPage(null, '', false, false, value)
          }
        }} />}
      </div>
      {savedDays}
    </>
  }

  return <div className="reflections">
    <header className="reflection-heading">
      <div>
        <div className="reflection-title-line">
          <h1>{t("Reflections")}</h1>
          <div className="reflection-mascot-status">
            <SproutMascot />
            <div className="reflection-actions">
              <span className="reflection-save-status" role="status">
                {saveStatus === 'saving' ? uiT("Saving…") : saveStatus === 'saved' ? <><Icon name="check" size={14} />{" " + uiT("Saved")}</> : saveStatus === 'failed' ? uiT("Couldn’t save") : ''}
              </span>
              {saveStatus === 'failed' && <button type="button" disabled={locked} onClick={() => save(true).catch(() => {})}>{t("Retry")}</button>}
            </div>
          </div>
          <CollapsedSidebarStreak />
        </div>
        <div className="reflection-date-row">
          <p>{formatDate(date, language)}</p>
          {index && date !== index.today && <button type="button" disabled={locked || dictating}
            onClick={() => openPage(index.latest_today, '', false, false, index.today)}>{t("Back to today")}</button>}
        </div>
      </div>
          <div className="reflection-privacy">
            <ToolMenu label={uiT("AI access")} value={{ ask: 'Ask on each page', new: 'Allow on new pages', private: 'Keep reflections private' }[mode]}
              choices={{ ask: 'Ask on each page', new: 'Allow on new pages', private: 'Keep reflections private' }} disabled={locked} onChoose={changeMode} />
            <span className="reflection-help">
              <button type="button" aria-label={uiT("About reflection AI access")} aria-describedby="reflection-ai-help"><Icon name="info" size={17} /></button>
              <small id="reflection-ai-help">{uiT("Shared excerpts can inform AI advice.")}</small>
            </span>
          </div>
      <HabitCoachingDialog embedded energyAction={mode !== 'private' && <>{energyFeedback && <span role="status" className="reflection-energy-result">{energyFeedback.text}</span>}{index && !index.automatic_energy && <UpgradeButton feature="Automatic energy suggestions" />}</>} />
      <button type="button" className="reflection-drawer-trigger" popoverTarget="saved-reflection-days">{t("Saved days")}<Icon name="chevron-down" /></button>
      <div id="saved-reflection-days" ref={savedPanel} className="reflection-history reflection-history-popover" popover="auto"
        onToggle={(event) => { if (event.newState === 'closed') setCalendarSurface((current) => current === 'mobile' ? null : current) }}>
        <div className="reflection-history-header"><strong>{t("Saved days")}</strong>{calendarButton('mobile')}</div>
        {historyContent('mobile')}
      </div>
    </header>
    <div className={`reflection-writing-layout ${historyExpanded ? '' : 'min-[64.01rem]:grid-cols-[minmax(0,1fr)_3rem]!'}`}>
        <div className="reflection-notebook">
          <ReflectionToolbar {...{ locked, activeText, notebook, selectionStyle, styleSelection, colorSelection, swatch, insertListMarker, appendText, addImage, cursor, setCursor, mode, edit, textSettings }} />
          <ReflectionBook {...{ spread, rightPage, turn, paper, canSwitchFromBlankPaper, switchFromBlankPaper, continueWriting, notebook, cursor, locked, activeText, setDictating, appendText, lastWritingField, setSelectedInk, playWriting, typingStyle, edit, setActiveBlock, changeBlock, activeBlock, dictating, canCreateRightPage, visibleFacingPage, facingId, openPage, facingPage, date, location, previousDraftPage, canCreateNextPage, dayPageCount, setTurn, setSpread, playSound }} />
          {error && <p className="reflection-feedback" role="alert">{error}</p>}
        </div>
        <aside className="reflection-history reflection-history-sidebar">
          {!historyExpanded ? <button type="button" aria-label={uiT("Expand saved days")} aria-expanded="false" aria-controls="reflection-desktop-days" onClick={() => { setHistoryExpanded(true); setCalendarSurface('desktop') }} className="grid w-full place-items-center"><Icon name="calendar" size={18} /></button> :
          <div className="reflection-history-header">
            <strong>{t("Saved days")}</strong>
            {calendarButton('desktop')}
            <button type="button" className="reflection-history-heading" aria-label={historyExpanded ? uiT("Collapse saved days") : uiT("Expand saved days")}
              aria-expanded={historyExpanded} aria-controls="reflection-desktop-days"
              onClick={() => { setHistoryExpanded((value) => !value); if (historyExpanded) setCalendarSurface(null) }}>
              <Icon name="chevron-down" />
            </button>
          </div>}
          <div id="reflection-desktop-days" hidden={!historyExpanded}>{historyContent('desktop')}</div>
        </aside>
    </div>
    {day && <Modal key="reflection-day" title={formatDate(day, language)} className="max-w-2xl" onClose={() => { if (!busy) setDay(null) }}>
      {dayError && <p role="alert">{dayError} <button type="button" onClick={() => { setDayError(''); setReload((value) => value + 1) }}>{t("Retry")}</button></p>}
      {error && <p role="alert">{error}</p>}
      {!cards && !dayError && <p role="status">{uiT("Loading pages…")}</p>}
      <div className="reflection-card-grid">{cards?.data.map((page) => <button type="button" className="reflection-card" key={page.id} disabled={locked || dictating}
        aria-label={uiT("Edit {value1}", {value1: page.title || 'untitled page'})} onClick={() => openPage(page.id, '')}>
        <strong>{page.title || uiT("Untitled page")}</strong>{page.preview && <span>{page.preview}</span>}
      </button>)}</div>
      {(dayPage > 1 || cards?.next_page_url) && <PageButtons page={dayPage}
        previous={dayPage > 1 ? () => { setCards(null); setDayPage((value) => value - 1) } : undefined}
        next={cards?.next_page_url ? () => { setCards(null); setDayPage((value) => value + 1) } : undefined} disabled={locked} />}
      <button type="button" className="reflection-close" disabled={locked || dictating} onClick={() => openPage(null, '', false, false, day)}>{uiT("New page for this day")}</button>
      <button type="button" className="reflection-close" disabled={Boolean(busy)} onClick={() => setDay(null)}>{t("Close")}</button>
    </Modal>}
  </div>
}
