export function Card({ className = '', children, ...rest }) {
  return (
    <div
      className={`mf-surface bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] rounded-2xl shadow-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-mf-border/80 dark:border-[#1F3245] ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-mf-text dark:text-white tracking-tight">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-mf-muted mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardBody({ className = '', children }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export default Card;
