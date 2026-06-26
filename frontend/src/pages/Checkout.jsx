import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Tag } from 'lucide-react';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/format';

const METHODS = ['credit_card', 'visa', 'mastercard', 'mobile_money', 'bank_transfer', 'paypal'];

export default function Checkout() {
  const { items, subtotal, clear } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [address, setAddress] = useState(user?.address || '');
  const [method, setMethod] = useState('mobile_money');
  const [notes, setNotes] = useState('');
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState(0);
  const [loading, setLoading] = useState(false);

  const applyCoupon = async () => {
    try {
      const { data } = await api.get(`/coupons/validate/${coupon}`);
      const d = data.data;
      const disc = d.discount_type === 'percent' ? (subtotal * d.discount_value) / 100 : d.discount_value;
      setDiscount(Math.min(disc, subtotal));
      toast.success('Coupon applied');
    } catch (err) { setDiscount(0); toast.error(err.response?.data?.error || 'Invalid coupon'); }
  };

  const placeOrder = async () => {
    if (!address.trim()) { toast.error('Shipping address required'); return; }
    setLoading(true);
    try {
      const { data } = await api.post('/orders/checkout', {
        items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
        shipping_address: address, payment_method: method, coupon_code: coupon || undefined, notes,
      });
      clear();
      toast.success('Order placed!');
      navigate(`/orders/${data.data.id}`);
    } catch (err) { toast.error(err.response?.data?.error || 'Checkout failed'); }
    finally { setLoading(false); }
  };

  if (!items.length) { navigate('/shop'); return null; }
  const total = subtotal - discount;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Checkout</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="card space-y-3">
            <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Shipping</h3>
            <div><label className="label">Shipping address</label><textarea className="input" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} /></div>
            <div><label className="label">Notes (optional)</label><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </div>
          <div className="card space-y-3">
            <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Payment Method</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`rounded-lg border px-3 py-2 text-sm capitalize ${method === m ? 'border-coffee-500 bg-coffee-50 dark:bg-coffee-700' : 'border-coffee-200 dark:border-coffee-600'}`}>
                  {m.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card h-fit space-y-3">
          <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Order Summary</h3>
          {items.map((i) => (
            <div key={i.product_id} className="flex justify-between text-sm">
              <span>{i.name} × {i.quantity}</span><span>{formatMoney(i.unit_price * i.quantity)}</span>
            </div>
          ))}
          <div className="flex gap-2 pt-2">
            <input className="input" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
            <button className="btn-secondary" onClick={applyCoupon}><Tag size={16} /></button>
          </div>
          <div className="border-t border-coffee-100 pt-2 dark:border-coffee-700">
            <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
            {discount > 0 && <div className="flex justify-between text-sm text-green-600"><span>Discount</span><span>-{formatMoney(discount)}</span></div>}
            <div className="mt-1 flex justify-between font-bold"><span>Total</span><span>{formatMoney(total)}</span></div>
          </div>
          <button className="btn-primary w-full" onClick={placeOrder} disabled={loading}>{loading ? 'Placing...' : 'Place Order'}</button>
        </div>
      </div>
    </div>
  );
}
