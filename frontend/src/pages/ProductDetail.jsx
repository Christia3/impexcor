import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShoppingCart, Heart, Star, MapPin, Sprout, Factory } from 'lucide-react';
import api from '../api/client';
import { Spinner } from '../components/ui';
import { formatMoney, formatDate } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function ProductDetail() {
  const { id } = useParams();
  const { add } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [trace, setTrace] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [qty, setQty] = useState(1);
  const [review, setReview] = useState({ rating: 5, comment: '' });

  const loadReviews = useCallback(() => api.get(`/products/${id}/reviews`).then((r) => setReviews(r.data.data)), [id]);

  useEffect(() => {
    api.get(`/products/${id}`).then((r) => setProduct(r.data.data));
    api.get(`/products/${id}/trace`).then((r) => setTrace(r.data.data)).catch(() => {});
    loadReviews();
  }, [id, loadReviews]);

  const isCustomer = user?.role === 'customer';

  const addToCart = () => {
    if (!isCustomer) { toast.error('Sign in as a customer to shop'); return; }
    add(product, qty); toast.success('Added to cart');
  };

  const addWishlist = async () => {
    try { await api.post(`/reviews/wishlist/${id}`); toast.success('Added to wishlist'); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try { await api.post(`/products/${id}/reviews`, review); toast.success('Review posted'); setReview({ rating: 5, comment: '' }); loadReviews(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  if (!product) return <Spinner />;
  const p = product;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card aspect-square overflow-hidden p-0 bg-coffee-50 dark:bg-coffee-700">
          {p.image_url ? <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-coffee-300">No image</div>}
        </div>

        <div>
          <h1 className="text-3xl font-bold text-coffee-800 dark:text-cream-100">{p.name}</h1>
          <p className="mt-1 text-coffee-400">{p.coffee_type} · {p.process_type} · {p.roast_level} roast</p>
          {p.cupping_score && <p className="mt-2 flex items-center gap-1 text-amber-600"><Star size={16} fill="currentColor" /> {p.cupping_score} cupping score</p>}
          <p className="mt-4 text-2xl font-bold text-coffee-700 dark:text-cream-100">{formatMoney(p.unit_price)}</p>
          <p className="mt-1 text-sm text-coffee-400">{p.weight_grams}g · {p.stock_quantity > 0 ? `${p.stock_quantity} in stock` : 'Out of stock'}</p>
          <p className="mt-4 text-coffee-600 dark:text-cream-200">{p.description}</p>

          {p.certification && <span className="mt-3 inline-block badge bg-green-100 text-green-700">{p.certification}</span>}

          <div className="mt-6 flex items-center gap-3">
            <input type="number" min="1" max={p.stock_quantity} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} className="input w-20" />
            <button className="btn-primary" onClick={addToCart} disabled={p.stock_quantity <= 0}><ShoppingCart size={18} /> Add to Cart</button>
            {isCustomer && <button className="btn-secondary" onClick={addWishlist}><Heart size={18} /></button>}
          </div>
        </div>
      </div>

      {trace && (
        <div className="card">
          <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Traceability</h3>
          <div className="grid gap-4 sm:grid-cols-3 text-sm">
            <div className="rounded-lg bg-coffee-50 p-4 dark:bg-coffee-700">
              <div className="flex items-center gap-2 font-medium text-coffee-700 dark:text-cream-100"><Sprout size={16} /> Farmer</div>
              <p className="mt-2">{trace.farmer_name || 'N/A'}</p>
              <p className="text-coffee-400">{trace.farmer_district || ''}</p>
            </div>
            <div className="rounded-lg bg-coffee-50 p-4 dark:bg-coffee-700">
              <div className="flex items-center gap-2 font-medium text-coffee-700 dark:text-cream-100"><Factory size={16} /> Washing Station</div>
              <p className="mt-2">{trace.washing_station || 'N/A'}</p>
              <p className="text-coffee-400">{trace.station_district || ''}</p>
            </div>
            <div className="rounded-lg bg-coffee-50 p-4 dark:bg-coffee-700">
              <div className="flex items-center gap-2 font-medium text-coffee-700 dark:text-cream-100"><MapPin size={16} /> Batch</div>
              <p className="mt-2">{trace.batch_code || 'N/A'}</p>
              <p className="text-coffee-400">{trace.batch_process || ''} {trace.batch_cupping ? `· ${trace.batch_cupping}` : ''}</p>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Reviews</h3>
        {isCustomer && (
          <form className="mb-4 space-y-2" onSubmit={submitReview}>
            <div className="flex items-center gap-2">
              <select className="input w-auto" value={review.rating} onChange={(e) => setReview({ ...review, rating: Number(e.target.value) })}>
                {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} ★</option>)}
              </select>
              <input className="input flex-1" placeholder="Write a review..." value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} />
              <button className="btn-primary">Post</button>
            </div>
          </form>
        )}
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="border-b border-coffee-50 pb-2 dark:border-coffee-700">
              <div className="flex items-center gap-2">
                <span className="font-medium">{r.customer_name || 'Customer'}</span>
                <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                <span className="text-xs text-coffee-400">{formatDate(r.created_at)}</span>
              </div>
              {r.comment && <p className="text-sm text-coffee-600 dark:text-cream-200">{r.comment}</p>}
            </div>
          ))}
          {!reviews.length && <p className="text-coffee-400">No reviews yet</p>}
        </div>
      </div>
    </div>
  );
}
