'use client';

import { useId } from 'react';

export type FormFieldVariant = 'marketing' | 'desk';

export interface FormFieldControlProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
  required?: boolean;
}

export interface FormFieldProps {
  /** Persistent visible label text tied to the control via htmlFor/id. */
  label: string;
  /** Optional explicit control id; defaults to a stable React useId(). */
  id?: string;
  /** Style boundary: marketing (.dlw-) or hiring desk (.dlk-). */
  variant?: FormFieldVariant;
  /** Marks the field as required and renders an explicit "Required" cue. */
  required?: boolean;
  /** Marks the field as optional and renders an explicit "Optional" cue. */
  optional?: boolean;
  /** Optional helper or format instruction displayed below the control. */
  hint?: string;
  /** Active validation or submission error message; rendered with role="alert". */
  error?: string;
  /** Optional extra class name(s) for the outer field wrapper. */
  className?: string;
  /** Render prop receiving accessible control attributes (id, aria-invalid, aria-describedby, required). */
  children: (controlProps: FormFieldControlProps) => React.ReactNode;
}

const VARIANT_CLASSES: Record<
  FormFieldVariant,
  {
    wrapper: string;
    labelRow: string;
    label: string;
    requiredBadge: string;
    optionalBadge: string;
    hint: string;
    error: string;
    errorIcon: string;
  }
> = {
  marketing: {
    wrapper: 'dlw-field',
    labelRow: 'dlw-label-row',
    label: 'dlw-label',
    requiredBadge: 'dlw-label-req',
    optionalBadge: 'opt',
    hint: 'dlw-field-hint',
    error: 'dlw-field-error',
    errorIcon: 'dlw-field-error-icon',
  },
  desk: {
    wrapper: 'dlk-form-field',
    labelRow: 'dlk-form-label-row',
    label: 'dlk-form-label',
    requiredBadge: 'dlk-form-badge',
    optionalBadge: 'dlk-form-badge',
    hint: 'dlk-form-hint',
    error: 'dlk-form-error',
    errorIcon: 'dlk-form-error-icon',
  },
};

/**
 * Stateless accessible form field wrapper supporting both marketing (.dlw-) and
 * hiring desk (.dlk-) styling boundaries. Generates stable IDs via useId(),
 * renders a persistent <label htmlFor>, and links hint and inline error alerts
 * via aria-invalid and aria-describedby.
 */
export function FormField({
  label,
  id,
  variant = 'marketing',
  required = false,
  optional = false,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const errorId = `${controlId}-error`;
  const hintId = `${controlId}-hint`;

  const styles = VARIANT_CLASSES[variant];
  const hasError = Boolean(error);
  const describedBy =
    [hasError ? errorId : undefined, hint ? hintId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  const controlProps: FormFieldControlProps = {
    id: controlId,
    'aria-invalid': hasError ? true : undefined,
    'aria-describedby': describedBy,
    required: required ? true : undefined,
  };

  return (
    <div className={className ? `${styles.wrapper} ${className}` : styles.wrapper}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={controlId}>
          {label}
        </label>
        {required && <span className={styles.requiredBadge}>Required</span>}
        {!required && optional && <span className={styles.optionalBadge}>Optional</span>}
      </div>

      {children(controlProps)}

      {hasError && (
        <div className={styles.error} id={errorId} role="alert">
          <svg
            aria-hidden="true"
            className={styles.errorIcon}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
            />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {hint && (
        <span className={styles.hint} id={hintId}>
          {hint}
        </span>
      )}
    </div>
  );
}
