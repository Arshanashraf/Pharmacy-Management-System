import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-mf-accent text-white hover:bg-[#0B7F75] active:bg-[#0A6E65] shadow-sm shadow-teal-900/10 focus-visible:ring-mf-accent/40',
  secondary:
    'bg-white dark:bg-[#172A3A] text-mf-text dark:text-slate-100 border border-mf-border dark:border-[#243B52] hover:bg-slate-50 dark:hover:bg-[#1D3549] focus-visible:ring-slate-400/30',
  ghost:
    'bg-transparent text-mf-muted dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172A3A] hover:text-mf-text dark:hover:text-white focus-visible:ring-slate-400/30',
  danger:
    'bg-mf-danger text-white hover:bg-red-700 active:bg-red-800 shadow-sm focus-visible:ring-red-500/40',
  dangerSoft:
    'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-950/70',
  dark:
    'bg-mf-sidebar text-white hover:bg-mf-sidebar-elevated focus-visible:ring-slate-500/40',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-4 py-2 text-sm gap-2 rounded-lg',
  lg: 'px-5 py-2.5 text-sm gap-2 rounded-xl',
  icon: 'p-2 rounded-lg',
};

const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    className = '',
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`mf-button inline-flex items-center justify-center font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
});

export default Button;
