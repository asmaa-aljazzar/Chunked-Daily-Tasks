export function plannerClock(date, timezone) {
  if (timezone) {
    let formatter
    try { formatter=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}) }
    catch { formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}) }
    const parts=Object.fromEntries(formatter.formatToParts(date).map(({type,value})=>[type,value]))
    return {today:parts.year+'-'+parts.month+'-'+parts.day,minute:Number(parts.hour)*60+Number(parts.minute),second:Number(parts.second)}
  }
  return {today:date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0'),minute:date.getHours()*60+date.getMinutes(),second:date.getSeconds()}
}
export function localDateKey(date,timezone) { return plannerClock(date,timezone).today }

export function readDateKey(value) {
  if (!value || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
}

export function displayDate(dateKey, language, timezone) {
  if (!dateKey) return language === 'ar' ? 'بلا موعد' : 'Unscheduled'
  if (dateKey === localDateKey(new Date(),timezone)) return language === 'ar' ? 'اليوم' : 'Today'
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

