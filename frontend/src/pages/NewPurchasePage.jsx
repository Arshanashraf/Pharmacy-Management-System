import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Input';
import { formatCurrency } from '../utils/format';

const today = new Date().toISOString().slice(0, 10);
const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const emptyRow = () => ({
  medicine_id: '',
  batch_number: '',
  quantity: '10',
  unit_cost: '',
  selling_price: '',
  manufacturing_date: today,
  expiry_date: nextYear,
});

export default function NewPurchasePage() {
  const { settings } = useAuth();
  const sym = settings?.currency_symbol || '$';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [suppliers, setSuppliers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [supplierId, setSupplierId] = useState(searchParams.get('supplier_id') || '');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([emptyRow()]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/suppliers', { status: 'active', limit: 100 }),
      api.get('/medicines', { limit: 100, sort: 'name_asc' }),
    ])
      .then(([sRes, mRes]) => {
        setSuppliers(sRes.data || []);
        setMedicines(mRes.data || []);
      })
      .catch((err) => toast.error(err.message));
  }, []);

  const updateRow = (index, field, value) => {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const addRow = () => setItems((prev) => [...prev, emptyRow()]);
  const removeRow = (index) => setItems((prev) => prev.filter((_, i) => i !== index));

  const subtotal = items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unit_cost) || 0),
    0
  );
  const discNum = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = Math.max(0, subtotal - discNum);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Please select a supplier.');
      return;
    }
    const cleaned = items.map((it) => ({
      medicine_id: Number(it.medicine_id),
      batch_number: it.batch_number.trim(),
      quantity: Number(it.quantity),
      unit_cost: Number(it.unit_cost),
      selling_price: it.selling_price ? Number(it.selling_price) : undefined,
      manufacturing_date: it.manufacturing_date,
      expiry_date: it.expiry_date,
    }));

    for (const row of cleaned) {
      if (!row.medicine_id || !row.batch_number || row.quantity <= 0 || Number.isNaN(row.unit_cost)) {
        toast.error('Complete all required fields for every line item.');
        return;
      }
      if (new Date(row.expiry_date) <= new Date(row.manufacturing_date)) {
        toast.error(`Expiry date must be after manufacturing date for batch ${row.batch_number}.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await api.post('/purchases', {
        supplier_id: Number(supplierId),
        items: cleaned,
        discount: discNum,
        notes,
      });
      toast.success(`Purchase ${res.data.purchase_number} confirmed & stock updated!`);
      navigate('/purchases');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="New Purchase Order"
        subtitle="Confirming executes an atomic PostgreSQL transaction updating batches and inventory movements."
        actions={
          <Link to="/purchases">
            <Button variant="secondary"><ArrowLeft className="h-4 w-4" />Back</Button>
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader title="Supplier & Order Details" />
          <CardBody className="grid sm:grid-cols-2 gap-4">
            <Select label="Supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required>
              <option value="">Select active supplier...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.contact_person})</option>
              ))}
            </Select>
            <Input
              label="Order Discount"
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
            <Textarea
              wrapperClassName="sm:col-span-2"
              rows={2}
              label="Notes (Optional)"
              placeholder="Delivery reference, invoice notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Medicine Line Items"
            subtitle="Enter an existing batch number to add stock to it, or a new batch number to create one"
            action={
              <Button variant="secondary" size="sm" type="button" onClick={addRow}>
                <Plus className="h-3.5 w-3.5" />Add Line
              </Button>
            }
          />
          <CardBody className="space-y-4">
            {items.map((row, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-mf-border dark:border-[#243B52] bg-slate-50/60 dark:bg-[#0D1824] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
              >
                <div className="lg:col-span-3">
                  <Select
                    label="Medicine"
                    value={row.medicine_id}
                    onChange={(e) => updateRow(idx, 'medicine_id', e.target.value)}
                    required
                  >
                    <option value="">Choose medicine...</option>
                    {medicines.map((m) => (
                      <option key={m.medicine_id} value={m.medicine_id}>
                        {m.medicine_name} ({m.generic_name})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="lg:col-span-2">
                  <Input
                    label="Batch No."
                    placeholder="BTH-2026-01"
                    value={row.batch_number}
                    onChange={(e) => updateRow(idx, 'batch_number', e.target.value)}
                    required
                  />
                </div>
                <div className="lg:col-span-1">
                  <Input
                    label="Qty"
                    type="number"
                    min="1"
                    value={row.quantity}
                    onChange={(e) => updateRow(idx, 'quantity', e.target.value)}
                    required
                  />
                </div>
                <div className="lg:col-span-1">
                  <Input
                    label="Unit Cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.unit_cost}
                    onChange={(e) => updateRow(idx, 'unit_cost', e.target.value)}
                    required
                  />
                </div>
                <div className="lg:col-span-1">
                  <Input
                    label="Sell Price"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Opt."
                    value={row.selling_price}
                    onChange={(e) => updateRow(idx, 'selling_price', e.target.value)}
                  />
                </div>
                <div className="lg:col-span-2">
                  <Input
                    label="Mfg Date"
                    type="date"
                    value={row.manufacturing_date}
                    onChange={(e) => updateRow(idx, 'manufacturing_date', e.target.value)}
                    required
                  />
                </div>
                <div className="lg:col-span-2 flex items-end gap-2">
                  <Input
                    wrapperClassName="flex-1"
                    label="Expiry Date"
                    type="date"
                    value={row.expiry_date}
                    onChange={(e) => updateRow(idx, 'expiry_date', e.target.value)}
                    required
                  />
                  {items.length > 1 && (
                    <Button variant="ghost" size="icon" type="button" onClick={() => removeRow(idx)} className="text-mf-danger mb-0.5">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardBody>

          <div className="px-5 py-4 border-t border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] flex flex-wrap items-center justify-between gap-4 rounded-b-2xl">
            <div className="flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-mf-muted">Subtotal: </span>
                <strong className="tabular-nums">{formatCurrency(subtotal, sym)}</strong>
              </div>
              <div>
                <span className="text-mf-muted">Discount: </span>
                <strong className="tabular-nums text-emerald-600">-{formatCurrency(discNum, sym)}</strong>
              </div>
              <div>
                <span className="text-mf-muted">Grand Total: </span>
                <strong className="text-lg text-mf-accent tabular-nums">{formatCurrency(total, sym)}</strong>
              </div>
            </div>
            <Button type="submit" size="lg" loading={submitting}>
              <CheckCircle2 className="h-4 w-4" />
              Confirm Purchase & Receive Stock
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
