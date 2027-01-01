const paths = {
  gift: 'M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9C4 9 5 3 8 3c2 0 4 3 4 6 M12 9c8 0 7-6 4-6-2 0-4 3-4 6',
  brand: 'M4 5h16v4H4z M4 11h11v4H4z M4 17h6v3H4z',
  message: 'M4 4h16v13H9l-5 4V4Z M8 8h8m-8 4h6',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  analytics: 'M4 4v16h16 M9 15v-3 M14 15V8 M19 15V5',
  settings: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
  collapse: 'm13 6-6 6 6 6 M19 6l-6 6 6 6',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.8 15.2A9 9 0 0 1 8.8 3.2a9 9 0 1 0 12 12Z',
}

export default function AdminIcon({ name, className = 'size-5 shrink-0' }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}
