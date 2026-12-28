import { Link } from 'react-router'
import { useState } from "react";
import PasswordInput from '../../components/auth/PasswordInput'

export default function Login({ submitAuth, isSubmitting, emailMascot }) {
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
      <h2>Sign in</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-3">

        <label className="block">
          Email
          <span className="relative block">
            <input className={inputClass} name="email" type="email" autoComplete="email" required />
            {emailMascot}
          </span>
          {/* [?.] means optional chaining => get item 0 if the array exists.  */}
          {errors.email?.[0] && (
            <p role="alert" className="text-sm text-red-600">{errors.email[0]}</p>
          )}
        </label>

        <PasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          error={errors.password?.[0]}
        />

        <div className="text-end"><Link to="/forgot-password" className="text-xs font-semibold underline">Forgot password?</Link></div>
        {errors.form && <p role="alert" className="text-sm text-red-600">{errors.form}</p>}
        <button
          type="submit"
          className="chunked-auth__submit disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </section>
  )
}
