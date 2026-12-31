import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Pagination, TableShell, SkeletonRows, EmptyState } from '../components/ui/Table';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { formatCurrency, formatDate } from '../utils/format';

export default function PurchasesPage() {
  const { isAdmin, settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState(null);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    api.get('/suppliers', { limit: 100 }).then((r) => setSuppliers(r.data || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/purchases', {
        search: debouncedSearch,
        supplier_id: supplierId,
        start_date: startDate,
        end_date: endDate,
        page,
        limit: 15,
      });
      setPurchases(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, supplierId, startDate, endDate, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetails = async (id) => {
    try {
      const res = await api.get(`/purchases/${id}`);
      setDetail(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchases"
        subtitle="Supplier purchase orders with atomic batch creation and inventory movement logging."
        actions={
          isAdmin && (
            <Link to="/purchases/new">
              <Button><Plus className="h-4 w-4" />New Purchase</Button>
            </Link>
          )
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
              placeholder="Search PO number or supplier..."
              className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none"
            />
          </div>
          <select
            value={supplierId}
            onChange={(e) => { setSupplierId(e.target.value); setPage(1); }}
            className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm"
          >
            <option value="">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}{!s.is_active ? ' (Inactive)' : ''}</option>
            ))}
          </select>
          <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm" />
          <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm" />
        </div>

        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">PO Number</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-center">Items / Units</th>
              <th className="px-4 py-3 text-right">Total Cost</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created By</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {loading ? (
              <SkeletonRows rows={6} cols={8} />
            ) : purchases.length === 0 ? (
              <tr><td colSpan={8}><EmptyState icon={ShoppingBag} title="No purchases found" /></td></tr>
            ) : (
              purchases.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-[#152536]">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-mf-text dark:text-white">{p.purchase_number}</td>
                  <td className="px-4 py-3.5 text-sm font-medium">
                    <Link to={`/suppliers/${p.supplier_id}`} className="hover:text-mf-accent">{p.supplier_name}</Link>
                    {!p.supplier_active && <span className="ml-1.5 text-[10px] text-mf-muted">(inactive)</span>}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted">{formatDate(p.purchase_date)}</td>
                  <td className="px-4 py-3.5 text-center text-xs tabular-nums">{p.item_count} ({p.total_units}u)</td>
                  <td className="px-4 py-3.5 text-right font-bold tabular-nums">{formatCurrency(p.total_amount, sym)}</td>
                  <td className="px-4 py-3.5"><Badge variant="success" dot>{p.status}</Badge></td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted">{p.created_by}</td>
                  <td className="px-5 py-3.5 text-right">
                    <Button variant="ghost" size="sm" onClick={() => openDetails(p.id)}>
                      <Eye className="h-3.5 w-3.5" />View
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>
        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Purchase Order ${detail.purchase_number}` : ''}
        subtitle={detail ? `${detail.supplier_name} • ${formatDate(detail.purchase_date)}` : ''}
        size="lg"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-[#0D1824] p-4 rounded-xl">
              <div><span className="text-mf-muted">Contact:</span> <strong>{detail.contact_person}</strong></div>
              <div><span className="text-mf-muted">Phone:</span> <strong>{detail.supplier_phone}</strong></div>
              <div><span className="text-mf-muted">Logged By:</span> <strong>{detail.created_by}</strong></div>
            </div>
            <TableShell>
              <thead>
                <tr className="border-b border-mf-border dark:border-[#1F3245] text-[11px] uppercase text-mf-muted">
                  <th className="py-2">Medicine</th>
                  <th className="py-2">Batch</th>
                  <th className="py-2">Expiry</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Cost</th>
                  <th className="py-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mf-border/60 dark:divide-[#1F3245] text-xs">
                {(detail.items || []).map((it) => (
                  <tr key={it.id}>
                    <td className="py-2.5 font-semibold">{it.medicine_name}</td>
                    <td className="py-2.5 font-mono">{it.batch_number}</td>
                    <td className="py-2.5 text-mf-muted">{formatDate(it.expiry_date)}</td>
                    <td className="py-2.5 text-right tabular-nums">{it.quantity}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatCurrency(it.unit_cost, sym)}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{formatCurrency(it.line_total, sym)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <div className="flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-mf-muted">Subtotal</span><span className="tabular-nums">{formatCurrency(detail.subtotal, sym)}</span></div>
                <div className="flex justify-between"><span className="text-mf-muted">Discount</span><span className="tabular-nums text-emerald-600">-{formatCurrency(detail.discount, sym)}</span></div>
                <div className="flex justify-between pt-2 border-t border-mf-border dark:border-[#1F3245] text-sm font-bold">
                  <span>Total Cost</span><span className="tabular-nums text-mf-accent">{formatCurrency(detail.total_amount, sym)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
