import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Tags, Eye, Search, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, EmptyState } from '../components/ui/Table';
import { Card, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Input, Textarea } from '../components/ui/Input';

export default function CategoriesPage() {
  const { isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formModal, setFormModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  const [mfgModal, setMfgModal] = useState(false);
  const [mfgForm, setMfgForm] = useState({ name: '', country: '' });

  const [viewCat, setViewCat] = useState(null);
  const [catMeds, setCatMeds] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, mRes] = await Promise.all([
        api.get('/categories', { search }),
        api.get('/categories/manufacturers'),
      ]);
      setCategories(cRes.data || []);
      setManufacturers(mRes.data || []);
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
    setForm({ name: '', description: '' });
    setFormModal(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({ name: cat.name, description: cat.description || '' });
    setFormModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/categories/${editing.id}`, form);
        toast.success('Category updated.');
      } else {
        await api.post('/categories', form);
        toast.success('Category created.');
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
    setDeleting(true);
    try {
      await api.delete(`/categories/${deleteTarget.id}`);
      toast.success('Category deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleViewMedicines = async (cat) => {
    try {
      const res = await api.get(`/categories/${cat.id}/medicines`);
      setViewCat(cat);
      setCatMeds(res.data.medicines || []);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAddMfg = async (e) => {
    e.preventDefault();
    try {
      await api.post('/categories/manufacturers', mfgForm);
      toast.success('Manufacturer added.');
      setMfgModal(false);
      setMfgForm({ name: '', country: '' });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories & Manufacturers"
        subtitle="Organize medicines by therapeutic class. Categories linked to medicines cannot be deleted."
        actions={
          isAdmin && (
            <>
              <Button variant="secondary" onClick={() => setMfgModal(true)}>
                <Building2 className="h-4 w-4" />
                Add Manufacturer
              </Button>
              <Button onClick={openAdd}>
                <Plus className="h-4 w-4" />
                Add Category
              </Button>
            </>
          )
        }
      />

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search categories..."
          className="w-full rounded-xl border border-mf-border dark:border-[#243B52] bg-white dark:bg-[#111E2C] pl-9 pr-3 py-2 text-sm text-mf-text dark:text-slate-100 focus:border-mf-accent focus:outline-none focus:ring-2 focus:ring-mf-accent/20"
        />
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-40 rounded-2xl bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <Card>
          <EmptyState icon={Tags} title="No categories found" description="Create a medicine category to get started." />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <Card key={cat.id} className="flex flex-col hover:shadow-card-hover transition-shadow">
              <CardBody className="flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/40 text-mf-accent">
                    <Tags className="h-5 w-5" />
                  </div>
                  <Badge variant="teal">{cat.medicine_count} med(s)</Badge>
                </div>
                <h3 className="text-[15px] font-semibold text-mf-text dark:text-white mt-3.5">
                  {cat.name}
                </h3>
                <p className="text-xs text-mf-muted mt-1 line-clamp-2 flex-1">
                  {cat.description || 'No description provided.'}
                </p>
                <div className="mt-4 pt-3 border-t border-mf-border/70 dark:border-[#1F3245] flex items-center justify-between">
                  <span className="text-[11px] font-medium text-mf-muted tabular-nums">
                    {cat.total_units} units in stock
                  </span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" title="View Medicines" onClick={() => handleViewMedicines(cat)}>
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    {isAdmin && (
                      <>
                        <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(cat)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title={cat.medicine_count > 0 ? 'Cannot delete category with medicines' : 'Delete'}
                          disabled={cat.medicine_count > 0}
                          onClick={() => setDeleteTarget(cat)}
                          className="hover:text-mf-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Manufacturers Strip */}
      <Card>
        <CardBody>
          <h3 className="text-sm font-semibold text-mf-text dark:text-white mb-3">
            Registered Manufacturers ({manufacturers.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {manufacturers.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#172A3A] border border-mf-border dark:border-[#243B52] text-xs"
              >
                <span className="font-semibold text-mf-text dark:text-white">{m.name}</span>
                {m.country && <span className="text-mf-muted">• {m.country}</span>}
                <Badge variant="neutral">{m.medicine_count}</Badge>
              </span>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Add/Edit Category Modal */}
      <Modal
        open={formModal}
        onClose={() => setFormModal(false)}
        title={editing ? 'Edit Category' : 'Add Category'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormModal(false)}>Cancel</Button>
            <Button type="submit" form="cat-form" loading={saving}>Save</Button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Category Name"
            placeholder="e.g., Pediatrics"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Textarea
            label="Description"
            placeholder="Short summary of medications in this category..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </form>
      </Modal>

      {/* Add Manufacturer Modal */}
      <Modal
        open={mfgModal}
        onClose={() => setMfgModal(false)}
        title="Add Manufacturer"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMfgModal(false)}>Cancel</Button>
            <Button type="submit" form="mfg-form">Save</Button>
          </>
        }
      >
        <form id="mfg-form" onSubmit={handleAddMfg} className="space-y-4">
          <Input
            label="Manufacturer Name"
            placeholder="e.g., BioMed Labs"
            value={mfgForm.name}
            onChange={(e) => setMfgForm({ ...mfgForm, name: e.target.value })}
            required
          />
          <Input
            label="Country"
            placeholder="e.g., United States"
            value={mfgForm.country}
            onChange={(e) => setMfgForm({ ...mfgForm, country: e.target.value })}
          />
        </form>
      </Modal>

      {/* View Medicines in Category */}
      <Modal
        open={Boolean(viewCat)}
        onClose={() => setViewCat(null)}
        title={viewCat ? `Medicines in ${viewCat.name}` : ''}
        size="lg"
      >
        {catMeds.length === 0 ? (
          <p className="text-sm text-mf-muted text-center py-6">No medicines in this category yet.</p>
        ) : (
          <div className="divide-y divide-mf-border/70 dark:divide-[#1F3245]">
            {catMeds.map((m) => (
              <Link
                key={m.medicine_id}
                to={`/medicines/${m.medicine_id}`}
                onClick={() => setViewCat(null)}
                className="flex items-center justify-between py-3 hover:bg-slate-50 dark:hover:bg-[#172A3A] px-2 rounded-lg transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-mf-text dark:text-white">{m.medicine_name}</p>
                  <p className="text-xs text-mf-muted">{m.generic_name} • {m.manufacturer_name}</p>
                </div>
                <Badge variant={m.sellable_quantity === 0 ? 'danger' : m.sellable_quantity <= m.reorder_level ? 'warning' : 'success'}>
                  {m.sellable_quantity} sellable
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Category"
        confirmText="Delete"
        message={`Delete unused category "${deleteTarget?.name}"?`}
      />
    </div>
  );
}
