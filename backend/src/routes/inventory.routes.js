import { Router } from 'express';
import * as ctrl from '../controllers/inventory.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin', 'warehouse_manager'));

router.get('/', ctrl.listInventory);
router.get('/low-stock', ctrl.getLowStock);
router.get('/movements', ctrl.listMovements);
router.put('/:productId', validate(ctrl.updateInventorySchema), ctrl.updateInventory);
router.post('/:productId/movements', validate(ctrl.stockMovementSchema), ctrl.recordMovement);

export default router;
