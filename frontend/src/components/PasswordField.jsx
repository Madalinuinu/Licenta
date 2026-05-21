import { useState } from 'react'

export default function PasswordField({
  value,
  onChange,
  placeholder = 'Parola',
  required = true,
  autoComplete,
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="password-field">
      <input
        type={visible ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        className="password-field__toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Ascunde parola' : 'Arata parola'}
      >
        {visible ? 'Ascunde' : 'Arata'}
      </button>
    </div>
  )
}
