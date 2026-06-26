import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { ArrowDownToLine, Settings } from 'lucide-react';
import api from '../api/client';
import { Spinner, Modal } from '../components/ui';

export default function Inventory() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('stock');
  const [movements, setMovements] = useState([]);
  const [moveModal, setMoveModal] = useState(false);
  const [cfgModal, setCfgModal] = useState(false);
  const [active, setActive] = useState(null);
  const [move, setMove] = useState({ movement_type: 'incoming', quantity: 1, reference: '', note: '' });
  const [cfg, setCfg] = useState({ minimum_stock: 0, reorder_level: 0, warehouse_location: '' });

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.get('/inventory');
    setList(data.data); setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (tab === 'movements') api.get('/inventory/movements').then((r) => setMovements(r.data.data)); }, [tab]);

  const openMove = (row) => { setActive(row); setMove({ movement_type: 'incoming', quantity: 1, reference: '', note: '' }); setMoveModal(true); };
  const openCfg = (row) => { setActive(row); setCfg({ minimum_stock: row.minimum_stock, reorder_level: row.reorder_level, warehouse_location: row.warehouse_location || '' }); setCfgModal(true); };

  const submitMove = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/inventory/${active.product_id}/movements`, { ...move, quantity: Number(move.quantity) });
      toast.success('Movement recorded'); setMoveModal(false); load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const submitCfg = async (e) => {
    e.preventDefault();
    await api.put(`/inventory/${active.product_id}`, {
      minimum_stock: Number(cfg.minimum_stock), reorder_level: Number(cfg.reorder_level), warehouse_location: cfg.warehouse_location,
    });
    toast.success('Updated'); setCfgModal(false); load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Inventory</h1>

      <div className="flex gap-2">
        <button className={tab === 'stock' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('stock')}>Stock</button>
        <button className={tab === 'movements' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('movements')}>Movements</button>
      </div>

      {tab === 'stock' && (loading ? <Spinner /> : (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr>
              <th className="th">Product</th><th className="th">On Hand</th><th className="th">Min</th>
              <th className="th">Reorder</th><th className="th">Location</th><th className="th">Status</th><th className="th">Actions</th>
            </tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={r.is_low ? 'bg-red-50 dark:bg-red-900/20' : ''}>
                  <td className="td font-medium">{r.product_name}</td>
                  <td className="td">{r.quantity_on_hand}</td>
                  <td className="td">{r.minimum_stock}</td>
                  <td className="td">{r.reorder_level}</td>
                  <td className="td">{r.warehouse_location || '-'}</td>
                  <td className="td">{r.is_low ? <span className="badge bg-red-100 text-red-700">Low</span> : <span className="badge bg-green-100 text-green-700">OK</span>}</td>
                  <td className="td">
                    <div className="flex gap-1">
                      <button className="btn-ghost p-1" title="Record movement" onClick={() => openMove(r)}><ArrowDownToLine size={16} /></button>
                      <button className="btn-ghost p-1" title="Configure" onClick={() => openCfg(r)}><Settings size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td className="td text-coffee-400" colSpan={7}>No inventory</td></tr>}
            </tbody>
          </table>
        </div>
      ))}

      {tab === 'movements' && (
        <div className="table-wrap">
          <table className="w-full">
            <thead><tr><th className="th">Product</th><th className="th">Type</th><th className="th">Qty</th><th className="th">Reference</th><th className="th">By</th><th className="th">Date</th></tr></thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="td">{m.product_name}</td>
                  <td className="td">
                    <span className={`badge ${m.movement_type === 'incoming' ? 'bg-green-100 text-green-700' : m.movement_type === 'outgoing' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                      {m.movement_type}
                    </span>
                  </td>
                  <td className="td">{m.quantity}</td>
                  <td className="td">{m.reference || '-'}</td>
                  <td className="td">{m.created_by_name || '-'}</td>
                  <td className="td">{new Date(m.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {!movements.length && <tr><td className="td text-coffee-400" colSpan={6}>No movements</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={moveModal} onClose={() => setMoveModal(false)} title={`Record Movement — ${active?.product_name || ''}`}
        footer={<><button className="btn-secondary" onClick={() => setMoveModal(false)}>Cancel</button><button className="btn-primary" onClick={submitMove}>Save</button></>}>
        <form className="space-y-3" onSubmit={submitMove}>
          <div><label className="label">Type</label>
            <select className="input" value={move.movement_type} onChange={(e) => setMove({ ...move, movement_type: e.target.value })}>
              <option value="incoming">Incoming</option><option value="outgoing">Outgoing</option><option value="adjustment">Adjustment</option>
            </select>
          </div>
          <div><label className="label">Quantity</label><input className="input" type="number" min="1" value={move.quantity} onChange={(e) => setMove({ ...move, quantity: e.target.value })} /></div>
          <div><label className="label">Reference</label><input className="input" value={move.reference} onChange={(e) => setMove({ ...move, reference: e.target.value })} /></div>
          <div><label className="label">Note</label><input className="input" value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={cfgModal} onClose={() => setCfgModal(false)} title={`Configure — ${active?.product_name || ''}`}
        footer={<><button className="btn-secondary" onClick={() => setCfgModal(false)}>Cancel</button><button className="btn-primary" onClick={submitCfg}>Save</button></>}>
        <form className="space-y-3" onSubmit={submitCfg}>
          <div><label className="label">Minimum Stock</label><input className="input" type="number" value={cfg.minimum_stock} onChange={(e) => setCfg({ ...cfg, minimum_stock: e.target.value })} /></div>
          <div><label className="label">Reorder Level</label><input className="input" type="number" value={cfg.reorder_level} onChange={(e) => setCfg({ ...cfg, reorder_level: e.target.value })} /></div>
          <div><label className="label">Warehouse Location</label><input className="input" value={cfg.warehouse_location} onChange={(e) => setCfg({ ...cfg, warehouse_location: e.target.value })} /></div>
        </form>
      </Modal>
    </div>
  );
}
