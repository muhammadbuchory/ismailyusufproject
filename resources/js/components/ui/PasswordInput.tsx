import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';

export function PasswordInput({
  id,
  label,
  visibilityLabel = 'password',
  disabled,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & {
  label?: string;
  visibilityLabel?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  const field = (
    <span className="password-field">
      <input
        {...props}
        id={inputId}
        autoCapitalize="none"
        spellCheck={false}
        type={visible ? 'text' : 'password'}
        disabled={disabled}
      />
      <button
        type="button"
        className="password-visibility"
        disabled={disabled}
        aria-controls={inputId}
        aria-label={(visible ? 'Hide ' : 'Show ') + visibilityLabel}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </span>
  );

  return label ? (
    <div className="password-control">
      <label htmlFor={inputId}>{label}</label>
      {field}
    </div>
  ) : (
    field
  );
}
