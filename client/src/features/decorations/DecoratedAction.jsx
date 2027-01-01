import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { DecorationAmbient, useDecoration } from './DecorationProvider'
import { CollectionFloatingMarks } from './WorkspaceEdges'
import './decoratedAction.css'

const fallback = { motif: 'stars', primary_color: 'var(--theme-on-primary)', secondary_color: 'var(--theme-on-primary)' }

/** Deliberately reserved for important calls to action, not routine controls. */
export default function DecoratedAction({ to, onClick, icon, children, className = '', compact = false, disabled = false }) {
  const { active, motion = 'subtle', state } = useDecoration() || {}
  const movement = state?.motion || motion
  const classNames = `decoration-special-cta ${compact ? 'decorated-action--compact' : ''} ${className}`
  const content = <>
    <span className="decoration-special-cta__art" aria-hidden="true">
      {active && <DecorationAmbient decoration={active} motion={movement} preview/>}
      <CollectionFloatingMarks decoration={active || fallback} motion={movement}/>
    </span>
    {icon}<span className="decoration-special-cta__label">{children}</span>
    <ChevronRight className="decoration-special-cta__arrow rtl:rotate-180" size={compact ? 16 : 20} aria-hidden="true"/>
  </>
  return to ? <Link to={to} className={classNames} data-motion={movement}>{content}</Link>
    : <button type="button" disabled={disabled} onClick={onClick} className={classNames} data-motion={movement}>{content}</button>
}
