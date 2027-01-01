export function reorderWatchQueue(state, from, to) {
  const items = state?.items || []
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return state
  const order = [...items]
  order.splice(to, 0, order.splice(from, 1)[0])
  const current = state.index || 0
  const index = from === current ? to : from < current && to >= current ? current - 1 : from > current && to <= current ? current + 1 : current
  return {...state,items:order,index}
}
