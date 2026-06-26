import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FileSpreadsheet, FileText } from 'lucide-react';
import api from '../api/client';
import { Spinner } from '../components/ui';
import { formatMoney, formatDate } from '../utils/format';

export default function Reports() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/reports/sales', { params: { from, to } });
      setData({ rows: res.data, total: res.total });
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  useEffect(() => { run(); /* eslint-disable-next-line */ }, []);

  const download = async (fmt) => {
    const url = fmt === 'excel' ? '/reports/sales/export/excel' : '/reports/sales/export/pdf';
    const res = await api.get(url, { params: { from, to }, responseType: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(res.data);
    link.download = fmt === 'excel' ? 'sales-report.xlsx' : 'sales-report.pdf';
    link.click();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Sales Reports</h1>

      <div className="card flex flex-wrap items-end gap-3">
        <div><label className="label">From</label><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label">To</label><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <button className="btn-primary" onClick={run}>Apply</button>
        <div className="flex-1" />
        <button className="btn-secondary" onClick={() => download('excel')}><FileSpreadsheet size={16} /> Excel</button>
        <button className="btn-secondary" onClick={() => download('pdf')}><FileText size={16} /> PDF</button>
      </div>

      {loading ? <Spinner /> : data && (
        <>
          <div className="card"><p className="text-sm text-coffee-400">Total (paid orders)</p><p className="text-2xl font-bold text-coffee-800 dark:text-cream-100">{formatMoney(data.total)}</p></div>
          <div className="table-wrap">
            <table className="w-full">
              <thead><tr><th className="th">Order #</th><th className="th">Customer</th><th className="th">Total</th><th className="th">Payment</th><th className="th">Date</th></tr></thead>
              <tbody>
                {data.rows?.map((r) => (
                  <tr key={r.order_number}>
                    <td className="td font-medium">{r.order_number}</td>
                    <td className="td">{r.customer || '-'}</td>
                    <td className="td">{formatMoney(r.total)}</td>
                    <td className="td">{r.payment_method}</td>
                    <td className="td">{formatDate(r.date)}</td>
                  </tr>
                ))}
                {!data.rows?.length && <tr><td className="td text-coffee-400" colSpan={5}>No paid orders in range</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
