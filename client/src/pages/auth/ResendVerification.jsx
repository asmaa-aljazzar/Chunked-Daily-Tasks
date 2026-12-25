import { useState } from 'react'
import { Link } from 'react-router'
import api from '../../api'
import SproutStory from '../../components/user/SproutStory'

export default function ResendVerification() {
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
      await api.get('/sanctum/csrf-cookie')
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
    <SproutStory title="Request a new verification link">
      <form className="sprout-story__form" onSubmit={handleSubmit}>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" maxLength={255} required />
        </label>
        <button className="sprout-story__primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Requesting…' : 'Send verification link'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {submitted && <p role="status">If this address has an unverified account, check your inbox for a verification link.</p>}
      <div className="sprout-story__links"><Link to="/login">Go to sign in</Link></div>
    </SproutStory>
  )
}
