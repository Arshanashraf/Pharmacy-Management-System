export default function Logo({ collapsed = false, light = true }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-mf-accent-light to-mf-accent shadow-sm shadow-teal-900/30">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 4v16M4 12h16"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="#0D9488" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span
            className={`text-[17px] font-bold tracking-tight ${
              light ? 'text-white' : 'text-mf-text dark:text-white'
            }`}
          >
            Medi<span className="text-mf-accent-light">Flow</span>
          </span>
          <span
            className={`text-[10px] font-medium uppercase tracking-[0.12em] ${
              light ? 'text-slate-400' : 'text-mf-muted'
            }`}
          >
            Smart Pharmacy
          </span>
        </div>
      )}
    </div>
  );
}
