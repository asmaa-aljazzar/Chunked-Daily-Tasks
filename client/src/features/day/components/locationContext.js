import { createContext, useContext } from 'react'

export const LocationContext = createContext(null)
export function useLocationPreferences() { return useContext(LocationContext) }
