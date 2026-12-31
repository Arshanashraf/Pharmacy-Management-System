import { Fragment, useEffect, useState, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  Pill,
  Tags,
  Boxes,
  Truck,
  ShoppingBag,
  Receipt,
  Users,
  BarChart3,
  Settings,
  ShieldCheck,
  LogOut,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  Clock,
  ShoppingCart,
} from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/sales/new', label: 'POS Checkout', icon: ShoppingCart, badge: 'POS' },
  { to: '/medicines', label: 'Medicines', icon: Pill },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/purchases', label: 'Purchases', icon: ShoppingBag },
  { to: '/sales', label: 'Sales', icon: Receipt, end: true },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/reports', label: 'Reports & SQL', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/users', label: 'User Management', icon: ShieldCheck, adminOnly: true },
];

const ROUTE_TITLES = {
  '/': ['Dashboard'],
  '/medicines': ['Medicines'],
  '/medicines/new': ['Medicines', 'Add Medicine'],
  '/categories': ['Categories'],
  '/inventory': ['Inventory'],
  '/suppliers': ['Suppliers'],
  '/purchases': ['Purchases'],
  '/purchases/new': ['Purchases', 'New Purchase'],
  '/sales': ['Sales'],
  '/sales/new': ['Sales', 'POS Checkout'],
  '/customers': ['Customers'],
  '/reports': ['Reports & SQL'],
  '/settings': ['Settings'],
  '/users': ['User Management'],
};

function getBreadcrumbs(pathname) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (/^\/medicines\/\d+\/edit$/.test(pathname)) return ['Medicines', 'Edit Medicine'];
  if (/^\/medicines\/\d+$/.test(pathname)) return ['Medicines', 'Medicine Details'];
  if (/^\/suppliers\/\d+$/.test(pathname)) return ['Suppliers', 'Supplier Details'];
  if (/^\/customers\/\d+$/.test(pathname)) return ['Customers', 'Customer Details'];
  return ['Dashboard'];
}

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearch, setMobileSearch] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [alerts, setAlerts] = useState({ low_stock: 0, expiring: 0, items: [] });

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const loadAlerts = async () => {
      try {
        const res = await api.get('/dashboard/summary');
        if (!active || !res?.data) return;
        const { kpis, low_stock_alerts, expiring_alerts } = res.data;
        const items = [
          ...(low_stock_alerts || []).slice(0, 3).map((m) => ({
            type: 'low',
            title: m.medicine_name,
            subtitle: `${m.sellable_quantity} left (reorder ${m.reorder_level})`,
            to: `/medicines/${m.medicine_id}`,
          })),
          ...(expiring_alerts || []).slice(0, 3).map((b) => ({
            type: 'exp',
            title: `${b.medicine_name} (${b.batch_number})`,
            subtitle: b.days_to_expiry <= 0 ? 'Expired' : `Expires in ${b.days_to_expiry} days`,
            to: `/inventory`,
          })),
        ];
        setAlerts({
          low_stock: kpis.low_stock_count || 0,
          expiring: kpis.expiring_count || 0,
          items,
        });
      } catch {
        // silent fail for header badge
      }
    };
    loadAlerts();
    return () => { active = false; };
  }, [location.pathname]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const crumbs = getBreadcrumbs(location.pathname);
  const pageTitle = crumbs[crumbs.length - 1];
  const totalAlerts = alerts.low_stock + alerts.expiring;
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/medicines?search=${encodeURIComponent(searchQuery.trim())}`);
    setSearchQuery('');
    setMobileSearch(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex h-full flex-col bg-mf-sidebar text-slate-300 select-none">
      <div className={`flex h-16 items-center justify-between px-4 border-b border-white/[0.07] ${collapsed && !isMobile ? 'justify-center' : ''}`}>
        <Link to="/" className="focus:outline-none">
          <Logo collapsed={collapsed && !isMobile} light />
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item, index) => {
          const Icon = item.icon;
          return (
            <Fragment key={item.to}>
            {[0, 5, 9, 10].includes(index) && (!collapsed || isMobile) && (
              <div className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                {{ 0: 'Workspace', 5: 'Operations', 9: 'Insights', 10: 'Administration' }[index]}
              </div>
            )}
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150 ${
                  collapsed && !isMobile ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-mf-sidebar-elevated text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span layoutId={isMobile ? 'mobile-active-nav' : 'desktop-active-nav'}
                      transition={{ duration: 0.18 }}
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-teal-300" />
                  )}
                  <Icon
                    className={`mf-nav-icon h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive ? 'text-mf-accent-light' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="truncate flex-1">{item.label}</span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-mf-accent/20 text-mf-accent-light tracking-wide">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </NavLink>
            </Fragment>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/[0.07] space-y-1.5">
        {(!collapsed || isMobile) && (
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.045] px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-400/15 text-sm font-bold text-teal-200">
              {(user?.full_name || 'U').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-white">{user?.full_name || 'Staff member'}</p>
              <p className="text-[11px] text-slate-400">{isAdmin ? 'Administrator' : 'Pharmacist'}</p>
            </div>
          </div>
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && <span>Collapse Sidebar</span>}
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-400 hover:text-red-300 hover:bg-red-500/10 transition-colors ${
            collapsed && !isMobile ? 'justify-center' : ''
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-mf-bg dark:bg-[#0B141E]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 no-print ${
          collapsed ? 'w-[76px]' : 'w-[252px]'
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-[#0B141E]/65 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[260px] h-full shadow-2xl"
            >
              <SidebarContent isMobile />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#111E2C]/90 backdrop-blur-md border-b border-mf-border dark:border-[#1F3245] px-4 lg:px-7 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-mf-muted hover:bg-slate-100 dark:hover:bg-[#172A3A]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-mf-muted">
                <span>MediFlow</span>
                {crumbs.map((c, idx) => (
                  <span key={c} className="inline-flex items-center gap-1.5">
                    <ChevronRight className="h-3 w-3 opacity-60" />
                    <span className={idx === crumbs.length - 1 ? 'text-mf-accent font-semibold' : ''}>
                      {c}
                    </span>
                  </span>
                ))}
              </div>
              <h2 className="text-[15px] font-bold text-mf-text dark:text-white truncate leading-tight">
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button type="button" aria-label="Open medicine search" aria-expanded={mobileSearch}
              onClick={() => setMobileSearch(v => !v)}
              className="md:hidden p-2 rounded-xl border border-mf-border dark:border-[#243B52] text-mf-muted">
              <Search className="h-4 w-4" />
            </button>
            {/* Global Search */}
            <form onSubmit={handleGlobalSearch} className="hidden md:block relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicines or barcode..."
                className="w-56 xl:w-72 rounded-xl border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0D1824] pl-9 pr-3 py-1.5 text-xs text-mf-text dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none focus:ring-2 focus:ring-mf-accent/20 transition-all"
              />
            </form>

            {/* Current Date */}
            <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100/80 dark:bg-[#172A3A] text-[11px] font-medium text-mf-muted dark:text-slate-300">
              {todayFormatted}
            </span>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl border border-mf-border dark:border-[#243B52] text-mf-muted hover:text-mf-text dark:text-slate-300 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-[#172A3A] transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-mf-border dark:border-[#243B52] text-mf-muted hover:text-mf-text dark:text-slate-300 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-[#172A3A] transition-colors"
              >
                <Bell className="h-4 w-4" />
                {totalAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-mf-danger px-1 text-[10px] font-bold text-white">
                    {totalAlerts > 99 ? '99+' : totalAlerts}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] rounded-2xl shadow-modal overflow-hidden z-40"
                  >
                    <div className="px-4 py-3 border-b border-mf-border dark:border-[#1F3245] flex items-center justify-between">
                      <span className="text-xs font-semibold text-mf-text dark:text-white">
                        Pharmacy Alerts
                      </span>
                      <span className="text-[11px] text-mf-muted">
                        {alerts.low_stock} low • {alerts.expiring} expiry
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-mf-border/60 dark:divide-[#1F3245]">
                      {alerts.items.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-mf-muted">
                          All stock and expiry levels look healthy.
                        </div>
                      ) : (
                        alerts.items.map((a, idx) => (
                          <Link
                            key={idx}
                            to={a.to}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#172A3A] transition-colors"
                          >
                            <div
                              className={`mt-0.5 p-1.5 rounded-lg ${
                                a.type === 'low'
                                  ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300'
                                  : 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300'
                              }`}
                            >
                              {a.type === 'low' ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-mf-text dark:text-slate-100 truncate">
                                {a.title}
                              </p>
                              <p className="text-[11px] text-mf-muted mt-0.5">{a.subtitle}</p>
                            </div>
                          </Link>
                        ))
                      )}
                    </div>
                    <Link
                      to="/inventory"
                      onClick={() => setNotifOpen(false)}
                      className="block text-center py-2.5 text-xs font-semibold text-mf-accent hover:bg-teal-50/50 dark:hover:bg-teal-950/30 border-t border-mf-border dark:border-[#1F3245]"
                    >
                      Inspect Full Inventory
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-xl border border-mf-border dark:border-[#243B52] hover:bg-slate-50 dark:hover:bg-[#172A3A] transition-colors"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-mf-sidebar text-white text-xs font-bold">
                  {(user?.full_name || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-semibold text-mf-text dark:text-white max-w-[120px] truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-[10px] font-medium text-mf-accent uppercase tracking-wide">
                    {user?.role}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-mf-muted hidden sm:block" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] rounded-2xl shadow-modal overflow-hidden z-40"
                  >
                    <div className="px-4 py-3 border-b border-mf-border dark:border-[#1F3245]">
                      <p className="text-xs font-semibold text-mf-text dark:text-white truncate">{user?.full_name}</p>
                      <p className="text-[11px] text-mf-muted truncate">{user?.email}</p>
                    </div>
                    <div className="p-1.5">
                      <Link
                        to="/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-mf-text dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#172A3A]"
                      >
                        <Settings className="h-3.5 w-3.5 text-mf-muted" />
                        Profile & Settings
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/users"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-mf-text dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#172A3A]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-mf-muted" />
                          User Management
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>
        {mobileSearch && (
          <form onSubmit={handleGlobalSearch} className="md:hidden flex gap-2 p-3 bg-white dark:bg-[#111E2C] border-b border-mf-border dark:border-[#1F3245]">
            <input aria-label="Search medicines or barcode" autoFocus value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)} placeholder="Search medicines or barcode"
              className="min-w-0 flex-1 rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-mf-accent px-3 text-sm font-semibold text-white">Search</button>
          </form>
        )}

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          <div key={location.pathname} className="mf-page"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
