import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Factory } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const EMPTY = { name: '', district: '', sector: '', capacity_kg: '', manager: '', altitude_m: '' };

export default function Stations() {
  const { user } = useAuth();
  const canEdit = ['admin', 'warehouse_manager'].includes(user?.role);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);

  const load = async () => { setLoading(true); const { data } = await api.get('/impexcor/stations'); setList(data.data); setLoading(false); };
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const payload = { ...form, capacity_kg: form.capacity_kg ? Number(form.capacity_kg) : undefined, altitude_m: form.altitude_m ? Number(form.altitude_m) : undefined };
    try {
      if (editId) await api.put(`/impexcor/stations/${editId}`, payload);
      else await api.post('/impexcor/stations', payload);
      toast.success('Saved'); setModal(false); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const remove = async (id) => { if (!confirm('Delete station?')) return; await api.delete(`/impexcor/stations/${id}`); toast.success('Deleted'); load(); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Washing Stations</h1>
        {canEdit && <button className="btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setModal(true); }}><Plus size={18} /> Add Station</button>}
      </div>

      {loading ? <Spinner /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <div key={s.id} className="card">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-coffee-700 dark:text-cream-100"><Factory size={20} /><h3 className="font-semibold">{s.name}</h3></div>
                {canEdit && <div className="flex gap-1">
                  <button className="btn-ghost p-1" onClick={() => { setForm({ name: s.name || '', district: s.district || '', sector: s.sector || '', manager: s.manager || '', capacity_kg: s.capacity_kg || '', altitude_m: s.altitude_m || '' }); setEditId(s.id); setModal(true); }}><Pencil size={16} /></button>
                  <button className="btn-ghost p-1 text-red-600" onClick={() => remove(s.id)}><Trash2 size={16} /></button>
                </div>}
              </div>
              <div className="mt-3 space-y-1 text-sm text-coffee-500 dark:text-cream-200">
                <p>{s.district}{s.sector ? `, ${s.sector}` : ''}</p>
                {s.manager && <p>Manager: {s.manager}</p>}
                {s.capacity_kg && <p>Capacity: {Number(s.capacity_kg).toLocaleString()} kg</p>}
                <p className="pt-2 text-xs text-coffee-400">{s.farmer_count} farmers · {s.batch_count} batches</p>
              </div>
            </div>
          ))}
          {!list.length && <p className="text-coffee-400">No stations</p>}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Station' : 'New Station'}
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="grid grid-cols-2 gap-3" onSubmit={save}>
          <div className="col-span-2"><label className="label">Name</label><input className="input" value={form.name} onChange={set('name')} required /></div>
          <div><label className="label">District</label><input className="input" value={form.district} onChange={set('district')} /></div>
          <div><label className="label">Sector</label><input className="input" value={form.sector} onChange={set('sector')} /></div>
          <div><label className="label">Manager</label><input className="input" value={form.manager} onChange={set('manager')} /></div>
          <div><label className="label">Capacity (kg)</label><input className="input" type="number" value={form.capacity_kg} onChange={set('capacity_kg')} /></div>
          <div><label className="label">Altitude (m)</label><input className="input" type="number" value={form.altitude_m} onChange={set('altitude_m')} /></div>
        </form>
      </Modal>
    </div>
  );
}
