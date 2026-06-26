import { Router } from 'express';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import categoriesRoutes from './categories.routes.js';
import productsRoutes from './products.routes.js';
import ordersRoutes from './orders.routes.js';
import inventoryRoutes from './inventory.routes.js';
import customersRoutes from './customers.routes.js';
import couponsRoutes from './coupons.routes.js';
import reviewsRoutes from './reviews.routes.js';
import notificationsRoutes from './notifications.routes.js';
import impexcorRoutes from './impexcor.routes.js';
import reportsRoutes from './reports.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'impexcor-api' }));

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/categories', categoriesRoutes);
router.use('/products', productsRoutes);
router.use('/orders', ordersRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/customers', customersRoutes);
router.use('/coupons', couponsRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/impexcor', impexcorRoutes);
router.use('/reports', reportsRoutes);

export default router;
