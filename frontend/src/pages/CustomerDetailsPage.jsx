import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, MapPin, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, TableShell } from '../components/ui/Table';
import { Card, CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import PrintInvoice from '../components/PrintInvoice';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function CustomerDetailsPage() {
  const { id } = useParams();
  const { settings } = useAuth();
  const sym = settings?.currency_symbol || '$';
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [invoiceSale, setInvoiceSale] = useState(null);

  useEffect(() => {
    api
      .get(`/customers/${id}`)
      .then((res) => setCustomer(res.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const openInvoice = async (saleId) => {
    try {
      const res = await api.get(`/sales/${saleId}`);
      setInvoiceSale(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <div className="p-10 text-center text-sm text-mf-muted">Loading customer...</div>;
  if (!customer) return <div className="p-10 text-center text-sm text-mf-danger">Customer not found.</div>;

  return (
    <div className="space-y-5">
      <PageHeader
        title={customer.full_name}
        subtitle="Customer profile and invoice history"
        actions={
          <Link to="/customers">
            <Button variant="secondary"><ArrowLeft className="h-4 w-4" />Back</Button>
          </Link>
        }
      />

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-5 sm:col-span-2 space-y-2.5 text-xs text-mf-muted">
          <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-mf-accent" />{customer.phone || '—'}</div>
          <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-mf-accent" />{customer.email || '—'}</div>
          <div className="flex items-start gap-2"><MapPin className="h-4 w-4 text-mf-accent shrink-0" />{customer.address || '—'}</div>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase text-mf-muted">Lifetime Spend</p>
          <p className="text-2xl font-bold text-mf-accent mt-1 tabular-nums">{formatCurrency(customer.total_spent, sym)}</p>
          <p className="text-xs text-mf-muted mt-1">
            {customer.purchase_count} order(s) • Avg {formatCurrency(customer.avg_order_value, sym)}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Purchase History" />
        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Invoice</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-center">Items</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-5 py-3 text-right">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245] text-xs">
            {(customer.sales || []).length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-8 text-center text-mf-muted">No completed purchases yet.</td></tr>
            ) : (
              customer.sales.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 font-mono font-semibold">{s.invoice_number}</td>
                  <td className="px-4 py-3 text-mf-muted">{formatDateTime(s.sale_date)}</td>
                  <td className="px-4 py-3 text-center tabular-nums">{s.item_count} ({s.total_units}u)</td>
                  <td className="px-4 py-3"><Badge variant="info">{s.payment_method.toUpperCase()}</Badge></td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{formatCurrency(s.total_amount, sym)}</td>
                  <td className="px-5 py-3 text-right">
                    <Button variant="secondary" size="sm" onClick={() => openInvoice(s.id)}>
                      <Printer className="h-3.5 w-3.5" />Print
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>
      </Card>

      {invoiceSale && (
        <PrintInvoice sale={invoiceSale} settings={settings} onClose={() => setInvoiceSale(null)} />
      )}
    </div>
  );
}
