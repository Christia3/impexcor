import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';
import { formatDate } from '../utils/format';

const ROLES = ['admin', 'sales_manager', 'warehouse_manager', 'customer'];
const EMPTY = { full_name: '', email: '', password: '', phone: '', role: 'sales_manager' };

export default function Users() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/users', { params: { role: roleFilter } });
    setList(data.data); setLoading(false);
  }, [roleFilter]);

  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editId) {
        const { full_name, phone, role } = form;
        await api.put(`/users/${editId}`, { full_name, phone, role });
      } else {
        await api.post('/users', form);
      }
      toast.success('Saved'); setModal(false); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const remove = async (id) => {
    if (!confirm('Delete user?')) return;
    try { await api.delete(`/users/${id}`); toast.success('Deleted'); load(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Users</h1>
        <button className="btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setModal(true); }}><Plus size={18} /> Add User</button>
      </div>

      <select className="input w-auto" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
        <option value="">All roles</option>
        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Active</th><th className="th">Joined</th><th className="th">Actions</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td className="td font-medium">{u.full_name}</td>
                  <td className="td">{u.email}</td>
                  <td className="td"><span className="badge bg-coffee-100 text-coffee-700">{u.role}</span></td>
                  <td className="td">{u.is_active ? 'Yes' : 'No'}</td>
                  <td className="td">{formatDate(u.created_at)}</td>
                  <td className="td">
                    <div className="flex gap-1">
                      <button className="btn-ghost p-1" onClick={() => { setForm({ ...EMPTY, full_name: u.full_name, email: u.email, phone: u.phone || '', role: u.role }); setEditId(u.id); setModal(true); }}><Pencil size={16} /></button>
                      <button className="btn-ghost p-1 text-red-600" onClick={() => remove(u.id)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={6}>No users</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit User' : 'New User'}
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="space-y-3" onSubmit={save}>
          <div><label className="label">Full name</label><input className="input" value={form.full_name} onChange={set('full_name')} required /></div>
          <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={set('email')} disabled={!!editId} required /></div>
          {!editId && <div><label className="label">Password</label><input className="input" type="password" value={form.password} onChange={set('password')} required /></div>}
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} /></div>
          <div><label className="label">Role</label>
            <select className="input" value={form.role} onChange={set('role')}>{ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
