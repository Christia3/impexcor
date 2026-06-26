import { useEffect, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';
import { formatMoney, formatDate } from '../utils/format';

export default function Customers() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/customers', { params: { search } });
    setList(data.data); setLoading(false);
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const view = async (id) => {
    const { data } = await api.get(`/customers/${id}`);
    setDetail(data.data);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Customers</h1>
      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-3 text-coffee-300" />
        <input className="input pl-9" placeholder="Search customers..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Phone</th><th className="th">Orders</th><th className="th">Spent</th><th className="th">Points</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-coffee-50 dark:hover:bg-coffee-700" onClick={() => view(c.id)}>
                  <td className="td font-medium">{c.full_name}</td>
                  <td className="td">{c.email}</td>
                  <td className="td">{c.phone || '-'}</td>
                  <td className="td">{c.order_count}</td>
                  <td className="td">{formatMoney(c.total_spent)}</td>
                  <td className="td">{c.loyalty_points}</td>
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={6}>No customers</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.full_name}>
        {detail && (
          <div className="space-y-3 text-sm">
            <p><span className="text-coffee-400">Email:</span> {detail.email}</p>
            <p><span className="text-coffee-400">Phone:</span> {detail.phone || '-'}</p>
            <p><span className="text-coffee-400">Address:</span> {detail.address || '-'}, {detail.country || ''}</p>
            <p><span className="text-coffee-400">Loyalty points:</span> {detail.loyalty_points}</p>
            <h4 className="mt-4 font-semibold">Orders</h4>
            <div className="space-y-1">
              {detail.orders?.map((o) => (
                <div key={o.id} className="flex justify-between rounded border border-coffee-100 px-3 py-2 dark:border-coffee-700">
                  <span>{o.order_number}</span><span>{formatMoney(o.total)}</span><span>{formatDate(o.created_at)}</span>
                </div>
              ))}
              {!detail.orders?.length && <p className="text-coffee-400">No orders</p>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
