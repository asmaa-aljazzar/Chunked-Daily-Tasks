export function paginationState(page, totalPages, disabled = false) {
  const lastPage = Math.max(1, totalPages)
  const current = Math.max(1, Math.min(page, lastPage))
  return {
    current,
    lastPage,
    previous: !disabled && current > 1 ? current - 1 : null,
    next: !disabled && current < lastPage ? current + 1 : null,
  }
}
