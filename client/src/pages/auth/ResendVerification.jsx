import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { roomAuthPath, roomInviteFromHash } from '../../features/focus/roomInvite'
import api, { ensureCsrfCookie } from '../../api'
import SproutStory from '../../components/user/SproutStory'

export default function ResendVerification() {
  const {t:uiT} = useUiI18n()
  const invite = roomInviteFromHash(useLocation().hash)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    const email = new FormData(event.currentTarget).get('email')
    setIsSubmitting(true)
    setError('')
    setSubmitted(false)

    try {
      await ensureCsrfCookie()
      await api.post('/email/verification-resend', { email })
      setSubmitted(true)
    } catch (error) {
      setError(error.response?.status === 429
        ? 'Too many requests. Wait a minute and try again.'
        : error.response?.data?.errors?.email?.[0] ?? 'Could not request a link. Try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SproutStory title={uiT("Request a new verification link")}>
      <form className="sprout-story__form" onSubmit={handleSubmit}>
        <label>{uiT("Email")}<input name="email" type="email" autoComplete="email" maxLength={255} required />
        </label>
        <button className="sprout-story__primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? uiT("Requesting…") : uiT("Send verification link")}
        </button>
      </form>
      {error && <p role="alert">{uiT(error)}</p>}
      {submitted && <p role="status">{uiT("If this address has an unverified account, check your inbox for a verification link.")}</p>}
      <div className="sprout-story__links"><Link to={roomAuthPath("/login", invite)}>{uiT("Go to sign in")}</Link></div>
    </SproutStory>
  )
}
