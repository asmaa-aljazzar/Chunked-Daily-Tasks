import { createContext, useContext } from 'react'
export const BirthdayContext = createContext(null)
export function useBirthday() { return useContext(BirthdayContext) }
