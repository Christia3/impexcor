import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const EMPTY = { full_name: '', national_id: '', phone: '', district: '', sector: '', washing_station_id: '', farm_size_ha: '', number_of_trees: '', certifications: '' };

export default function Farmers() {
  const { user } = useAuth();
  const canEdit = ['admin', 'warehouse_manager'].includes(user?.role);
  const [list, setList] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/impexcor/farmers', { params: { search } });
    setList(data.data); setLoading(false);
  }, [search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/impexcor/stations').then((r) => setStations(r.data.data)); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      washing_station_id: form.washing_station_id ? Number(form.washing_station_id) : null,
      farm_size_ha: form.farm_size_ha ? Number(form.farm_size_ha) : undefined,
      number_of_trees: form.number_of_trees ? Number(form.number_of_trees) : undefined,
    };
    try {
      if (editId) await api.put(`/impexcor/farmers/${editId}`, payload);
      else await api.post('/impexcor/farmers', payload);
      toast.success('Saved'); setModal(false); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const remove = async (id) => { if (!confirm('Delete farmer?')) return; await api.delete(`/impexcor/farmers/${id}`); toast.success('Deleted'); load(); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Farmers</h1>
        {canEdit && <button className="btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setModal(true); }}><Plus size={18} /> Add Farmer</button>}
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-3 text-coffee-300" />
        <input className="input pl-9" placeholder="Search farmers..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">District</th><th className="th">Station</th><th className="th">Farm (ha)</th><th className="th">Batches</th><th className="th">Certified</th>{canEdit && <th className="th"></th>}</tr></thead>
            <tbody>
              {list.map((f) => (
                <tr key={f.id}>
                  <td className="td font-medium">{f.full_name}</td>
                  <td className="td">{f.district || '-'}</td>
                  <td className="td">{f.station_name || '-'}</td>
                  <td className="td">{f.farm_size_ha || '-'}</td>
                  <td className="td">{f.batch_count}</td>
                  <td className="td">{f.certifications ? <span className="badge bg-green-100 text-green-700">{f.certifications}</span> : '-'}</td>
                  {canEdit && (
                    <td className="td"><div className="flex gap-1">
                      <button className="btn-ghost p-1" onClick={() => { setForm({ ...EMPTY, ...f, washing_station_id: f.washing_station_id || '', farm_size_ha: f.farm_size_ha || '', number_of_trees: f.number_of_trees || '' }); setEditId(f.id); setModal(true); }}><Pencil size={16} /></button>
                      <button className="btn-ghost p-1 text-red-600" onClick={() => remove(f.id)}><Trash2 size={16} /></button>
                    </div></td>
                  )}
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={7}>No farmers</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Farmer' : 'New Farmer'}
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="grid grid-cols-2 gap-3" onSubmit={save}>
          <div className="col-span-2"><label className="label">Full name</label><input className="input" value={form.full_name} onChange={set('full_name')} required /></div>
          <div><label className="label">National ID</label><input className="input" value={form.national_id} onChange={set('national_id')} /></div>
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} /></div>
          <div><label className="label">District</label><input className="input" value={form.district} onChange={set('district')} /></div>
          <div><label className="label">Sector</label><input className="input" value={form.sector} onChange={set('sector')} /></div>
          <div><label className="label">Washing Station</label>
            <select className="input" value={form.washing_station_id} onChange={set('washing_station_id')}>
              <option value="">—</option>{stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div><label className="label">Farm Size (ha)</label><input className="input" type="number" step="0.1" value={form.farm_size_ha} onChange={set('farm_size_ha')} /></div>
          <div><label className="label">Number of Trees</label><input className="input" type="number" value={form.number_of_trees} onChange={set('number_of_trees')} /></div>
          <div className="col-span-2"><label className="label">Certifications</label><input className="input" value={form.certifications} onChange={set('certifications')} placeholder="e.g. Fair Trade, Organic" /></div>
        </form>
      </Modal>
    </div>
  );
}
