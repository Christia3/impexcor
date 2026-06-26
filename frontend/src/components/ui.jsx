import { X } from 'lucide-react';
import { STATUS_COLORS } from '../utils/format';

export function Spinner({ className = '' }) {
  return (
    <div className={`flex justify-center py-10 ${className}`}>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-coffee-200 border-t-coffee-600" />
    </div>
  );
}

export function StatusBadge({ status }) {
  const color = STATUS_COLORS[status] || 'bg-coffee-100 text-coffee-800';
  return <span className={`badge ${color}`}>{String(status || '').replace(/_/g, ' ')}</span>;
}

export function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl bg-white shadow-xl dark:bg-coffee-800 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-coffee-100 px-5 py-3 dark:border-coffee-700">
          <h3 className="font-semibold text-coffee-800 dark:text-cream-100">{title}</h3>
          <button onClick={onClose} className="text-coffee-400 hover:text-coffee-700">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-coffee-100 px-5 py-3 dark:border-coffee-700">{footer}</div>}
      </div>
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <button className="btn-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Prev</button>
      <span className="text-sm">Page {page} of {pages}</span>
      <button className="btn-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}

export function EmptyState({ message }) {
  return <div className="card text-center text-coffee-400">{message}</div>;
}

export function StatCard({ icon: Icon, label, value, accent = 'text-coffee-600' }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`rounded-lg bg-coffee-50 p-3 dark:bg-coffee-700 ${accent}`}>
        <Icon size={22} />
      </div>
      <div>
        <p className="text-sm text-coffee-400 dark:text-cream-200">{label}</p>
        <p className="text-xl font-bold text-coffee-800 dark:text-cream-100">{value}</p>
      </div>
    </div>
  );
}
