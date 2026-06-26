import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../api/client';
import { Spinner } from '../components/ui';
import { formatDateTime } from '../utils/format';

export default function Notifications() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => { setLoading(true); const { data } = await api.get('/notifications'); setList(data.data); setLoading(false); };
  useEffect(() => { load(); }, []);

  const markAll = async () => { await api.patch('/notifications/read-all'); load(); };
  const markOne = async (id) => { await api.patch(`/notifications/${id}/read`); load(); };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Notifications</h1>
        <button className="btn-secondary" onClick={markAll}><CheckCheck size={16} /> Mark all read</button>
      </div>

      {loading ? <Spinner /> : (
        <div className="space-y-2">
          {list.map((n) => (
            <div key={n.id} onClick={() => !n.is_read && markOne(n.id)}
              className={`card flex gap-3 cursor-pointer ${!n.is_read ? 'border-l-4 border-l-coffee-500' : 'opacity-70'}`}>
              <Bell size={18} className="mt-1 text-coffee-500" />
              <div>
                <p className="font-medium text-coffee-800 dark:text-cream-100">{n.title}</p>
                <p className="text-sm text-coffee-500 dark:text-cream-200">{n.message}</p>
                <p className="mt-1 text-xs text-coffee-400">{formatDateTime(n.created_at)}</p>
              </div>
            </div>
          ))}
          {!list.length && <p className="text-coffee-400">No notifications</p>}
        </div>
      )}
    </div>
  );
}
