import { Link } from 'react-router'
import Logo from '../ui/Logo'
import './Wordmark.css'

export default function Wordmark({ onDarkSurface = false, size = 40, linked = true, className = '' }) {
  const Wrapper = linked ? Link : 'span'
  return (
    <Wrapper dir="ltr" {...(linked ? { to: '/day' } : { role: 'img' })} aria-label={linked ? 'Chunked, Day' : 'Chunked'}
      className={`chunked-wordmark${onDarkSurface ? ' chunked-wordmark--on-dark' : ''} ${className}`.trim()}
      style={{ '--wordmark-size': `${size}px` }}>
      <Logo size={size} onDarkSurface={onDarkSurface} decorative />
      <span className="chunked-wordmark__letters" aria-hidden="true">hunked</span>
    </Wrapper>
  )
}
