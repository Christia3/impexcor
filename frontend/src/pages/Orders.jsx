import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import api from '../api/client';
import { Spinner, Pagination, StatusBadge } from '../components/ui';
import { formatMoney, formatDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const STATUSES = ['', 'pending', 'approved', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];

export default function Orders() {
  const { user } = useAuth();
  const isStaff = user?.role !== 'customer';
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/orders', { params: { search, status, page, limit: 12 } });
    setList(data.data); setPages(data.pagination.pages); setLoading(false);
  }, [search, status, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">{isStaff ? 'Orders' : 'My Orders'}</h1>

      <div className="flex flex-wrap gap-3">
        {isStaff && (
          <div className="relative max-w-xs flex-1">
            <Search size={16} className="absolute left-3 top-3 text-coffee-300" />
            <input className="input pl-9" placeholder="Search order # or customer" value={search}
              onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
          </div>
        )}
        <select className="input w-auto" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          {STATUSES.map((s) => <option key={s} value={s}>{s ? s : 'All statuses'}</option>)}
        </select>
      </div>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr>
              <th className="th">Order #</th>{isStaff && <th className="th">Customer</th>}
              <th className="th">Total</th><th className="th">Payment</th><th className="th">Status</th><th className="th">Date</th>
            </tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} className="hover:bg-coffee-50 dark:hover:bg-coffee-700">
                  <td className="td"><Link to={`/orders/${o.id}`} className="font-medium text-coffee-600">{o.order_number}</Link></td>
                  {isStaff && <td className="td">{o.customer_name || '-'}</td>}
                  <td className="td">{formatMoney(o.total)}</td>
                  <td className="td"><StatusBadge status={o.payment_status} /></td>
                  <td className="td"><StatusBadge status={o.order_status} /></td>
                  <td className="td">{formatDate(o.created_at)}</td>
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={6}>No orders</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} onChange={setPage} />
    </div>
  );
}
