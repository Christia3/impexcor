import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, ShoppingCart, Star } from 'lucide-react';
import api from '../api/client';
import { Spinner, Pagination } from '../components/ui';
import { formatMoney } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Shop() {
  const { add } = useCart();
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', category_id: '', roast_level: '', sort: 'created_at', order: 'desc' });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/products', { params: { ...filters, available: true, page, limit: 12 } });
    setList(data.data); setPages(data.pagination.pages); setLoading(false);
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/categories').then((r) => setCategories(r.data.data)); }, []);

  const setF = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };

  const addToCart = (p) => {
    if (user?.role !== 'customer') { toast.error('Sign in as a customer to shop'); return; }
    add(p); toast.success(`${p.name} added to cart`);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Shop Coffee</h1>

      <div className="card flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="absolute left-3 top-3 text-coffee-300" />
          <input className="input pl-9" placeholder="Search coffee..." value={filters.search} onChange={setF('search')} />
        </div>
        <select className="input w-auto" value={filters.category_id} onChange={setF('category_id')}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input w-auto" value={filters.roast_level} onChange={setF('roast_level')}>
          <option value="">All roasts</option>
          {['Green', 'Light', 'Medium', 'Dark'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="input w-auto" value={`${filters.sort}:${filters.order}`} onChange={(e) => { const [sort, order] = e.target.value.split(':'); setPage(1); setFilters({ ...filters, sort, order }); }}>
          <option value="created_at:desc">Newest</option>
          <option value="unit_price:asc">Price: Low to High</option>
          <option value="unit_price:desc">Price: High to Low</option>
          <option value="cupping_score:desc">Top Rated</option>
        </select>
      </div>

      {loading ? <Spinner /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className="card flex flex-col p-0 overflow-hidden">
              <Link to={`/shop/${p.id}`} className="block aspect-square bg-coffee-50 dark:bg-coffee-700">
                {p.image_url
                  ? <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                  : <div className="flex h-full items-center justify-center text-coffee-300">No image</div>}
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <Link to={`/shop/${p.id}`} className="font-semibold text-coffee-800 hover:text-coffee-600 dark:text-cream-100">{p.name}</Link>
                <p className="text-xs text-coffee-400">{p.coffee_type} · {p.origin_district || 'Rwanda'}</p>
                {p.cupping_score && <p className="mt-1 flex items-center gap-1 text-xs text-amber-600"><Star size={12} fill="currentColor" /> {p.cupping_score}</p>}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="font-bold text-coffee-700 dark:text-cream-100">{formatMoney(p.unit_price)}</span>
                  <button className="btn-primary px-2 py-1" onClick={() => addToCart(p)}><ShoppingCart size={16} /></button>
                </div>
              </div>
            </div>
          ))}
          {!list.length && <p className="text-coffee-400">No products found</p>}
        </div>
      )}
      <Pagination page={page} pages={pages} onChange={setPage} />
    </div>
  );
}
