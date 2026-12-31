import { paginationState } from '../ui/paginationState'

const buttonClass =
  'rounded-lg border border-[var(--admin-line)] px-3 py-2 disabled:opacity-40'

export default function AdminPagination({ label, page, lastPage, onPageChange, disabled = false, loading = false }) {
  const { current, lastPage: totalPages, previous, next } = paginationState(page, lastPage, disabled)
  return (
    <nav aria-label={label} className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
      <button
        type="button"
        disabled={previous === null}
        onClick={() => onPageChange(previous)}
        className={buttonClass + ' justify-self-start'}
      >
        Previous
      </button>

      <span aria-live="polite">
        {loading ? 'Loading…' : 'Page ' + current + ' of ' + totalPages}
      </span>

      <button
        type="button"
        disabled={next === null}
        onClick={() => onPageChange(next)}
        className={buttonClass + ' justify-self-end'}
      >
        Next
      </button>
    </nav>
  )
}
