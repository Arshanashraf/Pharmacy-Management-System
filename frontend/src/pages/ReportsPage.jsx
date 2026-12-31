import { useReducedMotion } from 'framer-motion';
import { useEffect, useState, useCallback } from 'react';
import { Download, Printer, BarChart3, ShoppingBag, Boxes, Database, Play } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, TableShell } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { formatCurrency, formatDate, exportToCsv } from '../utils/format';

const TABS = [
  { id: 'sales', label: 'Sales & Profit', icon: BarChart3 },
  { id: 'purchases', label: 'Purchases & Suppliers', icon: ShoppingBag },
  { id: 'inventory', label: 'Inventory & Expiry', icon: Boxes },
  { id: 'adbms', label: 'ADBMS SQL Lab', icon: Database },
];

export default function ReportsPage() {
  const reducedMotion = useReducedMotion();
  const { settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [tab, setTab] = useState('sales');
  const [groupBy, setGroupBy] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [salesData, setSalesData] = useState(null);
  const [purchasesData, setPurchasesData] = useState(null);
  const [inventoryData, setInventoryData] = useState(null);
  const [adbmsCatalog, setAdbmsCatalog] = useState([]);
  const [adbmsResult, setAdbmsResult] = useState(null);
  const [runningSql, setRunningSql] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'sales') {
        const res = await api.get('/reports/sales', {
          start_date: startDate,
          end_date: endDate,
          group_by: groupBy,
        });
        setSalesData(res.data);
      } else if (tab === 'purchases') {
        const res = await api.get('/reports/purchases', { start_date: startDate, end_date: endDate });
        setPurchasesData(res.data);
      } else if (tab === 'inventory') {
        const res = await api.get('/reports/inventory');
        setInventoryData(res.data);
      } else if (tab === 'adbms') {
        const res = await api.get('/reports/adbms');
        setAdbmsCatalog(res.data || []);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, startDate, endDate, groupBy]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const runDemo = async (id) => {
    setRunningSql(true);
    try {
      const res = await api.get(`/reports/adbms/${id}`);
      setAdbmsResult(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunningSql(false);
    }
  };

  const handleExportCsv = () => {
    if (tab === 'sales' && salesData?.time_series) {
      exportToCsv(
        'mediflow-sales-report.csv',
        [
          { key: 'label', label: 'Period' },
          { key: 'transactions', label: 'Transactions' },
          { key: 'units_sold', label: 'Units Sold' },
          { key: 'revenue', label: 'Revenue' },
          { key: 'cogs', label: 'COGS' },
          { key: 'gross_profit', label: 'Est Gross Profit' },
        ],
        salesData.time_series
      );
      toast.success('Sales report exported.');
    } else if (tab === 'purchases' && purchasesData?.by_supplier) {
      exportToCsv(
        'mediflow-supplier-purchases.csv',
        [
          { key: 'supplier_name', label: 'Supplier' },
          { key: 'order_count', label: 'Orders' },
          { key: 'total_spend', label: 'Total Spend' },
          { key: 'avg_order_cost', label: 'Avg Order Cost' },
        ],
        purchasesData.by_supplier
      );
      toast.success('Purchases report exported.');
    } else if (tab === 'inventory' && inventoryData?.expiring_batches) {
      exportToCsv(
        'mediflow-expiring-batches.csv',
        [
          { key: 'medicine_name', label: 'Medicine' },
          { key: 'batch_number', label: 'Batch' },
          { key: 'quantity', label: 'Quantity' },
          { key: 'expiry_date', label: 'Expiry Date' },
          { key: 'at_risk_value', label: 'At-Risk Cost Value' },
          { key: 'expiry_status', label: 'Status' },
        ],
        inventoryData.expiring_batches
      );
      toast.success('Inventory expiry report exported.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & ADBMS SQL Lab"
        subtitle="Real PostgreSQL financial reports, CSV exports, printable views, and live SQL demonstrations."
        actions={
          <div className="flex gap-2 no-print">
            {tab !== 'adbms' && (
              <>
                <Button variant="secondary" onClick={handleExportCsv}>
                  <Download className="h-4 w-4" />Export CSV
                </Button>
                <Button variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />Print
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Tabs & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  tab === t.id
                    ? 'bg-mf-sidebar text-white shadow-sm'
                    : 'bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] text-mf-muted hover:text-mf-text'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {(tab === 'sales' || tab === 'purchases') && (
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'sales' && (
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#111E2C] px-3 py-1.5 text-xs font-medium"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            )}
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#111E2C] px-2.5 py-1.5 text-xs" />
            <span className="text-xs text-mf-muted">to</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#111E2C] px-2.5 py-1.5 text-xs" />
          </div>
        )}
      </div>

      {/* SALES REPORT */}
      {tab === 'sales' && salesData && !loading && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">Total Sales Revenue</p>
              <p className="text-2xl font-bold text-mf-accent tabular-nums mt-1">{formatCurrency(salesData.summary.total_revenue, sym)}</p>
              <p className="text-xs text-mf-muted mt-1">{salesData.summary.transactions} invoices • {salesData.summary.units_sold} units</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">Purchase Spend (Period)</p>
              <p className="text-2xl font-bold text-mf-text dark:text-white tabular-nums mt-1">{formatCurrency(salesData.summary.total_purchase_spend, sym)}</p>
              <p className="text-xs text-mf-muted mt-1">Restock orders confirmed</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">COGS (Sold Items)</p>
              <p className="text-2xl font-bold text-amber-600 tabular-nums mt-1">{formatCurrency(salesData.summary.total_cogs, sym)}</p>
              <p className="text-xs text-mf-muted mt-1">Cost snapshot at sale time</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">Estimated Gross Profit</p>
              <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-1">{formatCurrency(salesData.summary.estimated_gross_profit, sym)}</p>
              <p className="text-xs text-mf-muted mt-1">Revenue minus COGS</p>
            </Card>
          </div>

          <Card>
            <CardHeader title={`Revenue & Estimated Profit (${groupBy})`} />
            <CardBody className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(salesData.time_series || []).map((r) => ({ ...r, revenue: Number(r.revenue), gross_profit: Number(r.gross_profit), cogs: Number(r.cogs) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" strokeOpacity={0.5} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#718096' }} tickFormatter={(v) => `${sym}${v}`} />
                  <Tooltip formatter={(val) => formatCurrency(val, sym)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar isAnimationActive={!reducedMotion} dataKey="revenue" name="Revenue" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  <Bar isAnimationActive={!reducedMotion} dataKey="gross_profit" name="Est. Gross Profit" fill="#16A34A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          <div className="grid lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader title="Category-Wise Sales" />
              <TableShell>
                <thead>
                  <tr className="border-b border-mf-border dark:border-[#1F3245] text-[11px] uppercase text-mf-muted">
                    <th className="px-5 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Units</th>
                    <th className="px-3 py-2.5 text-right">Revenue</th>
                    <th className="px-5 py-2.5 text-right">Gross Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mf-border/60 dark:divide-[#1F3245] text-xs">
                  {(salesData.by_category || []).map((c) => (
                    <tr key={c.category_name}>
                      <td className="px-5 py-2.5 font-semibold">{c.category_name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.units_sold}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium">{formatCurrency(c.revenue, sym)}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums text-emerald-600 font-semibold">{formatCurrency(c.gross_profit, sym)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            </Card>

            <Card>
              <CardHeader title="Customer Purchase Summary" />
              <TableShell>
                <thead>
                  <tr className="border-b border-mf-border dark:border-[#1F3245] text-[11px] uppercase text-mf-muted">
                    <th className="px-5 py-2.5">Customer</th>
                    <th className="px-3 py-2.5 text-center">Orders</th>
                    <th className="px-3 py-2.5 text-right">Avg Order</th>
                    <th className="px-5 py-2.5 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mf-border/60 dark:divide-[#1F3245] text-xs">
                  {(salesData.by_customer || []).slice(0, 10).map((c) => (
                    <tr key={c.customer_name}>
                      <td className="px-5 py-2.5 font-semibold">{c.customer_name}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.order_count}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-mf-muted">{formatCurrency(c.avg_order, sym)}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums font-bold">{formatCurrency(c.total_spent, sym)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            </Card>
          </div>
        </div>
      )}

      {/* PURCHASES REPORT */}
      {tab === 'purchases' && purchasesData && !loading && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-4">
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">Confirmed Purchase Orders</p>
              <p className="text-2xl font-bold mt-1 tabular-nums">{purchasesData.summary.purchase_orders}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">Total Purchase Cost</p>
              <p className="text-2xl font-bold text-mf-accent mt-1 tabular-nums">{formatCurrency(purchasesData.summary.total_purchases, sym)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">Average Order Cost</p>
              <p className="text-2xl font-bold mt-1 tabular-nums">{formatCurrency(purchasesData.summary.avg_order_cost, sym)}</p>
            </Card>
          </div>

          <Card>
            <CardHeader title="Supplier Purchase Summary" />
            <TableShell>
              <thead>
                <tr className="border-b border-mf-border dark:border-[#1F3245] text-[11px] uppercase text-mf-muted">
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-4 py-3 text-center">Orders</th>
                  <th className="px-4 py-3 text-right">Avg Order</th>
                  <th className="px-4 py-3 text-right">Total Spend</th>
                  <th className="px-4 py-3">Last Purchase</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mf-border/60 dark:divide-[#1F3245] text-xs">
                {(purchasesData.by_supplier || []).map((s) => (
                  <tr key={s.supplier_id}>
                    <td className="px-5 py-3 font-semibold">{s.supplier_name}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{s.order_count}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-mf-muted">{formatCurrency(s.avg_order_cost, sym)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatCurrency(s.total_spend, sym)}</td>
                    <td className="px-4 py-3 text-mf-muted">{formatDate(s.last_purchase_date)}</td>
                    <td className="px-5 py-3"><Badge variant={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'Active' : 'Inactive'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        </div>
      )}

      {/* INVENTORY REPORT */}
      {tab === 'inventory' && inventoryData && !loading && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-[11px] uppercase font-semibold text-mf-muted">Sellable Units</p>
              <p className="text-2xl font-bold mt-1 tabular-nums">{inventoryData.summary.sellable_units}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] uppercase font-semibold text-mf-muted">Expired Units</p>
              <p className="text-2xl font-bold text-mf-danger mt-1 tabular-nums">{inventoryData.summary.expired_units}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] uppercase font-semibold text-mf-muted">Inventory Cost Value</p>
              <p className="text-2xl font-bold mt-1 tabular-nums">{formatCurrency(inventoryData.summary.total_cost_value, sym)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] uppercase font-semibold text-mf-muted">Retail Valuation</p>
              <p className="text-2xl font-bold text-mf-accent mt-1 tabular-nums">{formatCurrency(inventoryData.summary.total_retail_value, sym)}</p>
            </Card>
          </div>

          <Card>
            <CardHeader title="Expiring & Expired Batches (90-Day Window)" />
            <TableShell>
              <thead>
                <tr className="border-b border-mf-border dark:border-[#1F3245] text-[11px] uppercase text-mf-muted">
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3 text-right">At-Risk Cost</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mf-border/60 dark:divide-[#1F3245] text-xs">
                {(inventoryData.expiring_batches || []).map((b) => (
                  <tr key={`${b.medicine_name}-${b.batch_number}`}>
                    <td className="px-5 py-3 font-semibold">{b.medicine_name}</td>
                    <td className="px-4 py-3 font-mono">{b.batch_number}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{b.quantity}</td>
                    <td className="px-4 py-3">{formatDate(b.expiry_date)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCurrency(b.at_risk_value, sym)}</td>
                    <td className="px-5 py-3">
                      <Badge variant={b.expiry_status === 'expired' ? 'danger' : 'warning'}>
                        {b.expiry_status === 'expired' ? 'Expired' : `${b.days_to_expiry}d left`}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        </div>
      )}

      {/* ADBMS LIVE SQL LAB */}
      {tab === 'adbms' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2.5">
            {adbmsCatalog.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => runDemo(q.id)}
                className={`w-full text-left rounded-2xl border p-4 transition-all bg-white dark:bg-[#111E2C] hover:border-mf-accent ${
                  adbmsResult?.id === q.id
                    ? 'border-mf-accent ring-1 ring-mf-accent/30'
                    : 'border-mf-border dark:border-[#1F3245]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <Badge variant="teal">{q.category}</Badge>
                  <Play className="h-3.5 w-3.5 text-mf-accent" />
                </div>
                <p className="text-sm font-semibold text-mf-text dark:text-white">{q.title}</p>
                <p className="text-xs text-mf-muted mt-0.5">{q.description}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            <Card className="sticky top-20 overflow-hidden">
              <CardHeader
                title={adbmsResult ? adbmsResult.title : 'Select an ADBMS Query'}
                subtitle={
                  adbmsResult
                    ? `${adbmsResult.rowCount} row(s) returned in ${adbmsResult.elapsedMs}ms directly from PostgreSQL`
                    : 'Click any query on the left to execute live SQL against the database.'
                }
              />
              {adbmsResult && (
                <div className="space-y-4 p-5">
                  <pre className="rounded-xl bg-[#0D1824] text-teal-200 p-4 text-xs overflow-x-auto font-mono leading-relaxed">
                    {adbmsResult.sql}
                  </pre>

                  <div className="border border-mf-border dark:border-[#1F3245] rounded-xl overflow-hidden">
                    <TableShell>
                      <thead>
                        <tr className="bg-slate-50 dark:bg-[#0D1824] border-b border-mf-border dark:border-[#1F3245] text-[11px] font-semibold uppercase text-mf-muted">
                          {adbmsResult.columns.map((col) => (
                            <th key={col} className="px-3.5 py-2.5 whitespace-nowrap">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-mf-border/60 dark:divide-[#1F3245] text-xs">
                        {runningSql ? (
                          <tr><td colSpan={adbmsResult.columns.length} className="p-6 text-center text-mf-muted">Executing query...</td></tr>
                        ) : adbmsResult.rows.length === 0 ? (
                          <tr><td colSpan={adbmsResult.columns.length} className="p-6 text-center text-mf-muted">0 rows returned.</td></tr>
                        ) : (
                          adbmsResult.rows.map((row, idx) => (
                            <tr key={idx}>
                              {adbmsResult.columns.map((col) => (
                                <td key={col} className="px-3.5 py-2 whitespace-nowrap font-mono text-[11px]">
                                  {row[col] === null || row[col] === undefined ? 'NULL' : String(row[col])}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </TableShell>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
