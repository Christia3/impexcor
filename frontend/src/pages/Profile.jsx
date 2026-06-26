import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user, reload } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '', address: '', country: '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });

  useEffect(() => {
    if (user) setForm({ full_name: user.full_name || '', phone: user.phone || '', address: user.address || '', country: user.country || '' });
  }, [user]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const saveProfile = async (e) => {
    e.preventDefault();
    try { await api.put('/users/me', form); await reload(); toast.success('Profile updated'); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const changePw = async (e) => {
    e.preventDefault();
    try { await api.post('/auth/change-password', pw); toast.success('Password changed'); setPw({ current_password: '', new_password: '' }); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-coffee-800 dark:text-cream-100">Profile</h1>

      <form className="card space-y-3" onSubmit={saveProfile}>
        <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Personal Information</h3>
        <div><label className="label">Full name</label><input className="input" value={form.full_name} onChange={set('full_name')} /></div>
        <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} /></div>
        {user?.role === 'customer' && <>
          <div><label className="label">Address</label><input className="input" value={form.address} onChange={set('address')} /></div>
          <div><label className="label">Country</label><input className="input" value={form.country} onChange={set('country')} /></div>
        </>}
        <button className="btn-primary">Save</button>
      </form>

      <form className="card space-y-3" onSubmit={changePw}>
        <h3 className="font-semibold text-coffee-800 dark:text-cream-100">Change Password</h3>
        <div><label className="label">Current password</label><input className="input" type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required /></div>
        <div><label className="label">New password</label><input className="input" type="password" minLength={6} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required /></div>
        <button className="btn-primary">Update Password</button>
      </form>
    </div>
  );
}
