import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const PROCESSES = ['Fully Washed', 'Natural', 'Honey', 'Anaerobic'];
const STATUSES = ['received', 'processing', 'dried', 'graded', 'exported'];
const EMPTY = { batch_code: '', farmer_id: '', washing_station_id: '', process_type: 'Fully Washed', cherry_kg: '', green_kg: '', cupping_score: '', grade: '', harvest_date: '', status: 'received' };

export default function Batches() {
  const { user } = useAuth();
  const canEdit = ['admin', 'warehouse_manager'].includes(user?.role);
  const [list, setList] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);

  const load = async () => { setLoading(true); const { data } = await api.get('/impexcor/batches'); setList(data.data); setLoading(false); };
  useEffect(() => {
    load();
    api.get('/impexcor/farmers').then((r) => setFarmers(r.data.data));
    api.get('/impexcor/stations').then((r) => setStations(r.data.data));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      farmer_id: form.farmer_id ? Number(form.farmer_id) : null,
      washing_station_id: form.washing_station_id ? Number(form.washing_station_id) : null,
      cherry_kg: form.cherry_kg ? Number(form.cherry_kg) : null,
      green_kg: form.green_kg ? Number(form.green_kg) : null,
      cupping_score: form.cupping_score ? Number(form.cupping_score) : null,
      harvest_date: form.harvest_date || null,
    };
    try {
      if (editId) await api.put(`/impexcor/batches/${editId}`, payload);
      else await api.post('/impexcor/batches', payload);
      toast.success('Saved'); setModal(false); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const remove = async (id) => { if (!confirm('Delete batch?')) return; await api.delete(`/impexcor/batches/${id}`); toast.success('Deleted'); load(); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Coffee Batches</h1>
        {canEdit && <button className="btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setModal(true); }}><Plus size={18} /> Add Batch</button>}
      </div>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr><th className="th">Batch</th><th className="th">Farmer</th><th className="th">Station</th><th className="th">Process</th><th className="th">Green (kg)</th><th className="th">Cup</th><th className="th">Status</th>{canEdit && <th className="th"></th>}</tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td className="td font-mono font-medium">{b.batch_code}</td>
                  <td className="td">{b.farmer_name || '-'}</td>
                  <td className="td">{b.station_name || '-'}</td>
                  <td className="td">{b.process_type}</td>
                  <td className="td">{b.green_kg || '-'}</td>
                  <td className="td">{b.cupping_score || '-'}</td>
                  <td className="td"><span className="badge bg-coffee-100 text-coffee-700">{b.status}</span></td>
                  {canEdit && <td className="td"><div className="flex gap-1">
                    <button className="btn-ghost p-1" onClick={() => { setForm({ ...EMPTY, ...b, farmer_id: b.farmer_id || '', washing_station_id: b.washing_station_id || '', cherry_kg: b.cherry_kg || '', green_kg: b.green_kg || '', cupping_score: b.cupping_score || '', harvest_date: b.harvest_date ? b.harvest_date.slice(0, 10) : '' }); setEditId(b.id); setModal(true); }}><Pencil size={16} /></button>
                    <button className="btn-ghost p-1 text-red-600" onClick={() => remove(b.id)}><Trash2 size={16} /></button>
                  </div></td>}
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={8}>No batches</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Batch' : 'New Batch'}
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="grid grid-cols-2 gap-3" onSubmit={save}>
          <div className="col-span-2"><label className="label">Batch Code</label><input className="input" value={form.batch_code} onChange={set('batch_code')} required /></div>
          <div><label className="label">Farmer</label><select className="input" value={form.farmer_id} onChange={set('farmer_id')}><option value="">—</option>{farmers.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select></div>
          <div><label className="label">Station</label><select className="input" value={form.washing_station_id} onChange={set('washing_station_id')}><option value="">—</option>{stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label className="label">Process</label><select className="input" value={form.process_type} onChange={set('process_type')}>{PROCESSES.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div><label className="label">Status</label><select className="input" value={form.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div><label className="label">Cherry (kg)</label><input className="input" type="number" value={form.cherry_kg} onChange={set('cherry_kg')} /></div>
          <div><label className="label">Green (kg)</label><input className="input" type="number" value={form.green_kg} onChange={set('green_kg')} /></div>
          <div><label className="label">Cupping Score</label><input className="input" type="number" step="0.1" value={form.cupping_score} onChange={set('cupping_score')} /></div>
          <div><label className="label">Grade</label><input className="input" value={form.grade} onChange={set('grade')} /></div>
          <div className="col-span-2"><label className="label">Harvest Date</label><input className="input" type="date" value={form.harvest_date} onChange={set('harvest_date')} /></div>
        </form>
      </Modal>
    </div>
  );
}
