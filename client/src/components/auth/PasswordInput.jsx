import { useI18n } from '../../features/locale/useI18n'
import { useId, useState } from 'react'

export function PasswordRules({ id }) {
  const {t:uiT} = useI18n()

  return <aside id={id} className="chunked-auth__password-rules">
    <div className="font-semibold">{uiT("Password requirements")}</div>
    <ul className="mt-1 list-disc space-y-1 ps-4">
      <li>{uiT("At least 8 characters")}</li>
      <li>{uiT("Both passwords must match")}</li>
    </ul>
  </aside>
}

export default function PasswordInput({ label, name, autoComplete, error, describedBy }) {
  const { t } = useI18n()
  const id = useId()
  const [visible, setVisible] = useState(false)
  const toggleLabel = t(visible ? 'Hide {label}' : 'Show {label}', { label })

  return (
    <div>
      <label htmlFor={id}>{label}</label>

      <div className="relative">
        <input
          id={id}
          className="chunked-auth__input pe-12!" dir="ltr"
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          maxLength={autoComplete === 'new-password' ? 255 : undefined}
          required
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="absolute inset-y-0 end-0 grid w-11 place-items-center"
        >
          <svg
            aria-hidden="true"
            className="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
            {!visible && <path d="m4 4 16 16" />}
          </svg>
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-[var(--theme-danger,#a34f43)]">{t(error)}</p>}
    </div>
  )
}
