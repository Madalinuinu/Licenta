import { useState } from 'react'

function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    )
  }

  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path d="m3 3 18 18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export default function PasswordField({
  id,
  value,
  onChange,
  placeholder = 'Password',
  required = true,
  autoComplete,
  variant,
}) {
  const [visible, setVisible] = useState(false)
  const isSignin = variant === 'signin'

  return (
    <div className={`password-field ${isSignin ? 'password-field--signin' : ''}`}>
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        className={`password-field__toggle ${isSignin ? 'password-field__toggle--eye' : ''}`}
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {isSignin ? <EyeIcon visible={visible} /> : visible ? 'Ascunde' : 'Arata'}
      </button>
    </div>
  )
}
