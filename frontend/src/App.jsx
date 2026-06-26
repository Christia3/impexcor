import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { Spinner } from './components/ui';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Categories from './pages/Categories';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import UsersPage from './pages/Users';
import Coupons from './pages/Coupons';
import Farmers from './pages/Farmers';
import Stations from './pages/Stations';
import Batches from './pages/Batches';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import Shop from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Wishlist from './pages/Wishlist';
import Sustainability from './pages/Sustainability';

const ALL = ['admin', 'sales_manager', 'warehouse_manager', 'customer'];

function Home() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'customer') return <Navigate to="/shop" replace />;
  if (user.role === 'warehouse_manager') return <Navigate to="/inventory" replace />;
  return <Dashboard />;
}

function Shell({ children }) {
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { loading } = useAuth();
  if (loading) return <Spinner className="min-h-screen items-center" />;

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/" element={<ProtectedRoute roles={ALL}><Shell><Home /></Shell></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute roles={['admin', 'sales_manager']}><Shell><Products /></Shell></ProtectedRoute>} />
      <Route path="/categories" element={<ProtectedRoute roles={['admin']}><Shell><Categories /></Shell></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute roles={['admin', 'sales_manager', 'warehouse_manager']}><Shell><Orders /></Shell></ProtectedRoute>} />
      <Route path="/orders/:id" element={<ProtectedRoute roles={ALL}><Shell><OrderDetail /></Shell></ProtectedRoute>} />
      <Route path="/inventory" element={<ProtectedRoute roles={['admin', 'warehouse_manager']}><Shell><Inventory /></Shell></ProtectedRoute>} />
      <Route path="/customers" element={<ProtectedRoute roles={['admin', 'sales_manager']}><Shell><Customers /></Shell></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute roles={['admin']}><Shell><UsersPage /></Shell></ProtectedRoute>} />
      <Route path="/coupons" element={<ProtectedRoute roles={['admin']}><Shell><Coupons /></Shell></ProtectedRoute>} />
      <Route path="/farmers" element={<ProtectedRoute roles={['admin', 'warehouse_manager', 'sales_manager']}><Shell><Farmers /></Shell></ProtectedRoute>} />
      <Route path="/stations" element={<ProtectedRoute roles={['admin', 'warehouse_manager', 'sales_manager']}><Shell><Stations /></Shell></ProtectedRoute>} />
      <Route path="/batches" element={<ProtectedRoute roles={['admin', 'warehouse_manager', 'sales_manager']}><Shell><Batches /></Shell></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute roles={['admin', 'sales_manager']}><Shell><Reports /></Shell></ProtectedRoute>} />

      <Route path="/profile" element={<ProtectedRoute roles={ALL}><Shell><Profile /></Shell></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute roles={ALL}><Shell><Notifications /></Shell></ProtectedRoute>} />

      <Route path="/shop" element={<ProtectedRoute roles={ALL}><Shell><Shop /></Shell></ProtectedRoute>} />
      <Route path="/shop/:id" element={<ProtectedRoute roles={ALL}><Shell><ProductDetail /></Shell></ProtectedRoute>} />
      <Route path="/cart" element={<ProtectedRoute roles={['customer']}><Shell><Cart /></Shell></ProtectedRoute>} />
      <Route path="/checkout" element={<ProtectedRoute roles={['customer']}><Shell><Checkout /></Shell></ProtectedRoute>} />
      <Route path="/my-orders" element={<ProtectedRoute roles={['customer']}><Shell><Orders /></Shell></ProtectedRoute>} />
      <Route path="/wishlist" element={<ProtectedRoute roles={['customer']}><Shell><Wishlist /></Shell></ProtectedRoute>} />
      <Route path="/sustainability" element={<ProtectedRoute roles={ALL}><Shell><Sustainability /></Shell></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
