import { Router } from 'express';
import * as ctrl from '../controllers/reports.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin', 'sales_manager'));

router.get('/dashboard', ctrl.dashboard);
router.get('/sales', ctrl.salesReport);
router.get('/sales/export/excel', ctrl.exportSalesExcel);
router.get('/sales/export/pdf', ctrl.exportSalesPdf);
router.get('/audit-logs', authorize('admin'), ctrl.listAuditLogs);

export default router;
