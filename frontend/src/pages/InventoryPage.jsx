import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, Boxes, AlertTriangle, Clock, History } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Pagination, SkeletonRows, TableShell, EmptyState } from '../components/ui/Table';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input, Select, Textarea } from '../components/ui/Input';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  getBatchStatusMeta,
  getMovementTypeMeta,
} from '../utils/format';

const TABS = [
  { id: 'all', label: 'All Batches', icon: Boxes },
  { id: 'low', label: 'Low Stock', icon: AlertTriangle },
  { id: 'out', label: 'Out of Stock', icon: AlertTriangle },
  { id: 'near_expiry', label: 'Near Expiry (60d)', icon: Clock },
  { id: 'expired', label: 'Expired Batches', icon: Clock },
  { id: 'movements', label: 'Movement History', icon: History },
];

export default function InventoryPage() {
  const { isAdmin, settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjForm, setAdjForm] = useState({
    movement_type: 'adjustment_out',
    quantity: '',
    reason: '',
  });
  const [savingAdj, setSavingAdj] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'movements') {
        const res = await api.get('/inventory/movements', { page, limit: 25 });
        setRows(res.data || []);
        setPagination(res.pagination);
      } else {
        const res = await api.get('/inventory', {
          status: tab,
          search: debouncedSearch,
          page,
          limit: 20,
        });
        setRows(res.data || []);
        setStats(res.stats);
        setPagination(res.pagination);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdjust = (batch) => {
    setAdjustTarget(batch);
    setAdjForm({
      movement_type: batch.status === 'expired' ? 'expired_writeoff' : 'adjustment_in',
      quantity: batch.status === 'expired' ? String(batch.quantity) : '',
      reason: batch.status === 'expired' ? 'Expired batch disposal write-off' : '',
    });
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSavingAdj(true);
    try {
      await api.post('/inventory/adjust', {
        medicine_batch_id: adjustTarget.batch_id,
        movement_type: adjForm.movement_type,
        quantity: Number(adjForm.quantity),
        reason: adjForm.reason.trim(),
      });
      toast.success('Inventory adjusted and logged in audit trail.');
      setAdjustTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingAdj(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory & Batch Control"
        subtitle="Track stock levels, expired/near-expiry batches, manual adjustments, and movement ledger."
      />

      {/* Quick Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'Active Batches', value: formatNumber(stats.total_batches), color: 'text-mf-text dark:text-white' },
            { label: 'Total Units', value: formatNumber(stats.total_units), color: 'text-mf-text dark:text-white' },
            { label: 'Cost Value', value: formatCurrency(stats.total_cost_value, sym), color: 'text-mf-accent' },
            { label: 'Near Expiry', value: formatNumber(stats.near_expiry_batches), color: 'text-amber-600' },
            { label: 'Expired Batches', value: formatNumber(stats.expired_batches), color: 'text-mf-danger' },
          ].map((s) => (
            <Card key={s.label} className="px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase text-mf-muted">{s.label}</p>
              <p className={`text-xl font-bold tabular-nums mt-1 ${s.color}`}>{s.value}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => { setTab(t.id); setPage(1); }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-mf-sidebar text-white shadow-sm'
                  : 'bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] text-mf-muted hover:text-mf-text dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <Card>
        {tab !== 'movements' && (
          <div className="p-4 border-b border-mf-border dark:border-[#1F3245]">
            <div className="relative max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search medicine, barcode, or batch number..."
                className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none"
              />
            </div>
          </div>
        )}

        <TableShell>
          {tab === 'movements' ? (
            <>
              <thead>
                <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
                  <th className="px-5 py-3">Date & Time</th>
                  <th className="px-4 py-3">Medicine / Batch</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Qty Change</th>
                  <th className="px-4 py-3 text-right">Before → After</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-5 py-3">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
                {loading ? (
                  <SkeletonRows rows={6} cols={7} />
                ) : rows.length === 0 ? (
                  <tr><td colSpan={7}><EmptyState title="No movements recorded" /></td></tr>
                ) : (
                  rows.map((mv) => {
                    const meta = getMovementTypeMeta(mv.movement_type);
                    return (
                      <tr key={mv.id} className="text-xs hover:bg-slate-50/60 dark:hover:bg-[#152536]">
                        <td className="px-5 py-3 text-mf-muted whitespace-nowrap">{formatDateTime(mv.created_at)}</td>
                        <td className="px-4 py-3">
                          <Link to={`/medicines/${mv.medicine_id}`} className="font-semibold text-mf-text dark:text-white hover:text-mf-accent">
                            {mv.medicine_name}
                          </Link>
                          <div className="font-mono text-[11px] text-mf-muted">{mv.batch_number}</div>
                        </td>
                        <td className="px-4 py-3"><Badge variant={meta.variant}>{meta.label}</Badge></td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">
                          {meta.sign}{mv.quantity}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-mf-muted">
                          {mv.previous_quantity} → <span className="font-semibold text-mf-text dark:text-white">{mv.new_quantity}</span>
                        </td>
                        <td className="px-4 py-3 text-mf-muted max-w-xs truncate">{mv.reason}</td>
                        <td className="px-5 py-3">{mv.performed_by || 'System'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </>
          ) : (
            <>
              <thead>
                <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-4 py-3">Batch No.</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Cost / Sell</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
                {loading ? (
                  <SkeletonRows rows={6} cols={7} />
                ) : rows.length === 0 ? (
                  <tr><td colSpan={7}><EmptyState title="No batches found for this filter" /></td></tr>
                ) : (
                  rows.map((b) => {
                    const st = getBatchStatusMeta(b.status);
                    return (
                      <tr key={b.batch_id} className="hover:bg-slate-50/60 dark:hover:bg-[#152536] transition-colors">
                        <td className="px-5 py-3.5">
                          <Link to={`/medicines/${b.medicine_id}`} className="font-semibold text-mf-text dark:text-white hover:text-mf-accent">
                            {b.medicine_name}
                          </Link>
                          <div className="text-xs text-mf-muted">{b.category_name} • {b.generic_name}</div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs">{b.batch_number}</td>
                        <td className="px-4 py-3.5 text-right font-bold tabular-nums">
                          {b.quantity} <span className="text-[11px] font-normal text-mf-muted">{b.unit}</span>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs tabular-nums">
                          <div className="text-mf-muted">{formatCurrency(b.purchase_price, sym)}</div>
                          <div className="font-semibold text-mf-text dark:text-white">{formatCurrency(b.selling_price, sym)}</div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <div>{formatDate(b.expiry_date)}</div>
                          <div className={`text-[10px] font-medium ${b.days_to_expiry <= 0 ? 'text-mf-danger' : b.days_to_expiry <= 60 ? 'text-amber-600' : 'text-mf-muted'}`}>
                            {b.days_to_expiry <= 0 ? `Expired ${Math.abs(b.days_to_expiry)}d ago` : `${b.days_to_expiry}d left`}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={st.variant} dot>{st.label}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {isAdmin && (
                            <Button variant="secondary" size="sm" onClick={() => openAdjust(b)}>
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                              Adjust
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </>
          )}
        </TableShell>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Batch Inventory"
        subtitle={
          adjustTarget
            ? `${adjustTarget.medicine_name} • Batch ${adjustTarget.batch_number} (Current: ${adjustTarget.quantity} units)`
            : ''
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustTarget(null)}>Cancel</Button>
            <Button type="submit" form="adj-form" loading={savingAdj}>Confirm Adjustment</Button>
          </>
        }
      >
        <form id="adj-form" onSubmit={handleAdjust} className="space-y-4">
          <Select
            label="Adjustment Type"
            value={adjForm.movement_type}
            onChange={(e) => setAdjForm({ ...adjForm, movement_type: e.target.value })}
          >
            <option value="adjustment_in">Stock Increase (+ Count Reconciliation)</option>
            <option value="return">Customer Return (+ Stock In)</option>
            <option value="adjustment_out">Stock Decrease (- Damaged/Missing)</option>
            <option value="expired_writeoff">Expired Stock Write-off (- Disposal)</option>
          </Select>
          <Input
            label="Quantity"
            type="number"
            min="1"
            value={adjForm.quantity}
            onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
            required
          />
          <Textarea
            label="Reason (Logged in Audit Ledger)"
            placeholder="Describe why stock is being adjusted..."
            value={adjForm.reason}
            onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
            required
          />
        </form>
      </Modal>
    </div>
  );
}
