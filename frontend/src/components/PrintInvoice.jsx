import { Printer, X } from 'lucide-react';
import Logo from './Logo';
import Button from './ui/Button';
import { formatCurrency, formatDateTime, formatDate } from '../utils/format';

export default function PrintInvoice({ sale, settings, onClose }) {
  if (!sale) return null;
  const sym = settings?.currency_symbol || '$';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B141E]/65 backdrop-blur-[2px] p-4">
      <div className="bg-white dark:bg-[#111E2C] rounded-2xl shadow-modal w-full max-w-2xl max-h-[92vh] overflow-y-auto print-card">
        <div className="flex items-center justify-between px-6 py-4 border-b border-mf-border dark:border-[#1F3245] no-print">
          <h3 className="text-sm font-semibold text-mf-text dark:text-white">
            Invoice Preview — {sale.invoice_number}
          </h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Invoice
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="p-8 text-slate-900 dark:text-slate-100">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1F3245]">
            <div>
              <Logo light={false} />
              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                <p>{settings?.address || '420 Healthcare Blvd, Suite 100, Austin, TX'}</p>
                <p>{settings?.phone || '+1 (555) 204-8890'} • {settings?.email || 'care@mediflow.local'}</p>
                {settings?.license_number && <p>License: {settings.license_number}</p>}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-widest text-mf-accent font-semibold">Tax Invoice</p>
              <p className="text-xl font-bold mt-1 tabular-nums">{sale.invoice_number}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {formatDateTime(sale.sale_date)}
              </p>
              <p className="text-xs mt-2">
                Payment:{' '}
                <span className="font-semibold uppercase">{sale.payment_method}</span>
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 py-5 text-xs">
            <div>
              <p className="text-slate-400 uppercase font-semibold tracking-wider mb-1">Billed To</p>
              <p className="font-semibold text-sm">{sale.customer_name || 'Walk-in Customer'}</p>
              {sale.customer_phone && <p className="text-slate-500 dark:text-slate-400">{sale.customer_phone}</p>}
              {sale.customer_email && <p className="text-slate-500 dark:text-slate-400">{sale.customer_email}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-slate-400 uppercase font-semibold tracking-wider mb-1">Served By</p>
              <p className="font-semibold text-sm">{sale.served_by}</p>
              <p className="text-slate-500 dark:text-slate-400 capitalize">Status: {sale.status}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse mt-2">
            <thead>
              <tr className="border-y border-slate-200 dark:border-[#1F3245] text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 text-left">Medicine</th>
                <th className="py-2.5 text-left">Batch / Exp</th>
                <th className="py-2.5 text-right">Qty</th>
                <th className="py-2.5 text-right">Price</th>
                <th className="py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {(sale.items || []).map((item) => (
                <tr key={item.id} className="border-b border-slate-100 dark:border-[#1F3245]/60">
                  <td className="py-2.5 pr-2">
                    <p className="font-semibold">{item.medicine_name}</p>
                    <p className="text-[11px] text-slate-500">{item.generic_name}</p>
                  </td>
                  <td className="py-2.5 pr-2 text-slate-600 dark:text-slate-300">
                    <div>{item.batch_number}</div>
                    <div className="text-[11px] text-slate-400">{formatDate(item.expiry_date)}</div>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-2.5 text-right tabular-nums">{formatCurrency(item.unit_price, sym)}</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">{formatCurrency(item.line_total, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 flex justify-end">
            <div className="w-64 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="tabular-nums font-medium">{formatCurrency(sale.subtotal, sym)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Discount</span>
                <span className="tabular-nums text-emerald-600">-{formatCurrency(sale.discount, sym)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-[#1F3245] text-base font-bold">
                <span>Total Paid</span>
                <span className="tabular-nums text-mf-accent">{formatCurrency(sale.total_amount, sym)}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-dashed border-slate-200 dark:border-[#1F3245] text-center text-[11px] text-slate-500">
            {settings?.invoice_footer || 'Thank you for choosing MediFlow Pharmacy. Keep medicines out of reach of children.'}
          </div>
        </div>
      </div>
    </div>
  );
}
