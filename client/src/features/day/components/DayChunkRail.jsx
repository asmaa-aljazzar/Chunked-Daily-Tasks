import './DayChunkRail.css'

export default function DayChunkRail({ collapsed, navPosition, children }) {
  return <div data-day-chunk-rail data-collapsed={collapsed} data-horizontal={navPosition === 'top' || navPosition === 'bottom'} className="min-w-0 lg:col-start-2 lg:row-start-1 lg:self-stretch">
    <aside className="day-chunk-rail-panel min-w-0">{children}</aside>
  </div>
}
