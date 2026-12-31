import { useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Pill,
  Receipt,
  TrendingUp,
  AlertTriangle,
  Clock,
  ShoppingCart,
  Plus,
  ShoppingBag,
  ArrowUpRight,
  BarChart3,
  ArrowRight,
  CalendarDays,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StatCard } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { formatCurrency, formatNumber, formatDateTime, formatDate } from '../utils/format';

const PIE_COLORS = ['#0D9488', '#14B8A6', '#172A3A', '#3B82F6', '#F59E0B', '#6366F1', '#16A34A', '#64748B'];

export default function DashboardPage() {
  const reducedMotion = useReducedMotion();
  const { settings, isAdmin, user } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [summary, setSummary] = useState(null);
  const [salesChart, setSalesChart] = useState([]);
  const [topMeds, setTopMeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [sumRes, chartRes, topRes] = await Promise.all([
          api.get('/dashboard/summary'),
          api.get('/dashboard/sales-chart'),
          api.get('/dashboard/top-medicines', { limit: 6 }),
        ]);
        if (!mounted) return;
        setSummary(sumRes.data);
        setSalesChart(
          (chartRes.data || []).map((r) => ({
            ...r,
            sales: Number(r.sales),
            purchases: Number(r.purchases),
            profit: Number(r.profit),
          }))
        );
        setTopMeds(
          (topRes.data || []).map((r) => ({
            ...r,
            shortName: r.medicine_name.length > 16 ? `${r.medicine_name.slice(0, 15)}…` : r.medicine_name,
            revenue: Number(r.revenue),
            units_sold: Number(r.units_sold),
          }))
        );
      } catch (err) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  const kpis = summary?.kpis || {};
  const categoryData = (summary?.category_distribution || []).map((c) => ({
    name: c.category,
    value: Number(c.value),
    units: Number(c.units),
  }));

  return (
    <div className="space-y-6">
      <section className="mf-hero rounded-[22px] px-6 py-7 sm:px-9 sm:py-8">
        <svg className="mf-hero-art" viewBox="0 0 440 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <pattern id="hero-grid" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M22 0H0V22" fill="none" stroke="#2DD4BF" strokeOpacity=".13" />
            </pattern>
            <linearGradient id="hero-glow" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#2DD4BF" stopOpacity=".24" />
              <stop offset="1" stopColor="#0D9488" stopOpacity=".02" />
            </linearGradient>
          </defs>
          <rect width="440" height="220" fill="url(#hero-grid)" />
          <g transform="translate(270 110) rotate(-25)" fill="none">
            {[52, 68, 84, 100, 116, 132].map(r => (
              <rect key={r} x={-r} y={-r * .65} width={r * 2} height={r * 1.3} rx={r * .6}
                stroke="#2DD4BF" strokeOpacity={r === 52 ? .75 : .32} strokeWidth="1.2" fill={r === 52 ? 'url(#hero-glow)' : 'none'} />
            ))}
            <path d="M-14 0H14 M0 -14V14" stroke="#2DD4BF" strokeWidth="4" strokeLinecap="round" />
            <circle cx="100" cy="0" r="4" fill="#2DD4BF" />
          </g>
        </svg>
        <div className="relative max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
            <CalendarDays className="h-4 w-4" />
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <h1 className="mt-3 text-[30px] sm:text-[38px] font-bold leading-tight tracking-[-0.045em]">
            Welcome back{user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 leading-relaxed">
            Your pharmacy at a glance. Track performance, inventory and upcoming priorities.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Link to="/sales/new">
              <Button className="bg-teal-400 text-[#101D2B] hover:bg-teal-300">
                <ShoppingCart className="h-4 w-4" />
                New sale <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            {isAdmin && (
              <>
                <Link to="/purchases/new">
                  <Button variant="secondary" className="bg-white/10 border-white/20 text-white hover:bg-white/15">
                    <ShoppingBag className="h-4 w-4" />
                    New Purchase
                  </Button>
                </Link>
                <Link to="/medicines/new">
                  <Button variant="secondary" className="bg-white/10 border-white/20 text-white hover:bg-white/15">
                    <Plus className="h-4 w-4" />
                    Add Medicine
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900/50 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Medicines"
          value={loading ? '—' : formatNumber(kpis.total_medicines)}
          subtitle={`${formatNumber(kpis.total_units)} total units on hand`}
          icon={Pill}
          accent="teal"
          delay={0}
        />
        <StatCard
          title="Total Sales"
          value={loading ? '—' : formatNumber(salesChart.reduce((sum, row) => sum + Number(row.sales_count || 0), 0))}
          subtitle="Invoices in the last 6 months"
          icon={Receipt}
          accent="navy"
          delay={0.04}
        />
        <StatCard
          title="Today's Revenue"
          value={loading ? '—' : formatCurrency(kpis.today_sales_revenue, sym)}
          subtitle={`${kpis.today_sales_count || 0} invoice(s) completed`}
          icon={TrendingUp}
          accent="green"
          delay={0.08}
        />
        <StatCard
          title="Low Stock Alerts"
          value={loading ? '—' : formatNumber(kpis.low_stock_count)}
          subtitle="At or below reorder level"
          icon={AlertTriangle}
          accent="amber"
          delay={0.12}
        />
        <StatCard
          title="Expiring Batches"
          value={loading ? '—' : formatNumber(kpis.expiring_count)}
          subtitle={`${kpis.expired_count || 0} expired • ${kpis.near_expiry_count || 0} within 60d`}
          icon={Clock}
          accent="red"
          delay={0.16}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Sales overview"
            subtitle="Monthly revenue and estimated gross profit over the last 6 months"
            action={
              <Link to="/reports" className="text-xs font-semibold text-mf-accent inline-flex items-center gap-1 hover:underline">
                Full Reports <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardBody className="h-[300px]">
            {loading ? (
              <div className="h-full rounded-xl bg-slate-100 dark:bg-[#172A3A] animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesChart} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0D9488" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0D9488" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" strokeOpacity={0.5} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${v}`} />
                  <Tooltip
                    formatter={(value) => formatCurrency(value, sym)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5EAF0',
                      boxShadow: '0 10px 25px rgba(16,29,43,0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area isAnimationActive={!reducedMotion} type="monotone" dataKey="sales" name="Sales Revenue" stroke="#0D9488" strokeWidth={2.5} fill="url(#salesFill)" />
                  <Area isAnimationActive={!reducedMotion} type="monotone" dataKey="profit" name="Est. Gross Profit" stroke="#16A34A" strokeWidth={2} fill="none" strokeDasharray="4 3" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Inventory by Category"
            subtitle="Retail stock value distribution"
          />
          <CardBody className="h-[300px] flex flex-col">
            {loading ? (
              <div className="h-full rounded-xl bg-slate-100 dark:bg-[#172A3A] animate-pulse" />
            ) : (
              <>
                <div className="flex-1 min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie isAnimationActive={!reducedMotion}
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={86}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {categoryData.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatCurrency(val, sym)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2 text-[11px]">
                  {categoryData.slice(0, 6).map((c, i) => (
                    <div key={c.name} className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                      />
                      <span className="text-mf-muted truncate">{c.name}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Charts Row 2 + Top Selling */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Sales & purchases" subtitle="Revenue compared with restock spending" />
          <CardBody className="h-[280px]">
            {loading ? <div className="h-full rounded-xl bg-slate-100 dark:bg-[#172A3A] animate-pulse" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesChart} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="#8493A3" strokeOpacity={0.18} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8493A3' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8493A3' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={v => formatCurrency(v, sym)} contentStyle={{ background: 'var(--mf-card)', color: 'var(--mf-text)', border: '1px solid var(--mf-border)', borderRadius: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar isAnimationActive={!reducedMotion} dataKey="sales" name="Sales" fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={24} />
                  <Bar isAnimationActive={!reducedMotion} dataKey="purchases" name="Purchases" fill="#647F98" radius={[5, 5, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Top-Selling Medicines"
            subtitle="Highest revenue-generating products across completed sales"
            action={<BarChart3 className="h-4 w-4 text-mf-muted" />}
          />
          <CardBody className="h-[280px]">
            {loading ? (
              <div className="h-full rounded-xl bg-slate-100 dark:bg-[#172A3A] animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topMeds} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" strokeOpacity={0.5} vertical={false} />
                  <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${v}`} />
                  <Tooltip
                    formatter={(val, name) => (name === 'Revenue' ? formatCurrency(val, sym) : val)}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E5EAF0', fontSize: '12px' }}
                  />
                  <Bar isAnimationActive={!reducedMotion} dataKey="revenue" name="Revenue" fill="#0D9488" radius={[8, 8, 0, 0]} maxBarSize={46} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <Card>
          <CardHeader
            title="Low-Stock Alerts"
            subtitle="Medicines needing replenishment"
            action={
              <Link to="/inventory" className="text-xs font-semibold text-mf-accent hover:underline">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(summary?.low_stock_alerts || []).length === 0 ? (
              <p className="p-5 text-xs text-mf-muted">No low-stock medicines right now.</p>
            ) : (
              (summary?.low_stock_alerts || []).map((m) => (
                <Link
                  key={m.medicine_id}
                  to={`/medicines/${m.medicine_id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-[#172A3A] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-mf-text dark:text-slate-100 truncate">
                      {m.medicine_name}
                    </p>
                    <p className="text-[11px] text-mf-muted truncate">
                      {m.category_name} • Reorder at {m.reorder_level}
                    </p>
                  </div>
                  <Badge variant={m.sellable_quantity === 0 ? 'danger' : 'warning'} dot>
                    {m.sellable_quantity === 0 ? 'Out' : `${m.sellable_quantity} left`}
                  </Badge>
                </Link>
              ))
            )}
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Recent Sales"
            subtitle="Latest POS transactions"
            action={
              <Link to="/sales" className="text-xs font-semibold text-mf-accent hover:underline">
                All sales
              </Link>
            }
          />
          <div className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(summary?.recent_sales || []).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-mf-text dark:text-white tabular-nums">
                    {s.invoice_number}
                  </p>
                  <p className="text-[11px] text-mf-muted truncate">
                    {s.customer_name} • {formatDateTime(s.sale_date)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-mf-text dark:text-white tabular-nums">
                    {formatCurrency(s.total_amount, sym)}
                  </p>
                  <span className="text-[10px] uppercase font-semibold text-mf-muted">
                    {s.payment_method}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Expiring Soon"
            subtitle="Expired or expiring within 60 days"
            action={
              <Link to="/inventory" className="text-xs font-semibold text-mf-accent hover:underline">
                Manage
              </Link>
            }
          />
          <div className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(summary?.expiring_alerts || []).map((b) => (
              <Link
                key={b.batch_id}
                to={`/medicines/${b.medicine_id}`}
                className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-[#172A3A] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-mf-text dark:text-white truncate">
                    {b.medicine_name}
                  </p>
                  <p className="text-[11px] text-mf-muted">
                    {b.batch_number} • {b.quantity} units • {formatDate(b.expiry_date)}
                  </p>
                </div>
                <Badge variant={b.expiry_status === 'expired' ? 'danger' : 'warning'}>
                  {b.days_to_expiry <= 0 ? 'Expired' : `${b.days_to_expiry}d`}
                </Badge>
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recent Purchases"
            subtitle="Latest supplier restock orders"
            action={
              <Link to="/purchases" className="text-xs font-semibold text-mf-accent hover:underline">
                All orders
              </Link>
            }
          />
          <div className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(summary?.recent_purchases || []).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-mf-text dark:text-white tabular-nums">
                    {p.purchase_number}
                  </p>
                  <p className="text-[11px] text-mf-muted truncate">
                    {p.supplier_name} • {p.item_count} item(s)
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-mf-text dark:text-white tabular-nums">
                    {formatCurrency(p.total_amount, sym)}
                  </p>
                  <span className="text-[10px] text-mf-muted">
                    {formatDate(p.purchase_date)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
