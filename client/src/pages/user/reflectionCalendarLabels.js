const arabicWeekdays = ['أح', 'إث', 'ثل', 'أر', 'خم', 'جم', 'سب']

export function calendarLabels(language) {
  const rtl = language === 'ar'
  const locale = rtl ? 'ar-JO-u-ca-gregory' : 'en'
  const full = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, 4 + i))
    return { full: full.format(date), short: rtl ? arabicWeekdays[i] : short.format(date) }
  })
  return { locale, weekdays, number: new Intl.NumberFormat(locale), rtl }
}
