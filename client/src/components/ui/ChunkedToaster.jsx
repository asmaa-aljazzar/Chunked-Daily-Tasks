import { Toaster } from 'sonner'

export default function ChunkedToaster({ theme = 'light', admin = false }) {
  const dark = theme === 'dark'
  return <Toaster
    position="bottom-right"
    theme={dark ? 'dark' : 'light'}
    richColors
    style={{
      '--normal-bg': admin ? 'var(--admin-surface)' : 'var(--theme-surface)',
      '--normal-text': admin ? 'var(--admin-text)' : 'var(--theme-text)',
      '--normal-border': admin ? 'var(--admin-line)' : 'var(--theme-track)',
      '--success-text': dark ? '#86efac' : '#166534',
      '--info-text': dark ? '#93c5fd' : '#1e40af',
      '--warning-text': dark ? '#fde68a' : '#92400e',
      '--error-text': dark ? '#fca5a5' : '#991b1b',
    }}
    toastOptions={{ style: { borderRadius: '0.75rem' } }}
  />
}
