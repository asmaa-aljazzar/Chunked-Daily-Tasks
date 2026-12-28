import { Link } from 'react-router'
import Logo from '../ui/Logo'
import Icon from '../ui/Icon'
import './Wordmark.css'

export default function Wordmark({ onDarkSurface = false, size = 40, linked = true, className = '', premium = false }) {
  const Wrapper = linked ? Link : 'span'
  const brand = premium ? 'Chunked Premium' : 'Chunked'
  return (
    <Wrapper dir="ltr" {...(linked ? { to: '/day' } : { role: 'img' })} aria-label={linked ? brand + ', Day' : brand}
      className={`chunked-wordmark${onDarkSurface ? ' chunked-wordmark--on-dark' : ''}${premium ? ' chunked-wordmark--premium' : ''} ${className}`.trim()}
      style={{ '--wordmark-size': `${size}px` }}>
      <Logo size={size} onDarkSurface={onDarkSurface} decorative />
      <span className="chunked-wordmark__letters" aria-hidden="true">hunked</span>
      {premium && <span className="chunked-wordmark__crown" aria-hidden="true"><Icon name="crown" size={15} strokeWidth={1.5} /></span>}
    </Wrapper>
  )
}
