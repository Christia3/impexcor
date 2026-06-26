import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Download, QrCode, Check, X } from 'lucide-react';
import api from '../api/client';
import { Spinner, StatusBadge } from '../components/ui';
import { formatMoney, formatDateTime } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const STATUSES = ['pending', 'approved', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStaff = user?.role !== 'customer';
  const [order, setOrder] = useState(null);
  const [qr, setQr] = useState(null);

  const load = useCallback(async () => {
    const { data } = await api.get(`/orders/${id}`);
    setOrder(data.data);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const downloadBlob = async (url, filename) => {
    const res = await api.get(url, { responseType: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(res.data);
    link.download = filename;
    link.click();
  };

  const showQr = async () => {
    const res = await api.get(`/orders/${id}/qrcode`, { responseType: 'blob' });
    setQr(URL.createObjectURL(res.data));
  };

  const setStatus = async (order_status) => {
    try { await api.patch(`/orders/${id}/status`, { order_status }); toast.success('Status updated'); load(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const approve = async () => { await api.post(`/orders/${id}/approve`); toast.success('Approved'); load(); };
  const reject = async () => { if (!confirm('Reject and restock?')) return; await api.post(`/orders/${id}/reject`); toast.success('Rejected'); load(); };

  if (!order) return <Spinner />;
  const o = order;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">{o.order_number}</h1>
          <p className="text-sm text-coffee-400">{formatDateTime(o.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => downloadBlob(`/orders/${id}/invoice`, `${o.order_number}.pdf`)}><Download size={16} /> Invoice</button>
          <button className="btn-secondary" onClick={showQr}><QrCode size={16} /> QR</button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="card">
            <h3 className="mb-3 font-semibold text-coffee-800 dark:text-cream-100">Items</h3>
            <div className="table-wrap">
              <table className="w-full">
                <thead><tr><th className="th">Product</th><th className="th">Qty</th><th className="th">Unit</th><th className="th">Total</th></tr></thead>
                <tbody>
                  {o.items?.map((it) => (
                    <tr key={it.id}>
                      <td className="td">{it.product_name}</td>
                      <td className="td">{it.quantity}</td>
                      <td className="td">{formatMoney(it.unit_price)}</td>
                      <td className="td">{formatMoney(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 space-y-1 text-sm text-right">
              <p>Subtotal: {formatMoney(o.subtotal)}</p>
              {o.discount > 0 && <p className="text-green-600">Discount: -{formatMoney(o.discount)}</p>}
              <p className="text-lg font-bold">Total: {formatMoney(o.total)}</p>
            </div>
          </div>

          {isStaff && (
            <div className="card">
              <h3 className="mb-3 font-semibold text-coffee-800 dark:text-cream-100">Manage</h3>
              <div className="flex flex-wrap items-center gap-3">
                <select className="input w-auto" value={o.order_status} onChange={(e) => setStatus(e.target.value)}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {o.order_status === 'pending' && (
                  <>
                    <button className="btn-primary" onClick={approve}><Check size={16} /> Approve</button>
                    <button className="btn-danger" onClick={reject}><X size={16} /> Reject</button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card space-y-2 text-sm">
            <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Summary</h3>
            <p><span className="text-coffee-400">Status:</span> <StatusBadge status={o.order_status} /></p>
            <p><span className="text-coffee-400">Payment:</span> <StatusBadge status={o.payment_status} /></p>
            <p><span className="text-coffee-400">Method:</span> {o.payment_method}</p>
            {o.customer_name && <p><span className="text-coffee-400">Customer:</span> {o.customer_name}</p>}
            <p><span className="text-coffee-400">Ship to:</span> {o.shipping_address}</p>
            {o.tracking_number && <p><span className="text-coffee-400">Tracking:</span> {o.tracking_number}</p>}
          </div>
          {qr && <div className="card text-center"><img src={qr} alt="Order QR" className="mx-auto" /></div>}
        </div>
      </div>
    </div>
  );
}
