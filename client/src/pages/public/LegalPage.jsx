import { Link } from 'react-router'
import { useI18n } from '../../features/locale/useI18n'
import { footerLinks } from '../../config/footerLinks'

export default function LegalPage({ title, sections, children }) {
  const {t:uiT} = useI18n()

  const { language, t } = useI18n()
  return <article className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
    <header className="mb-8 border-b border-soft pb-6">
      <Link to="/" className="text-sm font-semibold text-[var(--primary)]">Chunked</Link>
      <h1 className="mb-3 mt-4 text-3xl font-semibold tracking-tight">{t(title)}</h1>
      <p className="m-0 text-sm text-muted">{language === 'ar' ? 'آخر تحديث: 27 ديسمبر 2026' : uiT("Last updated: December 27, 2026")}</p>
    </header>
    <nav aria-label={language === 'ar' ? 'محتويات الصفحة' : uiT("Page contents")} className="mb-8 flex flex-wrap gap-2">
      {sections.map(([heading], index) => <a key={heading} href={`#legal-${index}`} className="rounded-full border border-soft px-3 py-1.5 text-xs hover:bg-[var(--theme-tint)]">{heading}</a>)}
    </nav>
    <div className="grid gap-7">{sections.map(([heading, body], index) => <section key={heading} id={`legal-${index}`} className="scroll-mt-24">
      <h2 className="mb-2 mt-0 text-lg font-semibold">{heading}</h2>
      <p className="m-0 whitespace-pre-line text-sm leading-7">{body}</p>
    </section>)}</div>
    <section className="mt-8 rounded-2xl border border-soft bg-[var(--theme-surface)] p-4">
      <h2 className="mt-0 text-sm font-semibold">{t('Support')}</h2>
      <a className="text-sm font-medium text-[var(--primary)] underline" href={footerLinks.support}>chunked.app@gmail.com</a>
      <div className="mt-4 flex flex-wrap gap-4 text-xs"><Link to="/privacy">{t('Privacy Policy')}</Link><Link to="/terms">{t('Terms of Use')}</Link>{children}</div>
    </section>
  </article>
}
