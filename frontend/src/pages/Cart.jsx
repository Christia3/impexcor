import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Minus, Plus } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatMoney } from '../utils/format';
import { EmptyState } from '../components/ui';

export default function Cart() {
  const { items, updateQty, remove, subtotal } = useCart();
  const navigate = useNavigate();

  if (!items.length) return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Cart</h1>
      <EmptyState message={<span>Your cart is empty. <Link to="/shop" className="text-coffee-600">Browse coffee</Link></span>} />
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Cart</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          {items.map((it) => (
            <div key={it.product_id} className="card flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-coffee-50 dark:bg-coffee-700">
                {it.image_url && <img src={it.image_url} alt={it.name} className="h-full w-full object-cover" />}
              </div>
              <div className="flex-1">
                <p className="font-medium text-coffee-800 dark:text-cream-100">{it.name}</p>
                <p className="text-sm text-coffee-400">{formatMoney(it.unit_price)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button className="btn-ghost p-1" onClick={() => updateQty(it.product_id, it.quantity - 1)}><Minus size={14} /></button>
                <span className="w-8 text-center">{it.quantity}</span>
                <button className="btn-ghost p-1" onClick={() => updateQty(it.product_id, it.quantity + 1)}><Plus size={14} /></button>
              </div>
              <p className="w-24 text-right font-medium">{formatMoney(it.unit_price * it.quantity)}</p>
              <button className="btn-ghost p-1 text-red-600" onClick={() => remove(it.product_id)}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>

        <div className="card h-fit space-y-3">
          <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Summary</h3>
          <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
          <button className="btn-primary w-full" onClick={() => navigate('/checkout')}>Proceed to Checkout</button>
        </div>
      </div>
    </div>
  );
}
