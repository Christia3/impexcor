import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { DollarSign, Users, Coffee, ShoppingBag, Clock, AlertTriangle } from 'lucide-react';
import api from '../api/client';
import { Spinner, StatCard, StatusBadge } from '../components/ui';
import { formatMoney, formatDate } from '../utils/format';

const PIE_COLORS = ['#6f4e37', '#a87f4f', '#3f7a4e', '#c2a079', '#8a6234', '#573d2c', '#5a9367'];

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/reports/dashboard').then((r) => setData(r.data.data)).catch(() => {});
  }, []);

  if (!data) return <Spinner />;
  const c = data.cards;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={DollarSign} label="Total Revenue" value={formatMoney(c.total_revenue)} />
        <StatCard icon={ShoppingBag} label="Total Orders" value={c.total_orders} />
        <StatCard icon={Clock} label="Pending Orders" value={c.pending_orders} accent="text-amber-600" />
        <StatCard icon={Users} label="Total Customers" value={c.total_customers} />
        <StatCard icon={Coffee} label="Total Products" value={c.total_products} />
        <StatCard icon={AlertTriangle} label="Low Stock Alerts" value={c.low_stock_alerts} accent="text-red-600" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Daily Sales (14 days)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data.daily_sales}>
              <defs>
                <linearGradient id="sales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6f4e37" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#6f4e37" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatMoney(v)} />
              <Area type="monotone" dataKey="total" stroke="#6f4e37" fill="url(#sales)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Orders by Status</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={data.orders_by_status} dataKey="count" nameKey="status" outerRadius={90} label>
                {data.orders_by_status.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Best Sellers</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.best_sellers} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="qty" fill="#a87f4f" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Customer Growth</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.customer_growth}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#3f7a4e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Recent Orders</h3>
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr>
              <th className="th">Order #</th><th className="th">Customer</th><th className="th">Total</th>
              <th className="th">Status</th><th className="th">Date</th>
            </tr></thead>
            <tbody>
              {data.recent_orders.map((o) => (
                <tr key={o.id} className="hover:bg-coffee-50 dark:hover:bg-coffee-700">
                  <td className="td"><Link to={`/orders/${o.id}`} className="text-coffee-600 font-medium">{o.order_number}</Link></td>
                  <td className="td">{o.customer_name || '-'}</td>
                  <td className="td">{formatMoney(o.total)}</td>
                  <td className="td"><StatusBadge status={o.order_status} /></td>
                  <td className="td">{formatDate(o.created_at)}</td>
                </tr>
              ))}
              {!data.recent_orders.length && <tr><td className="td text-coffee-400" colSpan={5}>No orders yet</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
