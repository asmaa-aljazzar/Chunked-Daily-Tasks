import { createContext, useContext } from 'react'
export const DecorationContext = createContext(null)
export function useDecoration() { return useContext(DecorationContext) }
