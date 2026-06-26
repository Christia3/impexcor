import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Coffee } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO = [
  ['Admin', 'admin@impexcor.rw', 'Admin@123'],
  ['Sales', 'sales@impexcor.rw', 'Sales@123'],
  ['Warehouse', 'warehouse@impexcor.rw', 'Warehouse@123'],
  ['Customer', 'customer@example.com', 'Customer@123'],
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-center bg-coffee-700 p-12 text-cream-100"
        style={{ backgroundImage: 'linear-gradient(rgba(87,61,44,0.85),rgba(44,31,23,0.9)), url(https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=900)', backgroundSize: 'cover' }}>
        <Coffee size={48} />
        <h1 className="mt-6 text-4xl font-extrabold">Impexcor Coffee</h1>
        <p className="mt-3 max-w-md text-cream-200">
          Specialty coffee from the hills of Rwanda — production, processing, traceability and export, all in one platform.
        </p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-6 flex items-center gap-2 text-coffee-700">
            <Coffee /> <span className="text-2xl font-bold">Impexcor</span>
          </div>
          <h2 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Sign in</h2>
          <p className="mb-6 text-sm text-coffee-400">Access your dashboard or store</p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button className="btn-primary w-full" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
          </form>
          <p className="mt-4 text-sm">No account? <Link to="/register" className="text-coffee-600 font-medium">Register</Link></p>

          <div className="mt-6 rounded-lg bg-coffee-50 p-3 dark:bg-coffee-800">
            <p className="mb-2 text-xs font-semibold text-coffee-500">Demo accounts (click to fill)</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO.map(([label, em, pw]) => (
                <button key={em} type="button" onClick={() => { setEmail(em); setPassword(pw); }}
                  className="rounded border border-coffee-200 px-2 py-1 text-xs hover:bg-coffee-100 dark:border-coffee-600">
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
