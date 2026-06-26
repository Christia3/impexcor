import { Router } from 'express';
import * as ctrl from '../controllers/customers.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin', 'sales_manager'));

router.get('/', ctrl.listCustomers);
router.get('/:id', ctrl.getCustomer);

export default router;
