import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { useId } from 'react';

const base =
  'w-full bg-transparent text-[15px] text-ink placeholder:text-ink-faint outline-none transition-colors duration-300 border-b border-line-strong focus:border-ink disabled:opacity-60 dark:focus:border-ivory';

interface FieldShellProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

export function FieldShell({ label, hint, error, required, htmlFor, className, children }: FieldShellProps) {
  return (
    <div className={cn('group/field flex flex-col gap-2', className)}>
      {label && (
        <label htmlFor={htmlFor} className="eyebrow text-ink-muted">
          {label}
          {required && <span className="ml-1 text-accent">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="text-[12px] text-danger" role="alert">{error}</p> : hint ? <p className="text-[12px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { label?: string; hint?: string; error?: string; leading?: ReactNode };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, hint, error, leading, className, required, id, ...rest }, ref) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={inputId}>
      <div className="relative flex items-center">
        {leading && <span className="pointer-events-none absolute left-0 flex h-5 w-5 items-center justify-center text-ink-muted">{leading}</span>}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={!!error}
          className={cn(base, 'h-11', leading && 'pl-7', error && 'border-danger', className)}
          {...rest}
        />
      </div>
    </FieldShell>
  );
});

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> & { label?: string; hint?: string; error?: string };
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, hint, error, className, required, id, ...rest }, ref) {
  const auto = useId();
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={id ?? auto}>
      <textarea ref={ref} id={id ?? auto} required={required} aria-invalid={!!error} className={cn(base, 'min-h-[120px] resize-y py-3 leading-relaxed', error && 'border-danger', className)} {...rest} />
    </FieldShell>
  );
});

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & { label?: string; hint?: string; error?: string; options: { value: string; label: string }[]; placeholder?: string };
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, hint, error, className, options, placeholder, required, id, ...rest }, ref) {
  const auto = useId();
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={id ?? auto}>
      <div className="relative">
        <select ref={ref} id={id ?? auto} required={required} aria-invalid={!!error} className={cn(base, 'select-chevron h-11 appearance-none pr-9', error && 'border-danger', className)} {...rest}>
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value} className="bg-surface text-ink">
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </FieldShell>
  );
});

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label: ReactNode;
}
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, className, id, ...rest }, ref) {
  const auto = useId();
  return (
    <label htmlFor={id ?? auto} className={cn('flex cursor-pointer items-start gap-3 text-[13px] leading-snug text-ink-soft select-none', className)}>
      <input ref={ref} id={id ?? auto} type="checkbox" className="peer sr-only" {...rest} />
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-line-strong bg-transparent transition-colors peer-checked:[&>svg]:opacity-100 peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent dark:peer-checked:bg-ivory dark:peer-checked:border-ivory">
        <svg viewBox="0 0 12 12" className="h-3 w-3 text-canvas opacity-0 dark:text-espresso" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 6.5 4.5 9 10 3" className="transition-opacity duration-200" />
        </svg>
      </span>
      <span>{label}</span>
    </label>
  );
});
