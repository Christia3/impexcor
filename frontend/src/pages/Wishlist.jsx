import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Trash2, ShoppingCart } from 'lucide-react';
import api from '../api/client';
import { Spinner, EmptyState } from '../components/ui';
import { formatMoney } from '../utils/format';
import { useCart } from '../context/CartContext';

export default function Wishlist() {
  const { add } = useCart();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => { setLoading(true); const { data } = await api.get('/reviews/wishlist'); setList(data.data); setLoading(false); };
  useEffect(() => { load(); }, []);

  const remove = async (id) => { await api.delete(`/reviews/wishlist/${id}`); toast.success('Removed'); load(); };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Wishlist</h1>
      {!list.length ? <EmptyState message="Your wishlist is empty" /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className="card p-0 overflow-hidden">
              <Link to={`/shop/${p.id}`} className="block aspect-square bg-coffee-50 dark:bg-coffee-700">
                {p.image_url && <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />}
              </Link>
              <div className="p-4">
                <Link to={`/shop/${p.id}`} className="font-semibold text-coffee-800 dark:text-cream-100">{p.name}</Link>
                <p className="text-sm text-coffee-400">{formatMoney(p.unit_price)}</p>
                <div className="mt-3 flex gap-2">
                  <button className="btn-primary flex-1 px-2 py-1" onClick={() => { add(p); toast.success('Added to cart'); }}><ShoppingCart size={16} /> Add</button>
                  <button className="btn-ghost p-1 text-red-600" onClick={() => remove(p.id)}><Trash2 size={16} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
