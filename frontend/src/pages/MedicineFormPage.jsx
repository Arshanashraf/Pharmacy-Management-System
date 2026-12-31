import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { PageHeader } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Input';

export default function MedicineFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    generic_name: '',
    category_id: '',
    manufacturer_id: '',
    barcode: '',
    reorder_level: '15',
    unit: 'box',
    requires_prescription: false,
    description: '',
    // Optional initial batch (create mode)
    include_batch: true,
    batch_number: '',
    purchase_price: '',
    selling_price: '',
    quantity: '0',
    manufacturing_date: '',
    expiry_date: '',
  });

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/categories/manufacturers')])
      .then(([catRes, mfgRes]) => {
        setCategories(catRes.data || []);
        setManufacturers(mfgRes.data || []);
      })
      .catch((err) => toast.error(err.message));

    if (isEdit) {
      api
        .get(`/medicines/${id}`)
        .then((res) => {
          const m = res.data;
          setForm((prev) => ({
            ...prev,
            name: m.name || '',
            generic_name: m.generic_name || '',
            category_id: String(m.category_id || ''),
            manufacturer_id: String(m.manufacturer_id || ''),
            barcode: m.barcode || '',
            reorder_level: String(m.reorder_level ?? 10),
            unit: m.unit || 'box',
            requires_prescription: Boolean(m.requires_prescription),
            description: m.description || '',
            include_batch: false,
          }));
        })
        .catch((err) => toast.error(err.message))
        .finally(() => setLoading(false));
    }
  }, [id, isEdit]);

  const updateField = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.generic_name.trim() || !form.category_id || !form.manufacturer_id) {
      toast.error('Please fill in all required medicine fields.');
      return;
    }

    if (!isEdit && form.include_batch && form.batch_number.trim()) {
      if (!form.manufacturing_date || !form.expiry_date) {
        toast.error('Provide both manufacturing and expiry dates for the initial batch.');
        return;
      }
      if (new Date(form.expiry_date) <= new Date(form.manufacturing_date)) {
        toast.error('Expiry date must be after the manufacturing date.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        generic_name: form.generic_name.trim(),
        category_id: Number(form.category_id),
        manufacturer_id: Number(form.manufacturer_id),
        barcode: form.barcode.trim() || null,
        reorder_level: Number(form.reorder_level) || 0,
        unit: form.unit.trim() || 'pack',
        requires_prescription: form.requires_prescription,
        description: form.description.trim() || null,
      };

      if (!isEdit && form.include_batch && form.batch_number.trim()) {
        payload.batch_number = form.batch_number.trim();
        payload.purchase_price = Number(form.purchase_price) || 0;
        payload.selling_price = Number(form.selling_price) || 0;
        payload.quantity = Number(form.quantity) || 0;
        payload.manufacturing_date = form.manufacturing_date;
        payload.expiry_date = form.expiry_date;
      }

      if (isEdit) {
        await api.put(`/medicines/${id}`, payload);
        toast.success('Medicine updated successfully.');
        navigate(`/medicines/${id}`);
      } else {
        const res = await api.post('/medicines', payload);
        toast.success('Medicine added to catalog.');
        navigate(`/medicines/${res.data.id}`);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-mf-muted">Loading medicine record...</div>;
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title={isEdit ? 'Edit Medicine' : 'Add New Medicine'}
        subtitle={
          isEdit
            ? 'Update catalog metadata. Manage batch stock and prices on the details page.'
            : 'Create a medicine record and optionally register its initial batch.'
        }
        actions={
          <Link to={isEdit ? `/medicines/${id}` : '/medicines'}>
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader title="Medicine Information" subtitle="Core catalog attributes" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Medicine Name"
              placeholder="e.g., Amoxil 500mg"
              value={form.name}
              onChange={updateField('name')}
              required
            />
            <Input
              label="Generic Name"
              placeholder="e.g., Amoxicillin"
              value={form.generic_name}
              onChange={updateField('generic_name')}
              required
            />
            <Select
              label="Category"
              value={form.category_id}
              onChange={updateField('category_id')}
              required
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            <Select
              label="Manufacturer"
              value={form.manufacturer_id}
              onChange={updateField('manufacturer_id')}
              required
            >
              <option value="">Select manufacturer...</option>
              {manufacturers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </Select>
            <Input
              label="Barcode"
              placeholder="e.g., 890100900901"
              value={form.barcode}
              onChange={updateField('barcode')}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Reorder Level"
                type="number"
                min="0"
                value={form.reorder_level}
                onChange={updateField('reorder_level')}
                required
              />
              <Select label="Unit" value={form.unit} onChange={updateField('unit')}>
                <option value="box">Box</option>
                <option value="strip">Strip</option>
                <option value="bottle">Bottle</option>
                <option value="pack">Pack</option>
                <option value="tube">Tube</option>
                <option value="inhaler">Inhaler</option>
                <option value="vial">Vial</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2.5 text-sm font-medium text-mf-text dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.requires_prescription}
                  onChange={updateField('requires_prescription')}
                  className="h-4 w-4 rounded border-mf-border text-mf-accent focus:ring-mf-accent"
                />
                Requires Prescription (Rx)
              </label>
            </div>
            <Textarea
              wrapperClassName="sm:col-span-2"
              label="Description / Usage Notes"
              placeholder="Brief therapeutic description or storage notes..."
              value={form.description}
              onChange={updateField('description')}
            />
          </CardBody>
        </Card>

        {!isEdit && (
          <Card>
            <CardHeader
              title="Initial Batch (Optional)"
              subtitle="Creates a linked row in medicine_batches and logs an inventory movement"
              action={
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-mf-text dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.include_batch}
                    onChange={updateField('include_batch')}
                    className="h-4 w-4 rounded text-mf-accent focus:ring-mf-accent"
                  />
                  Add initial batch now
                </label>
              }
            />
            {form.include_batch && (
              <CardBody className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Batch Number"
                  placeholder="e.g., BTH-2026-001"
                  value={form.batch_number}
                  onChange={updateField('batch_number')}
                />
                <Input
                  label="Purchase Price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.purchase_price}
                  onChange={updateField('purchase_price')}
                />
                <Input
                  label="Selling Price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.selling_price}
                  onChange={updateField('selling_price')}
                />
                <Input
                  label="Opening Quantity"
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={updateField('quantity')}
                />
                <Input
                  label="Manufacturing Date"
                  type="date"
                  value={form.manufacturing_date}
                  onChange={updateField('manufacturing_date')}
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={form.expiry_date}
                  onChange={updateField('expiry_date')}
                />
              </CardBody>
            )}
          </Card>
        )}

        <div className="flex items-center justify-end gap-3">
          <Link to={isEdit ? `/medicines/${id}` : '/medicines'}>
            <Button variant="secondary" type="button">Cancel</Button>
          </Link>
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            {isEdit ? 'Save Changes' : 'Create Medicine'}
          </Button>
        </div>
      </form>
    </div>
  );
}
