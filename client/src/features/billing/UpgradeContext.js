import { createContext, useContext } from 'react'
export const UpgradeContext = createContext(() => {})
export const useUpgrade = () => useContext(UpgradeContext)
