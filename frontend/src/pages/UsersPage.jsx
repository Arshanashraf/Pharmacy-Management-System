import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pencil, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, TableShell, SkeletonRows } from '../components/ui/Table';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import { formatDateTime } from '../utils/format';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', role: 'pharmacist', password: '', is_active: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', { search });
      setUsers(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm({ full_name: '', email: '', phone: '', role: 'pharmacist', password: '', is_active: true });
    setModal(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({ full_name: u.full_name, email: u.email, phone: u.phone || '', role: u.role, password: '', is_active: u.is_active });
    setModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, {
          full_name: form.full_name,
          phone: form.phone,
          role: form.role,
          is_active: form.is_active,
          password: form.password || undefined,
        });
        toast.success('User updated.');
      } else {
        await api.post('/users', form);
        toast.success('User account created.');
      }
      setModal(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management"
        subtitle="Admin-only console to manage staff accounts, roles, and account activation."
        actions={<Button onClick={openAdd}><Plus className="h-4 w-4" />Add Staff User</Button>}
      />

      <Card>
        <div className="p-4 border-b border-mf-border dark:border-[#1F3245]">
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-9 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none"
            />
          </div>
        </div>

        <TableShell>
          <thead>
            <tr className="border-b border-mf-border dark:border-[#1F3245] bg-slate-50/70 dark:bg-[#0D1824] text-[11px] font-semibold uppercase tracking-wider text-mf-muted">
              <th className="px-5 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-center">Sales Handled</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mf-border/70 dark:divide-[#1F3245] text-xs">
            {loading ? (
              <SkeletonRows rows={4} cols={7} />
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5 font-semibold text-sm text-mf-text dark:text-white">
                    {u.full_name}
                    {u.id === currentUser?.id && <span className="ml-2 text-[10px] text-mf-accent font-bold">(You)</span>}
                  </td>
                  <td className="px-4 py-3.5 text-mf-muted">{u.email}</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={u.role === 'admin' ? 'dark' : 'teal'}>
                      <ShieldCheck className="h-3 w-3" />
                      {u.role.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-center tabular-nums">{u.sales_count}</td>
                  <td className="px-4 py-3.5 text-mf-muted">{formatDateTime(u.last_login_at)}</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={u.is_active ? 'success' : 'danger'} dot>{u.is_active ? 'Active' : 'Inactive'}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(u)}><Pencil className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>
      </Card>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit Staff User' : 'Create Staff User'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
            <Button type="submit" form="user-form" loading={saving}>Save User</Button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSave} className="space-y-4">
          <Input label="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          <Input label="Email Address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={Boolean(editing)} required />
          <div className="grid sm:grid-cols-2 gap-4">
            <Select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="pharmacist">Pharmacist</option>
              <option value="admin">Admin</option>
            </Select>
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <Input
            label={editing ? 'Reset Password (optional)' : 'Initial Password'}
            type="password"
            placeholder={editing ? 'Leave blank to keep current password' : 'Minimum 6 characters'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required={!editing}
          />
          {editing && (
            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded text-mf-accent"
              />
              Account is active (can log in)
            </label>
          )}
        </form>
      </Modal>
    </div>
  );
}
