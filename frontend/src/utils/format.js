export const formatMoney = (v) =>
  `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })} RWF`;

export const formatDate = (v) => (v ? new Date(v).toLocaleDateString() : '-');

export const formatDateTime = (v) => (v ? new Date(v).toLocaleString() : '-');

export const STATUS_COLORS = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-blue-100 text-blue-800',
  processing: 'bg-indigo-100 text-indigo-800',
  packed: 'bg-purple-100 text-purple-800',
  shipped: 'bg-cyan-100 text-cyan-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  paid: 'bg-green-100 text-green-800',
  unpaid: 'bg-amber-100 text-amber-800',
  refunded: 'bg-gray-100 text-gray-800',
};
