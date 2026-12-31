import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Trash2, Pill, ArrowUpDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Pagination, EmptyState, SkeletonRows, TableShell } from '../components/ui/Table';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/Modal';
import { formatCurrency, formatDate } from '../utils/format';

export default function MedicinesPage() {
  const { isAdmin, settings } = useAuth();
  const sym = settings?.currency_symbol || '$';
  const [searchParams, setSearchParams] = useSearchParams();

  const [medicines, setMedicines] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState('');
  const [manufacturerId, setManufacturerId] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [sort, setSort] = useState('name_asc');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null && q !== search) setSearch(q);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/categories/manufacturers')])
      .then(([catRes, mfgRes]) => {
        setCategories(catRes.data || []);
        setManufacturers(mfgRes.data || []);
      })
      .catch(() => {});
  }, []);

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/medicines', {
        search: debouncedSearch,
        category_id: categoryId,
        manufacturer_id: manufacturerId,
        stock_status: stockStatus,
        sort,
        page,
        limit: 12,
      });
      setMedicines(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryId, manufacturerId, stockStatus, sort, page]);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/medicines/${deleteTarget.medicine_id}`);
      toast.success(res.message || 'Medicine removed.');
      setDeleteTarget(null);
      loadMedicines();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setManufacturerId('');
    setStockStatus('');
    setSort('name_asc');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Medicines Catalog"
        subtitle="Manage pharmacy products, multi-batch pricing, barcodes, and reorder thresholds."
        actions={
          isAdmin && (
            <Link to="/medicines/new">
              <Button>
                <Plus className="h-4 w-4" />
                Add Medicine
              </Button>
            </Link>
          )
        }
      />

      <Card>
        {/* Filters Bar */}
        <div className="p-4 border-b border-mf-border dark:border-[#1F3245] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name, generic, barcode..."
              className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm text-mf-text dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none focus:ring-2 focus:ring-mf-accent/20"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
            className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm text-mf-text dark:text-slate-100 focus:border-mf-accent focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={manufacturerId}
            onChange={(e) => { setManufacturerId(e.target.value); setPage(1); }}
            className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm text-mf-text dark:text-slate-100 focus:border-mf-accent focus:outline-none"
          >
            <option value="">All Manufacturers</option>
            {manufacturers.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>

          <select
            value={stockStatus}
            onChange={(e) => { setStockStatus(e.target.value); setPage(1); }}
            className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm text-mf-text dark:text-slate-100 focus:border-mf-accent focus:outline-none"
          >
            <option value="">All Stock States</option>
            <option value="in_stock">In Stock</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>

          <div className="inline-flex items-center gap-1.5">
            <ArrowUpDown className="h-4 w-4 text-mf-muted" />
            <select
              value={sort}
              onChange={(e) => { setSort(e.target.value); setPage(1); }}
              className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm text-mf-text dark:text-slate-100 focus:border-mf-accent focus:outline-none"
            >
              <option value="name_asc">Name (A–Z)</option>
              <option value="name_desc">Name (Z–A)</option>
              <option value="price_asc">Price (Low → High)</option>
              <option value="price_desc">Price (High → Low)</option>
              <option value="quantity_asc">Stock (Low → High)</option>
              <option value="quantity_desc">Stock (High → Low)</option>
              <option value="expiry_asc">Expiry (Soonest)</option>
              <option value="expiry_desc">Expiry (Latest)</option>
            </select>
          </div>

          {(search || categoryId || manufacturerId || stockStatus || sort !== 'name_asc') && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear
            </Button>
          )}
        </div>

        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Medicine</th>
              <th className="px-4 py-3">Category / Mfg</th>
              <th className="px-4 py-3">Barcode</th>
              <th className="px-4 py-3 text-right">Sell Price</th>
              <th className="px-4 py-3 text-center">Batches</th>
              <th className="px-4 py-3 text-right">Sellable Qty</th>
              <th className="px-4 py-3">Nearest Expiry</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {loading ? (
              <SkeletonRows rows={6} cols={9} />
            ) : medicines.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    icon={Pill}
                    title="No medicines match your filters"
                    description="Try clearing your search or adding a new medicine to the catalog."
                    action={<Button variant="secondary" size="sm" onClick={resetFilters}>Reset Filters</Button>}
                  />
                </td>
              </tr>
            ) : (
              medicines.map((m) => {
                const expiry = m.nearest_expiry_date ? new Date(m.nearest_expiry_date) : null;
                const daysToExpiry = expiry ? Math.ceil((expiry.getTime() - Date.now()) / 86400000) : Infinity;
                const status =
                  Number(m.sellable_quantity) === 0 && Number(m.expired_quantity) > 0
                    ? { label: 'Expired', variant: 'danger' }
                    : Number(m.sellable_quantity) === 0
                    ? { label: 'Out of Stock', variant: 'danger' }
                    : m.sellable_quantity <= m.reorder_level
                    ? { label: 'Low Stock', variant: 'warning' }
                    : { label: 'In Stock', variant: 'success' };

                return (
                  <tr key={m.medicine_id} className="hover:bg-slate-50/60 dark:hover:bg-[#152536] transition-colors">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/medicines/${m.medicine_id}`}
                        className="font-semibold text-mf-text dark:text-white hover:text-mf-accent transition-colors"
                      >
                        {m.medicine_name}
                      </Link>
                      <div className="text-xs text-mf-muted flex items-center gap-1.5 mt-0.5">
                        <span>{m.generic_name}</span>
                        {m.requires_prescription && (
                          <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 text-[10px] font-bold">
                            Rx
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-xs font-medium text-mf-text dark:text-slate-200">{m.category_name}</div>
                      <div className="text-[11px] text-mf-muted">{m.manufacturer_name}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-mf-muted">
                      {m.barcode || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-mf-text dark:text-white">
                      {m.min_selling_price !== null
                        ? formatCurrency(m.min_selling_price, sym)
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variant="neutral">{m.batch_count}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <span className="font-semibold text-mf-text dark:text-white">{m.sellable_quantity}</span>
                      {m.expired_quantity > 0 && (
                        <span className="block text-[10px] text-mf-danger font-medium">
                          +{m.expired_quantity} expired
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-mf-muted tabular-nums">
                      {formatDate(m.nearest_expiry_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={status.variant} dot>{status.label}</Badge>
                        {Number(m.sellable_quantity) > 0 && daysToExpiry > 0 && daysToExpiry <= 60 && (
                          <Badge variant="warning">Near expiry</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/medicines/${m.medicine_id}`}>
                          <Button variant="ghost" size="icon" title="View Details">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        {isAdmin && (
                          <>
                            <Link to={`/medicines/${m.medicine_id}/edit`}>
                              <Button variant="ghost" size="icon" title="Edit Medicine">
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Delete Medicine"
                              onClick={() => setDeleteTarget(m)}
                              className="hover:text-mf-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </TableShell>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Medicine"
        confirmText="Delete Medicine"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.medicine_name}"? If it is linked to historical sales or purchases, it will be safely archived to preserve records.`
            : ''
        }
      />
    </div>
  );
}
