import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { Link } from 'react-router'
import { useState } from "react";
import PasswordInput from '../../components/auth/PasswordInput'
import { roomAuthPath } from '../../features/focus/roomInvite'

export default function Login({ submitAuth, isSubmitting, emailMascot, focusInvite }) {
  const {t:uiT} = useUiI18n()

  const inputClass = 'chunked-auth__input';

  const [errors, setErrors] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    setErrors({});

    const formData = Object.fromEntries(new FormData(event.currentTarget));

    try {
      await submitAuth('/login', formData)
    } catch (error) {
      setErrors(error.response?.data?.errors ?? {
        form: 'Could not complete this request. Refresh and try again.',
      })
    }
  }

  return (
    <section className="chunked-auth__fields">
      <h2>{uiT("Sign in")}</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-3">

        <label className="block">{uiT("Email")}<span className="relative block">
            <input className={inputClass} name="email" type="email" autoComplete="email" required />
            {emailMascot}
          </span>
          {/* [?.] means optional chaining => get item 0 if the array exists.  */}
          {errors.email?.[0] && (
            <><p role="alert" className="text-sm text-red-600">{uiT(errors.email[0])}</p>{errors.email[0] === "Verify your email before signing in." && <Link className="text-xs font-semibold underline" to={roomAuthPath("/resend-verification", focusInvite)}>{uiT("Request a new verification link")}</Link>}</>
          )}
        </label>

        <PasswordInput
          label={uiT("Password")}
          name="password"
          autoComplete="current-password"
          error={errors.password?.[0]}
        />

        <div className="text-end"><Link to="/forgot-password" className="text-xs font-semibold underline">{uiT("Forgot password?")}</Link></div>
        {errors.form && <p role="alert" className="text-sm text-red-600">{uiT(errors.form)}</p>}
        <button
          type="submit"
          className="chunked-auth__submit disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? uiT("Signing in…") : uiT("Sign in")}
        </button>
      </form>
    </section>
  )
}
