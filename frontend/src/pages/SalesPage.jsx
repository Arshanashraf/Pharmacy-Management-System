import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingCart, Printer, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Pagination, TableShell, SkeletonRows, EmptyState } from '../components/ui/Table';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import PrintInvoice from '../components/PrintInvoice';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function SalesPage() {
  const { settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [sales, setSales] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [invoiceSale, setInvoiceSale] = useState(null);

  const debouncedSearch = useDebounce(search, 300);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/sales', {
        search: debouncedSearch,
        payment_method: paymentMethod,
        start_date: startDate,
        end_date: endDate,
        page,
        limit: 15,
      });
      setSales(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, paymentMethod, startDate, endDate, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openInvoice = async (id) => {
    try {
      const res = await api.get(`/sales/${id}`);
      setInvoiceSale(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales History"
        subtitle="Inspect completed counter invoices, payment methods, and printable receipts."
        actions={
          <Link to="/sales/new">
            <Button><ShoppingCart className="h-4 w-4" />Open POS Checkout</Button>
          </Link>
        }
      />

      <Card>
        <div className="p-4 border-b border-mf-border dark:border-[#1F3245] flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search invoice number or customer..."
              className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none"
            />
          </div>
          <select
            value={paymentMethod}
            onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }}
            className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm"
          >
            <option value="">All Payments</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
          <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm" />
          <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm" />
        </div>

        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Invoice</th>
              <th className="px-4 py-3">Date & Time</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3 text-center">Items</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3 text-right">Discount</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Served By</th>
              <th className="px-5 py-3 text-right">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {loading ? (
              <SkeletonRows rows={6} cols={9} />
            ) : sales.length === 0 ? (
              <tr><td colSpan={9}><EmptyState icon={Receipt} title="No sales found" /></td></tr>
            ) : (
              sales.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-[#152536]">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-mf-text dark:text-white">{s.invoice_number}</td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted whitespace-nowrap">{formatDateTime(s.sale_date)}</td>
                  <td className="px-4 py-3.5 text-sm">
                    {s.customer_id ? (
                      <Link to={`/customers/${s.customer_id}`} className="font-medium hover:text-mf-accent">{s.customer_name}</Link>
                    ) : (
                      <span className="text-mf-muted">Walk-in Customer</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center text-xs tabular-nums">{s.item_count} ({s.total_units}u)</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={s.payment_method === 'card' ? 'info' : s.payment_method === 'cash' ? 'success' : 'neutral'}>
                      {s.payment_method.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs tabular-nums text-emerald-600">
                    {Number(s.discount) > 0 ? `-${formatCurrency(s.discount, sym)}` : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-bold tabular-nums">{formatCurrency(s.total_amount, sym)}</td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted">{s.served_by}</td>
                  <td className="px-5 py-3.5 text-right">
                    <Button variant="secondary" size="sm" onClick={() => openInvoice(s.id)}>
                      <Printer className="h-3.5 w-3.5" />Invoice
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      {invoiceSale && (
        <PrintInvoice sale={invoiceSale} settings={settings} onClose={() => setInvoiceSale(null)} />
      )}
    </div>
  );
}
