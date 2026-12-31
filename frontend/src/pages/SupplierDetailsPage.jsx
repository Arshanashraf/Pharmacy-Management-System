import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, MapPin, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, TableShell } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { formatCurrency, formatDate } from '../utils/format';

export default function SupplierDetailsPage() {
  const { id } = useParams();
  const { settings, isAdmin } = useAuth();
  const sym = settings?.currency_symbol || '$';
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/suppliers/${id}`)
      .then((res) => setSupplier(res.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-10 text-center text-sm text-mf-muted">Loading supplier...</div>;
  if (!supplier) return <div className="p-10 text-center text-sm text-mf-danger">Supplier not found.</div>;

  return (
    <div className="space-y-5">
      <PageHeader
        title={supplier.name}
        subtitle={`Contact: ${supplier.contact_person}`}
        actions={
          <>
            <Link to="/suppliers">
              <Button variant="secondary"><ArrowLeft className="h-4 w-4" />Back</Button>
            </Link>
            {isAdmin && supplier.is_active && (
              <Link to={`/purchases/new?supplier_id=${supplier.id}`}>
                <Button><ShoppingBag className="h-4 w-4" />New Purchase</Button>
              </Link>
            )}
          </>
        }
      />

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-5 sm:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-mf-text dark:text-white">Supplier Profile</h3>
            <Badge variant={supplier.is_active ? 'success' : 'neutral'} dot>
              {supplier.is_active ? 'Active Supplier' : 'Inactive (Historical Protected)'}
            </Badge>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs text-mf-muted">
            <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-mf-accent" />{supplier.phone}</div>
            <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-mf-accent" />{supplier.email || '—'}</div>
            <div className="flex items-start gap-2 sm:col-span-2"><MapPin className="h-4 w-4 text-mf-accent shrink-0" />{supplier.address || '—'}</div>
          </div>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase text-mf-muted">Total Purchased</p>
          <p className="text-2xl font-bold text-mf-accent mt-1 tabular-nums">
            {formatCurrency(supplier.total_purchased, sym)}
          </p>
          <p className="text-xs text-mf-muted mt-1">{supplier.purchase_count} confirmed order(s)</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Purchase History" subtitle="All historical restock orders linked to this supplier" />
        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">PO Number</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-center">Items / Units</th>
              <th className="px-4 py-3 text-right">Subtotal</th>
              <th className="px-4 py-3 text-right">Discount</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-5 py-3">Recorded By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(supplier.purchases || []).length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-8 text-center text-xs text-mf-muted">No purchase orders recorded yet.</td></tr>
            ) : (
              supplier.purchases.map((p) => (
                <tr key={p.id} className="text-xs">
                  <td className="px-5 py-3 font-mono font-semibold text-mf-text dark:text-white">{p.purchase_number}</td>
                  <td className="px-4 py-3 text-mf-muted">{formatDate(p.purchase_date)}</td>
                  <td className="px-4 py-3 text-center tabular-nums">{p.item_count} ({p.total_units}u)</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(p.subtotal, sym)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-600">-{formatCurrency(p.discount, sym)}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{formatCurrency(p.total_amount, sym)}</td>
                  <td className="px-5 py-3">{p.created_by}</td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>
      </Card>
    </div>
  );
}
