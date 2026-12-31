import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Ban, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Pagination, TableShell, SkeletonRows, EmptyState } from '../components/ui/Table';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Input, Textarea } from '../components/ui/Input';
import { formatCurrency, formatDate } from '../utils/format';

export default function SuppliersPage() {
  const { isAdmin, settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [formModal, setFormModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', contact_person: '', phone: '', email: '', address: '' });
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const debouncedSearch = useDebounce(search, 300);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/suppliers', { search: debouncedSearch, status, page, limit: 15 });
      setSuppliers(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', contact_person: '', phone: '', email: '', address: '' });
    setFormModal(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name,
      contact_person: s.contact_person,
      phone: s.phone,
      email: s.email || '',
      address: s.address || '',
    });
    setFormModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/suppliers/${editing.id}`, form);
        toast.success('Supplier updated.');
      } else {
        await api.post('/suppliers', form);
        toast.success('Supplier added.');
      }
      setFormModal(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      const res = await api.delete(`/suppliers/${deactivateTarget.id}`);
      toast.success(res.message);
      setDeactivateTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        subtitle="Manage pharmaceutical distributors while preserving historical purchase records."
        actions={
          isAdmin && (
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add Supplier
            </Button>
          )
        }
      />

      <Card>
        <div className="p-4 border-b border-mf-border dark:border-[#1F3245] flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search suppliers, contact person, phone..."
              className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none"
            />
          </div>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="rounded-lg border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#0E1A26] px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive / Archived</option>
          </select>
        </div>

        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Supplier</th>
              <th className="px-4 py-3">Contact Person</th>
              <th className="px-4 py-3">Phone / Email</th>
              <th className="px-4 py-3 text-center">Orders</th>
              <th className="px-4 py-3 text-right">Total Spend</th>
              <th className="px-4 py-3">Last Order</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {loading ? (
              <SkeletonRows rows={6} cols={8} />
            ) : suppliers.length === 0 ? (
              <tr><td colSpan={8}><EmptyState icon={Truck} title="No suppliers found" /></td></tr>
            ) : (
              suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-[#152536]">
                  <td className="px-5 py-3.5">
                    <Link to={`/suppliers/${s.id}`} className="font-semibold text-mf-text dark:text-white hover:text-mf-accent">
                      {s.name}
                    </Link>
                    <p className="text-[11px] text-mf-muted truncate max-w-[200px]">{s.address || '—'}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">{s.contact_person}</td>
                  <td className="px-4 py-3.5 text-xs">
                    <div>{s.phone}</div>
                    <div className="text-mf-muted">{s.email || '—'}</div>
                  </td>
                  <td className="px-4 py-3.5 text-center"><Badge variant="neutral">{s.purchase_count}</Badge></td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-xs">
                    {formatCurrency(s.total_purchased, sym)}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted">{formatDate(s.last_purchase_date)}</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={s.is_active ? 'success' : 'neutral'} dot>
                      {s.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/suppliers/${s.id}`}>
                        <Button variant="ghost" size="icon" title="Details"><Eye className="h-4 w-4" /></Button>
                      </Link>
                      {isAdmin && (
                        <>
                          <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(s)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {s.is_active && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Remove / Deactivate"
                              onClick={() => setDeactivateTarget(s)}
                              className="hover:text-mf-danger"
                            >
                              <Ban className="h-4 w-4" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      <Modal
        open={formModal}
        onClose={() => setFormModal(false)}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormModal(false)}>Cancel</Button>
            <Button type="submit" form="sup-form" loading={saving}>Save Supplier</Button>
          </>
        }
      >
        <form id="sup-form" onSubmit={handleSave} className="space-y-4">
          <Input label="Supplier Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Contact Person" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} required />
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Textarea label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeleteOrDeactivate}
        title="Remove Supplier"
        confirmText="Proceed"
        message={
          deactivateTarget
            ? `Remove "${deactivateTarget.name}"? If they have historical purchase orders, they will be marked Inactive to protect historical records.`
            : ''
        }
      />
    </div>
  );
}
