import CountUp from '../../components/ui/CountUp'
import {useI18n} from '../locale/useI18n'
import Icon from '../../components/ui/Icon'
import StreakFlame from '../../components/ui/StreakFlame'
import DropdownMenu from '../../components/ui/DropdownMenu'
import HabitSymbol from './HabitSymbol'
import { canLogHabitDate, habitColors, habitOccurs, habitProgress } from './habitTracking'

const asDate = (date) => new Date(`${date}T00:00:00Z`)

export default function HabitTrackerGrid({ habits, dates, period, today, checkIns, busy, onLog, onEdit, onDelete, onFreeze, freezeChoices, onMarkDone, reorder, selectedIds, onSelect }) {
  const {t:uiT} = useI18n()

  const {language,t}=useI18n()
  const locale=language==='ar'?'ar-JO-u-ca-gregory':'en'
  const weekdayLabel=new Intl.DateTimeFormat(locale,{weekday:'narrow',timeZone:'UTC'})
  const dateLabel=new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'})
  return <div className="habit-grid-scroll overflow-x-auto pb-4" role="region" aria-label={uiT("Habit tracker")} tabIndex={0}>
    <table className="habit-grid w-full text-xs">
      <thead>
        <tr>
          <th scope="col" className="habit-grid-label text-start text-muted">{t('Habit')}</th>
          {dates.map((date) => <th scope="col" key={date} className="text-center font-medium" aria-label={dateLabel.format(asDate(date))}>
            <span className="block text-[10px] text-muted">{weekdayLabel.format(asDate(date))}</span>
            <span className={`mx-auto mt-1 grid size-6 place-items-center rounded-full ${date === today ? 'bg-[var(--primary)] text-[var(--theme-on-primary)]' : ''}`}
              aria-current={date === today ? 'date' : undefined}>{Number(date.slice(-2))}</span>
          </th>)}
          <th scope="col" className="px-2 text-muted" title={uiT("Scheduled days to complete in this period")}>{t('Goal')}</th>
          <th scope="col" className="px-2 text-muted" title={uiT("Scheduled days completed in this period")}>{t('Achieved')}</th>
        </tr>
      </thead>
      <tbody>
        {habits.map((habit) => {
          const pending = checkIns[habit.id]
          const frozenToday = habit.frozen_days?.includes(today)
          const rowBusy = busy || Boolean(pending)
          const achieved = dates.filter((date) => {
            const { amount, target } = habitProgress(habit, date, pending)
            return amount >= target
          }).length
          const goal = (period === 'week' ? habit.weekly_goal : habit.monthly_goal)
            ?? dates.filter((date) => habitOccurs(habit, date) || habitProgress(habit, date, pending).amount > 0).length
          let streak = habit.streak ?? 0
          if (pending?.date === today && habitOccurs(habit, today)) {
            const { amount, target } = habitProgress(habit, today)
            streak = Math.max(0, streak + Number(pending.amount >= target) - Number(amount >= target))
          }
          return <tr key={habit.id} {...reorder.row(habit.id)} style={habitColors(habit.color)} onContextMenu={(event) => {
            event.preventDefault()
            onDelete(habit)
          }}>
            <th scope="row" className="habit-grid-label text-start font-medium">
              <div className="flex items-start gap-1">
                {onSelect ? <input type="checkbox" aria-label={uiT("Select {value1}", {value1: habit.title})} checked={selectedIds.includes(habit.id)}
                  disabled={busy} onChange={(event) => onSelect(habit.id, event.target.checked)} className="mt-2 accent-[var(--primary)]" />
                  : reorder.enabled && <button {...reorder.handle(habit.id, habit.title)} className="list-reorder-handle">⋮⋮</button>}
                <DropdownMenu portal label={uiT("Actions for {value1}", {value1: habit.title})} triggerClassName="habit-grid-actions w-full rounded-lg p-1 hover:bg-[var(--theme-tint-strong)]" trigger={<span className="habit-grid-name flex min-w-0 items-center gap-2 text-start">
                  <HabitSymbol symbol={habit.symbol} title={habit.title} animated={habit.animated} />
                  <span className="min-w-0">
                    <span className="habit-grid-title block font-semibold" title={habit.title}>{habit.title}</span>
                    {(habit.daily_target !== 1 || habit.unit) && <span className="block truncate text-[10px] text-muted">{habit.daily_target} {habit.unit ?? uiT("times")}</span>}
                    <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted" title={uiT("Consecutive scheduled days checked in on time")}>
                      <StreakFlame size={15} /><CountUp value={streak} /> {t('streak')}
                    </span>
                  </span>
                  <Icon name="chevron-down" size={12} className="shrink-0 text-muted" />
                </span>} items={[
                  ...(freezeChoices.some(({ id }) => id === habit.id) ? [{ label: 'Freeze today', onSelect: () => onFreeze(String(habit.id)), disabled: rowBusy }] : []),
                  { label: 'Edit habit', onSelect: () => onEdit(habit), disabled: busy },
                  { label: 'Delete habit', icon: 'trash', danger: true, onSelect: () => onDelete(habit), disabled: busy },
                ]} />
              </div>
            </th>
            {dates.map((date) => {
              const { amount: progress, target, unit, completedWhileFrozen } = habitProgress(habit, date, pending)
              const scheduled = habitOccurs(habit, date) || progress > 0
              const editable = (canLogHabitDate(habit, date) || progress > 0) && date <= today
              const done = progress >= target
              const frozen = habit.frozen_days?.includes(date) && !done
              const gold = done && completedWhileFrozen
              const state = gold ? 'gold' : frozen ? 'frozen' : done ? 'done' : progress > 0 ? 'partial' : 'open'
              const cellContent = frozen ? <span aria-hidden="true">❄</span>
                : progress > target ? <span className="habit-cell-over" aria-hidden="true">+{Number((progress - target).toFixed(2))}</span>
                : done ? <Icon name="check" size={16} strokeWidth={2.2} /> : progress > 0 ? <span>{progress}</span> : null
              const label = `${habit.title}, ${dateLabel.format(asDate(date))}, ${progress} of ${target}${unit ? ` ${unit}` : ''}${gold ? ', completed while frozen' : frozen ? ', frozen' : ''}`
              const unavailable = date < habit.starts_on ? 'Before this habit started' : !scheduled ? 'Unscheduled day' : 'Future day'
              return <td key={date} className="habit-grid-day text-center">
                {date === today && frozenToday
                  ? <DropdownMenu portal label={uiT("{value1}. Open today's actions", {value1: label})}
                    triggerClassName={`habit-cell habit-cell-action habit-cell-action--${state}`}
                    trigger={cellContent || <span aria-hidden="true" className="size-2" />}
                    items={[
                      { label: done ? 'Undo completion' : 'Mark as done', icon: done ? 'undo' : 'check', disabled: rowBusy,
                        onSelect: () => onMarkDone(habit, done, true) },
                      { label: 'Undo freeze', disabled: rowBusy, onSelect: () => onFreeze(String(habit.id)) },
                    ]} />
                  : frozen && !editable
                  ? <span className="habit-cell" data-state="frozen" title={label} aria-label={label}>❄</span>
                  : editable
                  ? <button type="button" title={label} aria-label={label} aria-pressed={done} aria-disabled={busy || Boolean(pending) || undefined}
                    onClick={(event) => {
                      if (rowBusy) return
                      const origin = event.currentTarget.getBoundingClientRect()
                      if (date === today && target === 1 && !unit) onMarkDone(habit, done, false, origin)
                      else onLog(habit, date, origin)
                    }}
                    className="habit-cell"
                    data-today={date === today || undefined}
                    data-state={state}>
                    {cellContent}
                  </button>
                  : <span className="habit-cell" title={unavailable} data-today={scheduled && date === today || undefined} data-state={scheduled ? 'future' : 'off'}>
                    <span className="sr-only">{unavailable}</span>
                  </span>}
                {editable && !(date === today && frozenToday) && (date === today ? done || target !== 1 || Boolean(unit) : done && target === 1 && !unit) && <button type="button"
                  title={uiT("Log progress")} aria-label={uiT("Log progress for {value1}, {value2}", {value1: habit.title, value2: dateLabel.format(asDate(date))})}
                  aria-disabled={busy || Boolean(pending) || undefined}
                  onClick={(event) => { if (!busy && !pending) onLog(habit, date, event.currentTarget.getBoundingClientRect(), true) }}
                  className="habit-grid-log-more"><Icon name="plus" size={10} strokeWidth={2.7} /></button>}
              </td>
            })}
            <td className="text-center tabular-nums text-muted" aria-label={uiT("{value1} scheduled days this {value2}", {value1: goal, value2: uiT(period)})}><CountUp value={goal} /></td>
            <td className="text-center">
              <span aria-label={uiT("{value1} days completed this {value2}", {value1: achieved, value2: uiT(period)})} className={`inline-grid min-w-8 place-items-center rounded-full px-1.5 py-1 font-semibold tabular-nums ${achieved >= goal && goal > 0 ? 'habit-goal-met' : 'bg-[var(--theme-tint)] text-muted'}`}><CountUp value={achieved} /></span>
            </td>
          </tr>
        })}
      </tbody>
    </table>
  </div>
}
