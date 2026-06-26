import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Coffee } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', phone: '' });
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(form);
      toast.success('Account created!');
      navigate('/shop');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream-100 p-6 dark:bg-coffee-900">
      <div className="w-full max-w-sm card">
        <div className="mb-4 flex items-center gap-2 text-coffee-700"><Coffee /> <span className="text-xl font-bold">Impexcor</span></div>
        <h2 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Create account</h2>
        <p className="mb-6 text-sm text-coffee-400">Join to shop specialty Rwandan coffee</p>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label">Full name</label><input className="input" value={form.full_name} onChange={set('full_name')} required /></div>
          <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={set('email')} required /></div>
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} /></div>
          <div><label className="label">Password</label><input className="input" type="password" minLength={6} value={form.password} onChange={set('password')} required /></div>
          <button className="btn-primary w-full" disabled={loading}>{loading ? 'Creating...' : 'Register'}</button>
        </form>
        <p className="mt-4 text-sm">Have an account? <Link to="/login" className="text-coffee-600 font-medium">Sign in</Link></p>
      </div>
    </div>
  );
}
