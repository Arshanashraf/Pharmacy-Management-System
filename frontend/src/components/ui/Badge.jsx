const BADGE_VARIANTS = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-500/30',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-500/30',
  danger: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-500/30',
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/20 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-500/30',
  info: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-500/30',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800/70 dark:text-slate-300 dark:ring-slate-500/30',
  dark: 'bg-mf-sidebar text-slate-100 ring-slate-700/40 dark:bg-slate-700 dark:text-white',
};

export default function Badge({ variant = 'neutral', dot = false, className = '', children }) {
  const dotColors = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
    teal: 'bg-teal-500',
    info: 'bg-sky-500',
    neutral: 'bg-slate-400',
    dark: 'bg-slate-200',
  };

  return (
    <span
      className={`mf-badge inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColors[variant] || dotColors.neutral}`} />}
      {children}
    </span>
  );
}
