import { useMemo } from 'react'
import { useDecoration } from './decorationContext'
import { useAppearanceTesting } from '../theme/AppearanceTestingContext'
import { buildDecorationSymbols, findDecorationSymbol } from './decorationSymbols'
import { CollectionSingleMark } from './WorkspaceEdges'
import { Lock } from 'lucide-react'
import './decorationSymbols.css'

export function useDecorationSymbols() {
  const context = useDecoration()
  const testing = useAppearanceTesting()
  const testingThemes = testing?.enabled ? testing.catalog?.themes : null
  return useMemo(() => buildDecorationSymbols(context?.state, testingThemes), [context?.state, testingThemes])
}

export function DecorationSymbolArt({ option, animated = false }) {
  return <span className="decoration-symbol-art" data-motion={animated ? 'subtle' : 'off'}><CollectionSingleMark decoration={option.art} variant={option.variant} symbol /></span>
}

export default function DecorationSymbol({ value, animated = false, fallback = null }) {
  const collections = useDecorationSymbols()
  const context = useDecoration()
  const option = findDecorationSymbol(collections, value)
  return option?.collection.unlocked === true
    ? <DecorationSymbolArt option={option} animated={animated && context?.motion !== 'off'} />
    : fallback ?? <Lock size={18} aria-label="Locked"/>
}
