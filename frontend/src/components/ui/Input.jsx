import { forwardRef, useId } from 'react';

const baseField =
  'w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm text-mf-text dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:border-mf-accent focus:outline-none focus:ring-2 focus:ring-mf-accent/20 disabled:opacity-60 disabled:bg-slate-50 dark:disabled:bg-slate-900/50';

export const Input = forwardRef(function Input(
  { label, error, hint, icon: Icon, className = '', wrapperClassName = '', id, ...rest },
  ref
) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-mf-text dark:text-slate-200 mb-1.5">
          {label}
          {rest.required && <span className="text-mf-danger ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        <input
          ref={ref}
          id={fieldId}
          className={`${baseField} ${Icon ? 'pl-9' : ''} ${error ? 'border-mf-danger focus:border-mf-danger focus:ring-red-500/20' : ''} ${className}`}
          {...rest}
        />
      </div>
      {error && <p className="mt-1 text-xs text-mf-danger">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-mf-muted">{hint}</p>}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, hint, className = '', wrapperClassName = '', id, children, ...rest },
  ref
) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-mf-text dark:text-slate-200 mb-1.5">
          {label}
          {rest.required && <span className="text-mf-danger ml-0.5">*</span>}
        </label>
      )}
      <select
        ref={ref}
        id={fieldId}
        className={`${baseField} ${error ? 'border-mf-danger' : ''} ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-mf-danger">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-mf-muted">{hint}</p>}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, className = '', wrapperClassName = '', id, rows = 3, ...rest },
  ref
) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-mf-text dark:text-slate-200 mb-1.5">
          {label}
          {rest.required && <span className="text-mf-danger ml-0.5">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        className={`${baseField} resize-y ${error ? 'border-mf-danger' : ''} ${className}`}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-mf-danger">{error}</p>}
    </div>
  );
});
