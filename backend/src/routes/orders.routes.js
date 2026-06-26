import { Router } from 'express';
import * as ctrl from '../controllers/orders.controller.js';
import { orderInvoicePdf, orderQrCode } from '../controllers/reports.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', ctrl.listOrders);
router.post('/checkout', validate(ctrl.checkoutSchema), ctrl.checkout);
router.get('/:id', ctrl.getOrder);
router.get('/:id/invoice', orderInvoicePdf);
router.get('/:id/qrcode', orderQrCode);

router.patch('/:id/status', authorize('admin', 'sales_manager', 'warehouse_manager'), validate(ctrl.updateStatusSchema), ctrl.updateOrderStatus);
router.post('/:id/approve', authorize('admin', 'sales_manager'), ctrl.approveOrder);
router.post('/:id/reject', authorize('admin', 'sales_manager'), ctrl.rejectOrder);

export default router;
