import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  UserCheck,
  CreditCard,
  Banknote,
  Wallet,
  CheckCircle2,
  Barcode,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import PrintInvoice from '../components/PrintInvoice';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/Table';
import { formatCurrency, formatDate } from '../utils/format';

export default function PosPage() {
  const { settings } = useAuth();
  const sym = settings?.currency_symbol || '$';

  const [batches, setBatches] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedSale, setCompletedSale] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [category, setCategory] = useState('');

  const debouncedSearch = useDebounce(search, 200);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/inventory', {
        sellable_only: 'true',
        search: debouncedSearch,
        limit: 60,
      });
      setBatches(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    api.get('/customers', { limit: 100 }).then((r) => setCustomers(r.data || [])).catch(() => {});
    api.get('/categories').then((r) => setCategories(r.data || [])).catch(() => {});
  }, []);

  const addToCart = (batch) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.batch_id === batch.batch_id);
      if (existing) {
        if (existing.quantity >= batch.quantity) {
          toast.error(`Maximum available stock reached (${batch.quantity}).`);
          return prev;
        }
        return prev.map((c) =>
          c.batch_id === batch.batch_id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          batch_id: batch.batch_id,
          medicine_name: batch.medicine_name,
          generic_name: batch.generic_name,
          batch_number: batch.batch_number,
          expiry_date: batch.expiry_date,
          unit_price: Number(batch.selling_price),
          available: batch.quantity,
          quantity: 1,
        },
      ];
    });
  };

  // Support pressing Enter in search input for quick barcode scan add!
  const handleBarcodeEnter = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const term = search.trim();
    if (!term) return;
    const exact = batches.find((b) => b.barcode === term || b.batch_number.toLowerCase() === term.toLowerCase());
    if (exact) {
      addToCart(exact);
      toast.success(`Added ${exact.medicine_name} (${exact.batch_number})`);
      setSearch('');
    } else if (batches.length === 1) {
      addToCart(batches[0]);
      toast.success(`Added ${batches[0].medicine_name}`);
      setSearch('');
    }
  };

  const updateCartQty = (batchId, nextQty) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.batch_id !== batchId));
      return;
    }
    setCart((prev) =>
      prev.map((c) => {
        if (c.batch_id !== batchId) return c;
        if (nextQty > c.available) {
          toast.error(`Only ${c.available} units available in batch ${c.batch_number}.`);
          return c;
        }
        return { ...c, quantity: nextQty };
      })
    );
  };

  const removeCartItem = (batchId) => {
    setCart((prev) => prev.filter((c) => c.batch_id !== batchId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [cart]
  );
  const discNum = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = Math.max(0, subtotal - discNum);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Add at least one medicine to the cart.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/sales', {
        customer_id: customerId ? Number(customerId) : null,
        items: cart.map((c) => ({ medicine_batch_id: c.batch_id, quantity: c.quantity })),
        discount: discNum,
        payment_method: paymentMethod,
        notes,
      });
      toast.success(`Invoice ${res.data.invoice_number} completed!`);
      setCompletedSale(res.data);
      setCheckoutOpen(false);
      setCart([]);
      setDiscount('0');
      setNotes('');
      setCustomerId('');
      loadBatches();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="POS Checkout" subtitle="Find a sellable batch and build a new pharmacy invoice." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Catalog Picker */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Search medicine name, generic, batch, or scan barcode + Enter..."
                className="w-full rounded-xl border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] pl-10 pr-4 py-2.5 text-sm focus:bg-white dark:focus:bg-[#111E2C] focus:border-mf-accent focus:outline-none focus:ring-2 focus:ring-mf-accent/20"
              />
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mf-accent bg-teal-50 dark:bg-teal-950/40 px-3 py-2 rounded-xl">
              <Barcode className="h-4 w-4" />
              Expired batches auto-hidden
            </div>
          </div>
          {categories.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Filter by category">
              {['', ...categories.map(c => c.name)].map(name => (
                <button key={name} type="button" onClick={() => setCategory(name)}
                  aria-pressed={category === name}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${category === name ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200' : 'bg-mf-bg dark:bg-[#172A3A] text-mf-muted'}`}>
                  {name || 'All categories'}
                </button>
              ))}
            </div>
          )}
        </Card>

        {loading ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] animate-pulse" />
            ))}
          </div>
        ) : batches.filter(b => !category || b.category_name === category).length === 0 ? (
          <Card className="p-10 text-center">
            <AlertCircle className="h-8 w-8 text-mf-muted mx-auto mb-2" />
            <p className="text-sm font-semibold text-mf-text dark:text-white">No sellable batches found</p>
            <p className="text-xs text-mf-muted mt-1">Only non-expired batches with quantity &gt; 0 appear in POS.</p>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {batches.filter(b => !category || b.category_name === category).map((b) => {
              const inCart = cart.find((c) => c.batch_id === b.batch_id);
              const isNear = b.days_to_expiry <= 60;
              return (
                <button
                  key={b.batch_id}
                  type="button"
                  onClick={() => addToCart(b)}
                  className={`text-left rounded-2xl border p-4 transition-all hover:shadow-card-hover active:scale-[0.99] bg-white dark:bg-[#111E2C] ${
                    inCart
                      ? 'border-mf-accent ring-1 ring-mf-accent/30'
                      : 'border-mf-border dark:border-[#1F3245] hover:border-mf-accent/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-mf-text dark:text-white line-clamp-1">
                      {b.medicine_name}
                    </h4>
                    <Badge variant={isNear ? 'warning' : 'success'}>
                      {b.quantity} left
                    </Badge>
                  </div>
                  <p className="text-[11px] text-mf-muted truncate mt-0.5">{b.generic_name}</p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-mf-muted">
                    <span className="font-mono">{b.batch_number}</span>
                    <span>Exp {formatDate(b.expiry_date)}</span>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-mf-border/60 dark:border-[#1F3245] flex items-center justify-between">
                    <span className="text-base font-bold text-mf-accent tabular-nums">
                      {formatCurrency(b.selling_price, sym)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-mf-text dark:text-slate-200">
                      <Plus className="h-3.5 w-3.5" />
                      {inCart ? `In Cart (${inCart.quantity})` : 'Add'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Checkout Cart */}
      <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
        <Card className="overflow-hidden">
          <div className="bg-mf-sidebar px-5 py-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="h-5 w-5 text-mf-accent-light" />
              <div>
                <h3 className="text-sm font-bold leading-tight">Current Bill</h3>
                <p className="text-[11px] text-slate-400">{cart.reduce((s, c) => s + c.quantity, 0)} unit(s) selected</p>
              </div>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-[11px] font-medium text-slate-300 hover:text-red-300"
              >
                Clear cart
              </button>
            )}
          </div>

          <div className="p-4 space-y-4">
            {/* Customer selector */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-mf-muted flex items-center gap-1.5 mb-1.5">
                <UserCheck className="h-3.5 w-3.5" /> Customer
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-xl border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] px-3 py-2 text-sm text-mf-text dark:text-white focus:border-mf-accent focus:outline-none"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}{c.phone ? ` • ${c.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Cart Items */}
            <div className="max-h-72 overflow-y-auto divide-y divide-mf-border/70 dark:divide-[#1F3245] -mx-4 px-4">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-xs text-mf-muted">
                  Click a medicine batch on the left to add it to the bill.
                </div>
              ) : (
                <AnimatePresence initial={false}>
                {cart.map((item) => (
                  <motion.div key={item.batch_id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.15 }}
                    className="py-3 flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-mf-text dark:text-white truncate">
                        {item.medicine_name}
                      </p>
                      <p className="text-[10px] text-mf-muted font-mono">
                        {item.batch_number} • {formatCurrency(item.unit_price, sym)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.batch_id, item.quantity - 1)}
                        className="h-6 w-6 rounded-md border border-mf-border dark:border-[#243B52] flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#172A3A]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.batch_id, item.quantity + 1)}
                        className="h-6 w-6 rounded-md border border-mf-border dark:border-[#243B52] flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#172A3A]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.batch_id)}
                        className="p-1 text-mf-muted hover:text-mf-danger ml-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="w-16 text-right text-xs font-bold tabular-nums">
                      {formatCurrency(item.unit_price * item.quantity, sym)}
                    </div>
                  </motion.div>
                ))}
                </AnimatePresence>
              )}
            </div>

            {/* Discount & Payment */}
            <div className="pt-3 border-t border-mf-border dark:border-[#1F3245] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-medium text-mf-muted">Discount ({sym})</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-28 rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums focus:border-mf-accent focus:outline-none"
                />
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mf-muted mb-2">
                  Payment Method
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'cash', label: 'Cash', icon: Banknote },
                    { id: 'card', label: 'Card', icon: CreditCard },
                    { id: 'other', label: 'Other', icon: Wallet },
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        paymentMethod === id
                          ? 'bg-mf-accent text-white border-mf-accent shadow-sm'
                          : 'bg-white dark:bg-[#0E1A26] border-mf-border dark:border-[#243B52] text-mf-muted hover:text-mf-text'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note / prescription ref..."
                className="w-full rounded-lg border border-mf-border dark:border-[#243B52] bg-mf-bg dark:bg-[#0E1A26] px-3 py-1.5 text-xs focus:border-mf-accent focus:outline-none"
              />

              <div className="bg-slate-50 dark:bg-[#0D1824] rounded-xl p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-mf-muted">Subtotal</span>
                  <span className="font-semibold tabular-nums">{formatCurrency(subtotal, sym)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-mf-muted">Discount</span>
                  <span className="font-semibold tabular-nums text-emerald-600">-{formatCurrency(discNum, sym)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-mf-border dark:border-[#1F3245] text-lg font-bold text-mf-text dark:text-white">
                  <span>Total Due</span>
                  <span className="text-mf-accent tabular-nums">{formatCurrency(total, sym)}</span>
                </div>
              </div>

              <Button
                size="lg"
                className="w-full"
                loading={submitting}
                disabled={cart.length === 0}
                onClick={() => setCheckoutOpen(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Sale • {formatCurrency(total, sym)}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Modal open={checkoutOpen} onClose={() => !submitting && setCheckoutOpen(false)}
        title="Review sale" subtitle="Confirm the payment details before completing this invoice."
        footer={<>
          <Button variant="secondary" disabled={submitting} onClick={() => setCheckoutOpen(false)}>Back</Button>
          <Button loading={submitting} onClick={handleCheckout}>Confirm sale</Button>
        </>}>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-mf-muted">Items</span><strong>{cart.reduce((s, c) => s + c.quantity, 0)} units</strong></div>
          <div className="flex justify-between"><span className="text-mf-muted">Payment</span><strong className="capitalize">{paymentMethod}</strong></div>
          <div className="flex justify-between"><span className="text-mf-muted">Discount</span><strong>{formatCurrency(discNum, sym)}</strong></div>
          <div className="flex justify-between border-t border-mf-border dark:border-[#243B52] pt-3 text-lg"><strong>Total due</strong><strong className="text-mf-accent">{formatCurrency(total, sym)}</strong></div>
        </div>
      </Modal>
      {completedSale && (
        <PrintInvoice
          sale={completedSale}
          settings={settings}
          onClose={() => setCompletedSale(null)}
        />
      )}
    </div>
    </div>
  );
}
