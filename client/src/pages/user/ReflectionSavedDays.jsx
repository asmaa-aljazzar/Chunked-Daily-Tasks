import { useI18n } from '../../features/locale/useI18n'
import { formatDate } from './reflectionJournal'
import { PageButtons } from './ReflectionMenus'

export default function ReflectionSavedDays({ index, indexError, setReload, chooseDay, dayListPage, setDayListPage }) {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  return <div className="reflection-day-list">
    {indexError && <p role="alert">{indexError} <button type="button" onClick={() => setReload((value) => value + 1)}>{t("Retry")}</button></p>}
    {!index && !indexError && <p role="status">{uiT("Loading saved days…")}</p>}
    {index?.days.data.length === 0 && <p>{uiT("No saved pages yet.")}</p>}
    {index?.days.data.map(({ written_on, page_count }) => <button type="button" key={written_on} className="reflection-card"
      onClick={() => chooseDay(written_on)}>
      <strong>{formatDate(written_on, language)}</strong><span>{page_count} {Number(page_count) === 1 ? uiT("page") : uiT("pages")}</span>
    </button>)}
    {(dayListPage > 1 || index?.days.next_page_url) && <PageButtons page={dayListPage}
      previous={dayListPage > 1 ? () => setDayListPage((value) => value - 1) : undefined}
      next={index?.days.next_page_url ? () => setDayListPage((value) => value + 1) : undefined} />}
  </div>
}
