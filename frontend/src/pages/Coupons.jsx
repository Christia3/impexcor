import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';
import { formatDate } from '../utils/format';

const EMPTY = { code: '', discount_type: 'percent', discount_value: 10, min_order_total: 0, usage_limit: '', expires_at: '', is_active: true };

export default function Coupons() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = async () => { setLoading(true); const { data } = await api.get('/coupons'); setList(data.data); setLoading(false); };
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post('/coupons', {
        ...form,
        discount_value: Number(form.discount_value),
        min_order_total: Number(form.min_order_total) || 0,
        usage_limit: form.usage_limit ? Number(form.usage_limit) : undefined,
        expires_at: form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : undefined,
      });
      toast.success('Coupon created'); setModal(false); setForm(EMPTY); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const remove = async (id) => { if (!confirm('Delete coupon?')) return; await api.delete(`/coupons/${id}`); toast.success('Deleted'); load(); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Coupons</h1>
        <button className="btn-primary" onClick={() => { setForm(EMPTY); setModal(true); }}><Plus size={18} /> Add Coupon</button>
      </div>

      {loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr><th className="th">Code</th><th className="th">Discount</th><th className="th">Min Order</th><th className="th">Used / Limit</th><th className="th">Expires</th><th className="th">Active</th><th className="th"></th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td className="td font-mono font-medium">{c.code}</td>
                  <td className="td">{c.discount_type === 'percent' ? `${c.discount_value}%` : `${c.discount_value} RWF`}</td>
                  <td className="td">{c.min_order_total}</td>
                  <td className="td">{c.used_count} / {c.usage_limit ?? '∞'}</td>
                  <td className="td">{c.expires_at ? formatDate(c.expires_at) : '-'}</td>
                  <td className="td">{c.is_active ? 'Yes' : 'No'}</td>
                  <td className="td"><button className="btn-ghost p-1 text-red-600" onClick={() => remove(c.id)}><Trash2 size={16} /></button></td>
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={7}>No coupons</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="New Coupon"
        footer={<><button className="btn-secondary" onClick={() => setModal(false)}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
        <form className="grid grid-cols-2 gap-3" onSubmit={save}>
          <div className="col-span-2"><label className="label">Code</label><input className="input" value={form.code} onChange={set('code')} required /></div>
          <div><label className="label">Type</label><select className="input" value={form.discount_type} onChange={set('discount_type')}><option value="percent">Percent</option><option value="fixed">Fixed</option></select></div>
          <div><label className="label">Value</label><input className="input" type="number" value={form.discount_value} onChange={set('discount_value')} /></div>
          <div><label className="label">Min Order</label><input className="input" type="number" value={form.min_order_total} onChange={set('min_order_total')} /></div>
          <div><label className="label">Usage Limit</label><input className="input" type="number" value={form.usage_limit} onChange={set('usage_limit')} /></div>
          <div className="col-span-2"><label className="label">Expires</label><input className="input" type="date" value={form.expires_at} onChange={set('expires_at')} /></div>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Active</label>
        </form>
      </Modal>
    </div>
  );
}
