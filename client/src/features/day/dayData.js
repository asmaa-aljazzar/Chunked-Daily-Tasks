export function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function readDateKey(value) {
  if (!value || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
}

export function displayDate(dateKey, language) {
  if (!dateKey) return language === 'ar' ? 'بلا موعد' : 'Unscheduled'
  if (dateKey === localDateKey(new Date())) return language === 'ar' ? 'اليوم' : 'Today'
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    .format(new Date(`${dateKey}T12:00:00`))
}

export function longDate(dateKey, language) {
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : undefined, { weekday: 'long', month: 'long', day: 'numeric' })
    .format(new Date(`${dateKey}T12:00:00`))
}

export function shiftedDate(dateKey, amount) {
  const date = new Date(`${dateKey}T12:00:00`)
  date.setDate(date.getDate() + amount)
  return localDateKey(date)
}

export function timeRange(chunk, language) {
  if (!chunk?.startTime || !chunk?.endTime) return language === 'ar' ? 'وقت مرن' : 'A little room'
  const format = (value) => {
    const [hours, minutes] = value.split(':').map(Number)
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : undefined, { hour: 'numeric', minute: '2-digit' })
      .format(new Date(2000, 0, 1, hours, minutes))
  }
  return `${format(chunk.startTime)} – ${format(chunk.endTime)}`
}

