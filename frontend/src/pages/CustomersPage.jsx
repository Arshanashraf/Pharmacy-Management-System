import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Trash2, Users } from 'lucide-react';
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

export default function CustomersPage() {
  const { isAdmin, settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [formModal, setFormModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', address: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const debouncedSearch = useDebounce(search, 300);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/customers', { search: debouncedSearch, page, limit: 15 });
      setCustomers(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm({ full_name: '', phone: '', email: '', address: '' });
    setFormModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({ full_name: c.full_name, phone: c.phone || '', email: c.email || '', address: c.address || '' });
    setFormModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/customers/${editing.id}`, form);
        toast.success('Customer updated.');
      } else {
        await api.post('/customers', form);
        toast.success('Customer added.');
      }
      setFormModal(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/customers/${deleteTarget.id}`);
      toast.success('Customer deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        subtitle="Manage pharmacy customer profiles and inspect lifetime purchase history."
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />Add Customer
          </Button>
        }
      />

      <Card>
        <div className="p-4 border-b border-mf-border dark:border-[#1F3245]">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name, phone, or email..."
              className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none"
            />
          </div>
        </div>

        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3 text-center">Orders</th>
              <th className="px-4 py-3 text-right">Total Spent</th>
              <th className="px-4 py-3">Last Purchase</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {loading ? (
              <SkeletonRows rows={6} cols={7} />
            ) : customers.length === 0 ? (
              <tr><td colSpan={7}><EmptyState icon={Users} title="No customers found" /></td></tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/60 dark:hover:bg-[#152536]">
                  <td className="px-5 py-3.5">
                    <Link to={`/customers/${c.id}`} className="font-semibold text-mf-text dark:text-white hover:text-mf-accent">
                      {c.full_name}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-xs">{c.phone || '—'}</td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted">{c.email || '—'}</td>
                  <td className="px-4 py-3.5 text-center">
                    <Badge variant={c.purchase_count > 0 ? 'teal' : 'neutral'}>{c.purchase_count}</Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-xs">
                    {formatCurrency(c.total_spent, sym)}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-mf-muted">{formatDate(c.last_purchase_date)}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/customers/${c.id}`}>
                        <Button variant="ghost" size="icon" title="Details"><Eye className="h-4 w-4" /></Button>
                      </Link>
                      <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(c)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {isAdmin && c.purchase_count === 0 && (
                        <Button variant="ghost" size="icon" title="Delete" onClick={() => setDeleteTarget(c)} className="hover:text-mf-danger">
                          <Trash2 className="h-4 w-4" />
                        </Button>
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
        title={editing ? 'Edit Customer' : 'Add Customer'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormModal(false)}>Cancel</Button>
            <Button type="submit" form="cust-form" loading={saving}>Save Customer</Button>
          </>
        }
      >
        <form id="cust-form" onSubmit={handleSave} className="space-y-4">
          <Input label="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <Textarea label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Customer"
        confirmText="Delete"
        message={`Delete customer "${deleteTarget?.full_name}"?`}
      />
    </div>
  );
}
