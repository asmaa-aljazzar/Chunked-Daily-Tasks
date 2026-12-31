import { createContext, useContext } from 'react'
export const LocaleContext = createContext({ language: 'en', direction: 'ltr', t: (text) => text })
export const useI18n = () => useContext(LocaleContext)
