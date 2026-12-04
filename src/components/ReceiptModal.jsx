import React from 'react';
import { Printer, CheckCircle2 } from 'lucide-react';
import { Modal } from './ui/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatMoney, formatDateTime, paymentMethodLabel } from '../utils/format.js';

export function ReceiptModal({ isOpen, onClose, sale }) {
  const { settings } = useAuth();
  const currency = settings?.currency || '$';

  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Rasiidka Iibka #${sale.invoice_number}`} size="md">
      <div className="space-y-4">
        <div
          id="printable-receipt"
          className="rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xs"
        >
          <div className="text-center border-b border-dashed border-slate-300 pb-4">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              {settings?.shop_name || 'SAHAN DISPLAY AND ALL ACCIESORS'}
            </h2>
            {settings?.shop_address && (
              <p className="text-xs text-slate-600 mt-0.5">{settings.shop_address}</p>
            )}
            {settings?.shop_phone && (
              <p className="text-xs text-slate-600">Tel: {settings.shop_phone}</p>
            )}
            <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
              Rasiidka: {sale.invoice_number}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 py-3 text-xs border-b border-dashed border-slate-300">
            <div>
              <span className="text-slate-500">Taariikhda:</span>
              <p className="font-semibold text-slate-800">{formatDateTime(sale.created_at)}</p>
            </div>
            <div>
              <span className="text-slate-500">Iibiyaha:</span>
              <p className="font-semibold text-slate-800">{sale.seller_name || '-'}</p>
            </div>
            <div>
              <span className="text-slate-500">Macmiilka:</span>
              <p className="font-semibold text-slate-800">{sale.customer_name}</p>
            </div>
            <div>
              <span className="text-slate-500">Habka Lacagta:</span>
              <p className="font-semibold text-slate-800">{paymentMethodLabel(sale.payment_method)}</p>
            </div>
          </div>

          <div className="py-3 border-b border-dashed border-slate-300">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200">
                  <th className="py-1.5 text-left font-semibold">Alaabta</th>
                  <th className="py-1.5 text-center font-semibold">Tiro</th>
                  <th className="py-1.5 text-right font-semibold">Qiimo</th>
                  <th className="py-1.5 text-right font-semibold">Wadar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(sale.items || []).map((item) => (
                  <tr key={item.id || item.product_id}>
                    <td className="py-2 pr-2 font-medium text-slate-800">{item.product_name}</td>
                    <td className="py-2 text-center text-slate-700">{item.quantity}</td>
                    <td className="py-2 text-right text-slate-700">{formatMoney(item.selling_price, currency)}</td>
                    <td className="py-2 text-right font-semibold text-slate-900">{formatMoney(item.line_total, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Wadarta Hore:</span>
              <span>{formatMoney(sale.subtotal, currency)}</span>
            </div>
            {Number(sale.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Qiimo-dhimis:</span>
                <span>-{formatMoney(sale.discount_amount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-200">
              <span>Wadarta Guud:</span>
              <span>{formatMoney(sale.total_amount, currency)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Lacagta La Bixiyay:</span>
              <span className="font-semibold text-emerald-700">{formatMoney(sale.paid_amount, currency)}</span>
            </div>
            {Number(sale.credit_amount) > 0 && (
              <div className="flex justify-between text-rose-700 font-semibold">
                <span>Deynta Haray:</span>
                <span>{formatMoney(sale.credit_amount, currency)}</span>
              </div>
            )}
          </div>

          {sale.status === 'cancelled' && (
            <div className="mt-3 rounded-lg bg-rose-100 p-2 text-center text-xs font-bold text-rose-700">
              RASIIDKAN WAA LA JOOJIYAY (CANCELLED)
            </div>
          )}

          {settings?.receipt_footer && (
            <p className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-500 leading-relaxed">
              {settings.receipt_footer}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Xir
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 shadow-xs"
          >
            <Printer className="h-4 w-4" />
            <span>Daabac Rasiidka</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
