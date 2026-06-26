import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      dashboard: 'Dashboard', products: 'Products', orders: 'Orders', inventory: 'Inventory',
      customers: 'Customers', users: 'Users', categories: 'Categories', coupons: 'Coupons',
      reports: 'Reports', farmers: 'Farmers', stations: 'Washing Stations', batches: 'Coffee Batches',
      shop: 'Shop', cart: 'Cart', wishlist: 'Wishlist', myOrders: 'My Orders', profile: 'Profile',
      logout: 'Logout', login: 'Login', register: 'Register', sustainability: 'Sustainability',
      totalRevenue: 'Total Revenue', totalCustomers: 'Total Customers', totalProducts: 'Total Products',
      totalOrders: 'Total Orders', pendingOrders: 'Pending Orders', lowStock: 'Low Stock Alerts',
      addToCart: 'Add to Cart', checkout: 'Checkout', search: 'Search', welcome: 'Welcome',
    },
  },
  fr: {
    translation: {
      dashboard: 'Tableau de bord', products: 'Produits', orders: 'Commandes', inventory: 'Inventaire',
      customers: 'Clients', users: 'Utilisateurs', categories: 'Catégories', coupons: 'Coupons',
      reports: 'Rapports', farmers: 'Agriculteurs', stations: 'Stations de lavage', batches: 'Lots de café',
      shop: 'Boutique', cart: 'Panier', wishlist: 'Favoris', myOrders: 'Mes commandes', profile: 'Profil',
      logout: 'Déconnexion', login: 'Connexion', register: "S'inscrire", sustainability: 'Durabilité',
      totalRevenue: 'Revenu total', totalCustomers: 'Total clients', totalProducts: 'Total produits',
      totalOrders: 'Total commandes', pendingOrders: 'Commandes en attente', lowStock: 'Stock faible',
      addToCart: 'Ajouter au panier', checkout: 'Paiement', search: 'Rechercher', welcome: 'Bienvenue',
    },
  },
  rw: {
    translation: {
      dashboard: 'Imbonerahamwe', products: 'Ibicuruzwa', orders: 'Amabwiriza', inventory: 'Ububiko',
      customers: 'Abakiriya', users: 'Abakoresha', categories: 'Ibyiciro', coupons: 'Amakuponi',
      reports: 'Raporo', farmers: 'Abahinzi', stations: 'Amasitasiyo yo koza', batches: 'Imitwe ya kawa',
      shop: 'Iduka', cart: 'Agatebo', wishlist: 'Ibyifuzo', myOrders: 'Amabwiriza yanjye', profile: 'Umwirondoro',
      logout: 'Sohoka', login: 'Injira', register: 'Iyandikishe', sustainability: 'Iramba',
      totalRevenue: 'Amafaranga yinjiye', totalCustomers: 'Abakiriya bose', totalProducts: 'Ibicuruzwa byose',
      totalOrders: 'Amabwiriza yose', pendingOrders: 'Amabwiriza ategereje', lowStock: 'Ububiko buke',
      addToCart: 'Shyira mu gatebo', checkout: 'Kwishyura', search: 'Shakisha', welcome: 'Murakaza neza',
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem('lang') || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
