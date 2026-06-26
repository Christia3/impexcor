import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal, Pagination, StatusBadge } from '../components/ui';
import { formatMoney } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const EMPTY = {
  name: '', coffee_type: 'Arabica', category_id: '', origin_district: '', washing_station_id: '',
  process_type: '', roast_level: 'Medium', grade: '', description: '', weight_grams: 250,
  unit_price: 0, stock_quantity: 0, certification: '', cupping_score: '', image_url: '', is_available: true,
};

export default function Products() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [list, setList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/products', { params: { search, page, limit: 10 } });
    setList(data.data);
    setPages(data.pagination.pages);
    setLoading(false);
  }, [search, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.data));
    api.get('/impexcor/stations').then((r) => setStations(r.data.data));
  }, []);

  const openCreate = () => { setForm(EMPTY); setEditId(null); setModal(true); };
  const openEdit = (p) => {
    setForm({
      ...EMPTY, ...p,
      category_id: p.category_id || '', washing_station_id: p.washing_station_id || '',
      cupping_score: p.cupping_score || '',
    });
    setEditId(p.id); setModal(true);
  };

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [k]: v });
  };

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      category_id: form.category_id ? Number(form.category_id) : null,
      washing_station_id: form.washing_station_id ? Number(form.washing_station_id) : null,
      weight_grams: Number(form.weight_grams) || null,
      unit_price: Number(form.unit_price),
      stock_quantity: Number(form.stock_quantity),
      cupping_score: form.cupping_score ? Number(form.cupping_score) : undefined,
    };
    try {
      if (editId) await api.put(`/products/${editId}`, payload);
      else await api.post('/products', payload);
      toast.success(editId ? 'Product updated' : 'Product created');
      setModal(false); load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this product?')) return;
    await api.delete(`/products/${id}`);
    toast.success('Deleted'); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Products</h1>
        {isAdmin && <button className="btn-primary" onClick={openCreate}><Plus size={18} /> Add Product</button>}
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-3 text-coffee-300" />
        <input className="input pl-9" placeholder="Search products..." value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
      </div>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr>
              <th className="th">Product</th><th className="th">Category</th><th className="th">Origin</th>
              <th className="th">Price</th><th className="th">Stock</th><th className="th">Available</th>
              {isAdmin && <th className="th">Actions</th>}
            </tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-coffee-50 dark:hover:bg-coffee-700">
                  <td className="td font-medium">{p.name}</td>
                  <td className="td">{p.category_name || '-'}</td>
                  <td className="td">{p.origin_district || '-'}</td>
                  <td className="td">{formatMoney(p.unit_price)}</td>
                  <td className="td">{p.stock_quantity}</td>
                  <td className="td"><StatusBadge status={p.is_available ? 'delivered' : 'cancelled'} /></td>
                  {isAdmin && (
                    <td className="td">
                      <div className="flex gap-2">
                        <button className="btn-ghost p-1" onClick={() => openEdit(p)}><Pencil size={16} /></button>
                        <button className="btn-ghost p-1 text-red-600" onClick={() => remove(p.id)}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={7}>No products found</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} onChange={setPage} />

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Product' : 'New Product'}
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
          <button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="grid grid-cols-2 gap-3" onSubmit={save}>
          <div className="col-span-2"><label className="label">Name</label><input className="input" value={form.name} onChange={set('name')} required /></div>
          <div><label className="label">Coffee Type</label><input className="input" value={form.coffee_type} onChange={set('coffee_type')} /></div>
          <div><label className="label">Category</label>
            <select className="input" value={form.category_id} onChange={set('category_id')}>
              <option value="">—</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div><label className="label">Origin District</label><input className="input" value={form.origin_district} onChange={set('origin_district')} /></div>
          <div><label className="label">Washing Station</label>
            <select className="input" value={form.washing_station_id} onChange={set('washing_station_id')}>
              <option value="">—</option>
              {stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div><label className="label">Process</label><input className="input" value={form.process_type} onChange={set('process_type')} /></div>
          <div><label className="label">Roast Level</label>
            <select className="input" value={form.roast_level} onChange={set('roast_level')}>
              {['Green', 'Light', 'Medium', 'Dark'].map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div><label className="label">Grade</label><input className="input" value={form.grade} onChange={set('grade')} /></div>
          <div><label className="label">Cupping Score</label><input className="input" type="number" step="0.1" value={form.cupping_score} onChange={set('cupping_score')} /></div>
          <div><label className="label">Weight (g)</label><input className="input" type="number" value={form.weight_grams} onChange={set('weight_grams')} /></div>
          <div><label className="label">Unit Price (RWF)</label><input className="input" type="number" value={form.unit_price} onChange={set('unit_price')} required /></div>
          <div><label className="label">Stock</label><input className="input" type="number" value={form.stock_quantity} onChange={set('stock_quantity')} /></div>
          <div><label className="label">Certification</label><input className="input" value={form.certification} onChange={set('certification')} /></div>
          <div className="col-span-2"><label className="label">Image URL</label><input className="input" value={form.image_url} onChange={set('image_url')} /></div>
          <div className="col-span-2"><label className="label">Description</label><textarea className="input" rows={2} value={form.description} onChange={set('description')} /></div>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_available} onChange={set('is_available')} /> Available for sale
          </label>
        </form>
      </Modal>
    </div>
  );
}
