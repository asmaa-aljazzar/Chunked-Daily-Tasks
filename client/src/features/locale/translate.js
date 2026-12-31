import { insightsMessages } from './insightsMessages.js'
import { publicMessages } from './publicMessages.js'
import { dashboardMessages } from './dashboardMessages.js'
import { arabic } from './arabic.js'
import { dayArabic, englishPlurals } from './dayMessages.js'
import { dayExtraMessages } from './dayExtraMessages.js'
import { rhythmMessages } from './rhythmMessages.js'
import { petMessages } from './petMessages.js'
import { themeCatalogMessages } from './themeCatalogMessages.js'
import { cosmeticMessages } from './cosmeticMessages.js'
import { workspaceArabicMessages } from './workspaceArabicMessages.js'
import { betaMessages } from './betaMessages.js'
import { contactMessages } from './contactMessages.js'

const normalize = (text) => text.replace(/…/g, '.').replace(/[‘’]/g, "'")
const dictionaries = { ar: Object.fromEntries(Object.entries({ ...arabic, ...dayArabic, ...dayExtraMessages, ...rhythmMessages, ...petMessages, ...themeCatalogMessages, ...cosmeticMessages, ...dashboardMessages, ...publicMessages, ...insightsMessages, ...workspaceArabicMessages, ...betaMessages, ...contactMessages }).map(([key, value]) => [normalize(key), value])), en: englishPlurals }
const numbers = { ar: new Intl.NumberFormat('ar-JO'), en: new Intl.NumberFormat('en') }
const plurals = { ar: new Intl.PluralRules('ar'), en: new Intl.PluralRules('en') }

export function translate(language, text, values = {}) {
  if (typeof text !== 'string') return text
  const lang = language === 'ar' ? 'ar' : 'en'
  let message = dictionaries[lang][normalize(text)] ?? text
  if (typeof message === 'object') message = message[plurals[lang].select(Number(values.count) || 0)] ?? message.other
  return message.replace(/\{(\w+)\}/g, (token, key) => Object.hasOwn(values, key)
    ? typeof values[key] === 'number' ? numbers[lang].format(values[key]) : String(values[key] ?? '') : token)
}
