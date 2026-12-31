import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { motion, useMotionValue, animate, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import Button from './Button';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-[28px] sm:text-[32px] leading-tight font-bold tracking-[-0.045em] text-mf-text dark:text-white">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-mf-muted mt-1">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

function AnimatedValue({ value }) {
  const match = String(value).match(/^([^0-9]*)([0-9][0-9,]*(?:\.[0-9]+)?)([^0-9]*)$/);
  const number = match ? Number(match[2].replaceAll(',', '')) : NaN;
  const motionValue = useMotionValue(0);
  const [display, setDisplay] = useState(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!Number.isFinite(number) || reduced) return;
    const unsubscribe = motionValue.on('change', setDisplay);
    const controls = animate(motionValue, number, { duration: 0.65, ease: 'easeOut' });
    return () => { controls.stop(); unsubscribe(); };
  }, [number, reduced, motionValue]);
  if (!match || display === null || reduced) return value;
  const decimals = (match[2].split('.')[1] || '').length;
  return match[1] + display.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + match[3];
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'teal', trend, delay = 0 }) {
  const accents = {
    teal: 'bg-teal-50 text-mf-accent dark:bg-teal-950/50 dark:text-teal-300',
    navy: 'bg-slate-100 text-mf-sidebar dark:bg-slate-800 dark:text-slate-200',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
    red: 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300',
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
      className="mf-surface bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] rounded-2xl p-4 xl:p-5 shadow-card"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold text-mf-muted leading-snug pt-1">{title}</p>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accents[accent] || accents.teal}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      <p className="text-[26px] font-bold text-mf-text dark:text-white mt-2 tabular-nums tracking-[-0.04em] break-words">
        <AnimatedValue value={value} />
      </p>
      {(subtitle || trend) && (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="text-mf-muted leading-relaxed">{subtitle}</span>
          {trend && <span className="font-semibold text-mf-accent shrink-0">{trend}</span>}
        </div>
      )}
    </motion.div>
  );
}

export function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = pagination;
  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-mf-border dark:border-[#1F3245] text-xs text-mf-muted">
      <span>
        Showing <strong className="text-mf-text dark:text-slate-200 tabular-nums">{start}–{end}</strong> of{' '}
        <strong className="text-mf-text dark:text-slate-200 tabular-nums">{total}</strong> records
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </Button>
        <span className="px-2.5 font-medium text-mf-text dark:text-slate-200 tabular-nums">
          {page} / {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-[#172A3A] text-mf-muted mb-3">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-sm font-semibold text-mf-text dark:text-white">{title}</h4>
      {description && <p className="text-xs text-mf-muted mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 5, cols = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-b border-mf-border/60 dark:border-[#1F3245]">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className="px-4 py-3.5">
              <div className="h-4 rounded bg-slate-200/70 dark:bg-[#1C3042] animate-pulse w-3/4" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function TableShell({ children, className = '' }) {
  return (
    <div className={`w-full overflow-x-auto ${className}`}>
      <table className="mf-table w-full text-left border-collapse text-sm">{children}</table>
    </div>
  );
}
