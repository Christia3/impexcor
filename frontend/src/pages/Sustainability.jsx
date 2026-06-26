import { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Sprout, Factory, Award, Star, Leaf } from 'lucide-react';
import api from '../api/client';
import { Spinner, StatCard } from '../components/ui';

export default function Sustainability() {
  const [data, setData] = useState(null);

  useEffect(() => { api.get('/impexcor/sustainability').then((r) => setData(r.data.data)).catch(() => {}); }, []);

  if (!data) return <Spinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-coffee-800 dark:text-cream-100"><Leaf className="text-green-600" /> Sustainability & Impact</h1>
        <p className="text-coffee-400">Our commitment to farmers, quality, and traceable specialty coffee.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Sprout} label="Total Farmers" value={data.farmers?.total ?? 0} accent="text-green-600" />
        <StatCard icon={Award} label="Certified Farmers" value={data.certified_farmers} accent="text-green-600" />
        <StatCard icon={Factory} label="Washing Stations" value={data.washing_stations} />
        <StatCard icon={Star} label="Avg Cupping Score" value={data.avg_cupping_score || '-'} accent="text-amber-600" />
      </div>

      <div className="card">
        <p className="text-sm text-coffee-400">Total farmed area</p>
        <p className="text-2xl font-bold text-coffee-800 dark:text-cream-100">{Number(data.farmers?.total_ha || 0).toLocaleString()} hectares</p>
      </div>

      <div className="card">
        <h3 className="mb-4 font-semibold text-coffee-800 dark:text-cream-100">Green Coffee by Process Method (kg)</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data.by_process}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
            <XAxis dataKey="process" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="green_kg" fill="#3f7a4e" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
