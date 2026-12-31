import { useId } from 'react'
import './Logo.css'

export default function Logo({ size = 48, className = '', title = 'Chunked', onDarkSurface = false, decorative = false }) {
  const titleId = useId()
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 104 104" width={size} height={size}
    className={`chunked-logo${onDarkSurface ? ' chunked-logo--on-dark' : ''} ${className}`.trim()}
    role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-labelledby={decorative ? undefined : titleId} focusable="false">
    {!decorative && <title id={titleId}>{title}</title>}
    <g><path className="chunked-logo__base" d="M41 1C24 3 9 15 4 30C1 38 3 41 11 41L27 40C31 40 33 38 36 34L44 8C46 2 45 0 41 1Z" /><path className="chunked-logo__chunk chunked-logo__chunk--upper-left" d="M41 1C24 3 9 15 4 30C1 38 3 41 11 41L27 40C31 40 33 38 36 34L44 8C46 2 45 0 41 1Z" /></g>
    <g><path className="chunked-logo__base" d="M59 0C76 0 92 10 97 23C101 32 97 35 89 35L55 35C48 35 46 32 48 25L52 7C53 2 55 0 59 0Z" /><path className="chunked-logo__chunk chunked-logo__chunk--upper-right" d="M59 0C76 0 92 10 97 23C101 32 97 35 89 35L55 35C48 35 46 32 48 25L52 7C53 2 55 0 59 0Z" /></g>
    <g><path className="chunked-logo__base" d="M10 45L23 45C30 45 33 49 33 56L34 91C34 96 32 97 27 95C10 88 1 73 0 57C-1 48 2 45 10 45Z" /><path className="chunked-logo__chunk chunked-logo__chunk--lower-left" d="M10 45L23 45C30 45 33 49 33 56L34 91C34 96 32 97 27 95C10 88 1 73 0 57C-1 48 2 45 10 45Z" /></g>
    <g><path className="chunked-logo__base" d="M48 70L92 67C100 66 102 71 98 79C90 93 73 101 53 100L47 100C40 100 38 97 38 90L38 80C38 74 41 71 48 70Z" /><path className="chunked-logo__chunk chunked-logo__chunk--lower-right" d="M48 70L92 67C100 66 102 71 98 79C90 93 73 101 53 100L47 100C40 100 38 97 38 90L38 80C38 74 41 71 48 70Z" /></g>
  </svg>
}
