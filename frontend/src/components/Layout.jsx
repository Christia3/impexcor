import { useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, Coffee, ShoppingBag, Boxes, Users, Tags, Ticket, BarChart3,
  Sprout, Factory, Package, Heart, ShoppingCart, User, LogOut, Menu, Moon, Sun,
  Bell, Leaf, Store, ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useCart } from '../context/CartContext';
import i18n from '../i18n';

const NAV = {
  admin: [
    ['/', 'dashboard', LayoutDashboard],
    ['/products', 'products', Coffee],
    ['/categories', 'categories', Tags],
    ['/orders', 'orders', ShoppingBag],
    ['/inventory', 'inventory', Boxes],
    ['/customers', 'customers', Users],
    ['/users', 'users', User],
    ['/coupons', 'coupons', Ticket],
    ['/farmers', 'farmers', Sprout],
    ['/stations', 'stations', Factory],
    ['/batches', 'batches', Package],
    ['/reports', 'reports', BarChart3],
  ],
  sales_manager: [
    ['/', 'dashboard', LayoutDashboard],
    ['/products', 'products', Coffee],
    ['/orders', 'orders', ShoppingBag],
    ['/customers', 'customers', Users],
    ['/reports', 'reports', BarChart3],
  ],
  warehouse_manager: [
    ['/inventory', 'inventory', Boxes],
    ['/batches', 'batches', Package],
    ['/farmers', 'farmers', Sprout],
    ['/stations', 'stations', Factory],
  ],
  customer: [
    ['/shop', 'shop', Store],
    ['/my-orders', 'myOrders', ClipboardList],
    ['/wishlist', 'wishlist', Heart],
    ['/sustainability', 'sustainability', Leaf],
  ],
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const { count } = useCart();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const nav = NAV[user?.role] || [];

  const changeLang = (e) => { i18n.changeLanguage(e.target.value); localStorage.setItem('lang', e.target.value); };

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-coffee-800 text-cream-100 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-2 px-5 py-4 border-b border-coffee-700">
          <Coffee className="text-coffee-200" />
          <span className="font-bold text-lg">Impexcor</span>
        </div>
        <nav className="px-3 py-4 space-y-1 overflow-y-auto">
          {nav.map(([to, key, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                  isActive ? 'bg-coffee-600 text-white' : 'text-cream-200 hover:bg-coffee-700'
                }`
              }
            >
              <Icon size={18} /> {t(key)}
            </NavLink>
          ))}
        </nav>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-coffee-100 bg-cream-50 px-4 py-3 dark:bg-coffee-900 dark:border-coffee-700">
          <button className="lg:hidden btn-ghost p-2" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <div className="flex-1" />
          <select value={i18n.language} onChange={changeLang} className="input w-auto py-1 text-xs">
            <option value="en">EN</option>
            <option value="fr">FR</option>
            <option value="rw">RW</option>
          </select>
          {user?.role === 'customer' && (
            <Link to="/cart" className="relative btn-ghost p-2">
              <ShoppingCart size={20} />
              {count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-coffee-600 px-1.5 text-xs text-white">{count}</span>}
            </Link>
          )}
          <Link to="/notifications" className="btn-ghost p-2"><Bell size={20} /></Link>
          <button onClick={toggle} className="btn-ghost p-2">{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
          <Link to="/profile" className="hidden sm:flex items-center gap-2 btn-ghost">
            <User size={18} /> <span className="text-sm">{user?.full_name?.split(' ')[0]}</span>
          </Link>
          <button onClick={() => { logout(); navigate('/login'); }} className="btn-ghost p-2"><LogOut size={20} /></button>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
