import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';

export default function Categories() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [editId, setEditId] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get('/categories');
    setList(data.data); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editId) await api.put(`/categories/${editId}`, form);
      else await api.post('/categories', form);
      toast.success('Saved'); setModal(false); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const remove = async (id) => {
    if (!confirm('Delete category?')) return;
    await api.delete(`/categories/${id}`); toast.success('Deleted'); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Categories</h1>
        <button className="btn-primary" onClick={() => { setForm({ name: '', description: '' }); setEditId(null); setModal(true); }}>
          <Plus size={18} /> Add Category
        </button>
      </div>

      {loading ? <Spinner /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <div key={c.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-coffee-800 dark:text-cream-100">{c.name}</h3>
                  <p className="mt-1 text-sm text-coffee-400">{c.description || 'No description'}</p>
                  <p className="mt-2 text-xs text-coffee-500">{c.product_count} products</p>
                </div>
                <div className="flex gap-1">
                  <button className="btn-ghost p-1" onClick={() => { setForm({ name: c.name, description: c.description || '' }); setEditId(c.id); setModal(true); }}><Pencil size={16} /></button>
                  <button className="btn-ghost p-1 text-red-600" onClick={() => remove(c.id)}><Trash2 size={16} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Category' : 'New Category'}
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="space-y-3" onSubmit={save}>
          <div><label className="label">Name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="label">Description</label><textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </form>
      </Modal>
    </div>
  );
}
