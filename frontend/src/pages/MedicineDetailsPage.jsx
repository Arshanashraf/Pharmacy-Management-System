import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Layers, History } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, TableShell } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getBatchStatusMeta,
  getMovementTypeMeta,
} from '../utils/format';

export default function MedicineDetailsPage() {
  const { id } = useParams();
  const { isAdmin, settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [med, setMed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [batchModal, setBatchModal] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);
  const [batchForm, setBatchForm] = useState({
    batch_number: '',
    purchase_price: '',
    selling_price: '',
    quantity: '',
    manufacturing_date: '',
    expiry_date: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/medicines/${id}`);
      setMed(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setSavingBatch(true);
    try {
      await api.post(`/medicines/${id}/batches`, {
        batch_number: batchForm.batch_number.trim(),
        purchase_price: Number(batchForm.purchase_price),
        selling_price: Number(batchForm.selling_price),
        quantity: Number(batchForm.quantity),
        manufacturing_date: batchForm.manufacturing_date,
        expiry_date: batchForm.expiry_date,
      });
      toast.success('New batch added.');
      setBatchModal(false);
      setBatchForm({
        batch_number: '',
        purchase_price: '',
        selling_price: '',
        quantity: '',
        manufacturing_date: '',
        expiry_date: '',
      });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingBatch(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-mf-muted">Loading medicine details...</div>;
  }
  if (!med) {
    return <div className="p-10 text-center text-sm text-mf-danger">Medicine not found.</div>;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={med.name}
        subtitle={`${med.generic_name} • ${med.category_name} • ${med.manufacturer_name}`}
        actions={
          <>
            <Link to="/medicines">
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            </Link>
            {isAdmin && (
              <>
                <Button variant="secondary" onClick={() => setBatchModal(true)}>
                  <Plus className="h-4 w-4" />
                  Add Batch
                </Button>
                <Link to={`/medicines/${id}/edit`}>
                  <Button>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                </Link>
              </>
            )}
          </>
        }
      />

      {/* Metadata & KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-mf-muted uppercase">Sellable Stock</p>
          <p className="text-2xl font-bold text-mf-text dark:text-white mt-1 tabular-nums">
            {med.sellable_quantity ?? 0} <span className="text-xs font-normal text-mf-muted">{med.unit}(s)</span>
          </p>
          <p className="text-xs text-mf-muted mt-1">
            Reorder level: {med.reorder_level} • Expired: {med.expired_quantity ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-mf-muted uppercase">Batch Count</p>
          <p className="text-2xl font-bold text-mf-text dark:text-white mt-1 tabular-nums">
            {med.batch_count ?? 0}
          </p>
          <p className="text-xs text-mf-muted mt-1">
            Nearest expiry: {formatDate(med.nearest_expiry_date)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-mf-muted uppercase">Price Range</p>
          <p className="text-2xl font-bold text-mf-accent mt-1 tabular-nums">
            {med.min_selling_price ? formatCurrency(med.min_selling_price, sym) : '—'}
          </p>
          <p className="text-xs text-mf-muted mt-1">
            Avg: {med.avg_selling_price ? formatCurrency(med.avg_selling_price, sym) : '—'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-mf-muted uppercase">Stock Valuation</p>
          <p className="text-2xl font-bold text-mf-text dark:text-white mt-1 tabular-nums">
            {formatCurrency(med.inventory_retail_value, sym)}
          </p>
          <p className="text-xs text-mf-muted mt-1">
            Cost: {formatCurrency(med.inventory_cost_value, sym)}
          </p>
        </Card>
      </div>

      <Card>
        <CardBody className="grid sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-mf-muted uppercase font-semibold">Barcode</p>
            <p className="font-mono mt-0.5">{med.barcode || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-mf-muted uppercase font-semibold">Prescription</p>
            <div className="mt-1">
              <Badge variant={med.requires_prescription ? 'info' : 'neutral'}>
                {med.requires_prescription ? 'Rx Required' : 'OTC'}
              </Badge>
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-mf-muted uppercase font-semibold">Description</p>
            <p className="text-xs text-mf-text dark:text-slate-300 mt-1 leading-relaxed">
              {med.description || 'No description provided.'}
            </p>
          </div>
        </CardBody>
      </Card>

      {/* Batches */}
      <Card>
        <CardHeader
          title="Medicine Batches"
          subtitle="Multiple batches tracked separately by expiry date, cost price, and stock quantity"
          action={<Layers className="h-4 w-4 text-mf-muted" />}
        />
        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Batch Number</th>
              <th className="px-4 py-3 text-right">Purchase Price</th>
              <th className="px-4 py-3 text-right">Selling Price</th>
              <th className="px-4 py-3 text-right">Quantity</th>
              <th className="px-4 py-3">Mfg Date</th>
              <th className="px-4 py-3">Expiry Date</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(med.batches || []).length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-xs text-mf-muted">
                  No batches registered yet. Add a batch or create a purchase order.
                </td>
              </tr>
            ) : (
              med.batches.map((b) => {
                const st = getBatchStatusMeta(b.batch_status);
                return (
                  <tr key={b.id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-mf-text dark:text-white">
                      {b.batch_number}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs">
                      {formatCurrency(b.purchase_price, sym)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold">
                      {formatCurrency(b.selling_price, sym)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold">
                      {b.quantity}
                    </td>
                    <td className="px-4 py-3 text-xs text-mf-muted">{formatDate(b.manufacturing_date)}</td>
                    <td className="px-4 py-3 text-xs">
                      <div>{formatDate(b.expiry_date)}</div>
                      <div className="text-[10px] text-mf-muted">
                        {b.days_to_expiry <= 0 ? `${Math.abs(b.days_to_expiry)}d ago` : `in ${b.days_to_expiry}d`}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={st.variant} dot>{st.label}</Badge>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </TableShell>
      </Card>

      {/* Movements */}
      <Card>
        <CardHeader
          title="Recent Inventory Movements"
          subtitle="Immutable audit ledger for this medicine"
          action={<History className="h-4 w-4 text-mf-muted" />}
        />
        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-4 py-3">Batch</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3 text-right">Change</th>
              <th className="px-4 py-3 text-right">Before → After</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-5 py-3">By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {(med.recent_movements || []).length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-xs text-mf-muted">
                  No inventory movements recorded yet.
                </td>
              </tr>
            ) : (
              med.recent_movements.map((mv) => {
                const meta = getMovementTypeMeta(mv.movement_type);
                return (
                  <tr key={mv.id} className="text-xs">
                    <td className="px-5 py-3 text-mf-muted whitespace-nowrap">{formatDateTime(mv.created_at)}</td>
                    <td className="px-4 py-3 font-mono">{mv.batch_number}</td>
                    <td className="px-4 py-3"><Badge variant={meta.variant}>{meta.label}</Badge></td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">
                      {meta.sign}{mv.quantity}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-mf-muted">
                      {mv.previous_quantity} → <span className="text-mf-text dark:text-white font-semibold">{mv.new_quantity}</span>
                    </td>
                    <td className="px-4 py-3 text-mf-muted">{mv.reason}</td>
                    <td className="px-5 py-3">{mv.performed_by || 'System'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </TableShell>
      </Card>

      <Modal
        open={batchModal}
        onClose={() => setBatchModal(false)}
        title="Add New Medicine Batch"
        subtitle={`Create a new batch record under ${med.name}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setBatchModal(false)}>Cancel</Button>
            <Button type="submit" form="add-batch-form" loading={savingBatch}>Save Batch</Button>
          </>
        }
      >
        <form id="add-batch-form" onSubmit={handleAddBatch} className="grid sm:grid-cols-2 gap-4">
          <Input
            wrapperClassName="sm:col-span-2"
            label="Batch Number"
            placeholder="e.g., BTH-2026-09"
            value={batchForm.batch_number}
            onChange={(e) => setBatchForm({ ...batchForm, batch_number: e.target.value })}
            required
          />
          <Input
            label="Purchase Price"
            type="number"
            min="0"
            step="0.01"
            value={batchForm.purchase_price}
            onChange={(e) => setBatchForm({ ...batchForm, purchase_price: e.target.value })}
            required
          />
          <Input
            label="Selling Price"
            type="number"
            min="0"
            step="0.01"
            value={batchForm.selling_price}
            onChange={(e) => setBatchForm({ ...batchForm, selling_price: e.target.value })}
            required
          />
          <Input
            label="Opening Quantity"
            type="number"
            min="0"
            value={batchForm.quantity}
            onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
            required
          />
          <div className="hidden sm:block" />
          <Input
            label="Manufacturing Date"
            type="date"
            value={batchForm.manufacturing_date}
            onChange={(e) => setBatchForm({ ...batchForm, manufacturing_date: e.target.value })}
            required
          />
          <Input
            label="Expiry Date"
            type="date"
            value={batchForm.expiry_date}
            onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
            required
          />
        </form>
      </Modal>
    </div>
  );
}
