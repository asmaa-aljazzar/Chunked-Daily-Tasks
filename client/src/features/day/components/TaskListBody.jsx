import { useLayoutEffect, useRef, useState } from 'react'
import Pagination from '../../../components/ui/Pagination'
import TaskListSkeleton from './TaskListSkeleton'
import './TaskListBody.css'

export default function TaskListBody({ children, controls, label, loading, scrollable = false, highlightNext = false, revealTaskId }) {
  const scrollRef = useRef(null)
  const contentRef = useRef(null)
  const lastRevealed = useRef(null)
  const [hasMoreBelow, setHasMoreBelow] = useState(false)

  useLayoutEffect(() => {
    if (!scrollable || loading) return
    const viewport = scrollRef.current
    function updateFade() {
      setHasMoreBelow(viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 1)
    }
    const observer = new ResizeObserver(updateFade)
    observer.observe(viewport)
    observer.observe(contentRef.current)
    viewport.addEventListener('scroll', updateFade, { passive: true })
    updateFade()
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', updateFade)
    }
  }, [scrollable, loading, controls.page])

  useLayoutEffect(() => {
    if (!scrollable || loading || revealTaskId == null || lastRevealed.current === revealTaskId) return
    const viewport = scrollRef.current
    const row = Array.from(viewport?.querySelectorAll('[data-task-id]') ?? []).find(node => node.dataset.taskId === String(revealTaskId))
    if (!row) return
    const box = row.getBoundingClientRect()
    const visible = viewport.getBoundingClientRect()
    if (box.bottom > visible.bottom) viewport.scrollTop += box.bottom - visible.bottom
    else if (box.top < visible.top) viewport.scrollTop -= visible.top - box.top
    lastRevealed.current = revealTaskId
  }, [revealTaskId, controls.page, scrollable, loading])

  function changePage(page) {
    controls.onPageChange(page)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  return <>
    <div className="task-list-viewport relative shrink-0">
      <div ref={scrollRef} tabIndex={scrollable ? 0 : undefined} role="region" aria-label={label}
        className={`${scrollable ? 'overflow-x-hidden overflow-y-auto overscroll-y-auto' : 'overflow-hidden'}`}>
        <div ref={contentRef}>{loading ? <TaskListSkeleton rows={Math.min(5, controls.totalItems || 3)} /> : children}</div>
      </div>
      {scrollable && !loading && hasMoreBelow && <div aria-hidden="true" className="task-list-fade pointer-events-none absolute bottom-0 start-0 end-2 z-10 h-2" />}
    </div>
    {!loading && controls.totalPages > 1 && <div className="shrink-0 pt-2"><Pagination {...controls} onPageChange={changePage} label={label} highlightNext={highlightNext} /></div>}
  </>

}
