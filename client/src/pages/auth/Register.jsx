import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useId, useState } from "react";
import PasswordInput, { PasswordRules } from "../../components/auth/PasswordInput";


export default function Register({ submitAuth, isSubmitting, emailMascot, betaInvite }) {
  const {t:uiT} = useUiI18n()

  const [errors, setErrors] = useState({});
  const rulesId = useId();
  const inputClass = 'chunked-auth__input'

  async function handleSubmit(event) {
    event.preventDefault();
    setErrors({});

    const formData = Object.fromEntries(new FormData(event.currentTarget));
    if(formData.email)formData.email=formData.email.trim().toLowerCase();

    try {
      await submitAuth('/register', formData)
    } catch (error) {
      setErrors(error.response?.data?.errors ?? {
        form: 'Could not complete this request. Refresh and try again.',
      })
    }
  }

  return (
    <section className="chunked-auth__fields">
      <h2>{uiT("Create account")}</h2>
      {betaInvite&&<p className="mt-2 text-xs">{uiT("You are invited to the private beta. Use your approved email for the first signup.")}</p>}

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-3">
        <label className="block">{uiT("Name")}<input className={inputClass} name="name" autoComplete="name" required />
          {errors.name?.[0] && (
            <p role="alert" className="text-sm text-red-600">{uiT(errors.name[0])}</p>
          )}
        </label>

        <label className="chunked-auth__email block">{uiT("Email")}<span className="relative block">
            <input className={inputClass} name="email" type="email" autoComplete="email" required />
            {emailMascot}
          </span>
          {/* [?.] means optional chaining => get item 0 if the array exists.  */}
          {errors.email?.[0] && (
            <p role="alert" className="text-sm text-red-600">{uiT(errors.email[0])}</p>
          )}
        </label>

        <div className="chunked-auth__password-group space-y-3">
          <PasswordInput
            label={uiT("Password")}
            name="password"
            autoComplete="new-password"
            error={errors.password?.[0]}
            describedBy={rulesId}
          />
          <PasswordInput
            label={uiT("Confirm password")}
            name="password_confirmation"
            autoComplete="new-password"
            error={errors.password_confirmation?.[0]}
            describedBy={rulesId}
          />
          <PasswordRules id={rulesId} />
        </div>
        {errors.invite_token?.[0]&&<p role="alert" className="text-sm text-red-600">{uiT(errors.invite_token[0])}</p>}
        {errors.form && <p role="alert" className="text-sm text-red-600">{uiT(errors.form)}</p>}
        <button type="submit" className="chunked-auth__submit disabled:opacity-60" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting ? uiT("Creating account…") : uiT("Create account")}
        </button>
      </form>
    </section>
  )
}
