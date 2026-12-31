import { createContext, useContext } from 'react'
import { useOutletContext } from 'react-router'

export const FocusSessionContext = createContext(null)
export const FocusSnapshotContext = createContext(null)
export const FocusDestinationContext = createContext('/focus-room')
export function useFocusWorkspace() {
  const session = useContext(FocusSessionContext)
  const outlet = useOutletContext()
  return session?.workspace ?? outlet
}
