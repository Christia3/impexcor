import { Router } from 'express';
import * as ctrl from '../controllers/impexcor.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const staff = authorize('admin', 'warehouse_manager', 'sales_manager');

// Public sustainability report.
router.get('/sustainability', ctrl.sustainabilityReport);

// Washing stations
router.get('/stations', ctrl.listStations);
router.post('/stations', authenticate, authorize('admin', 'warehouse_manager'), validate(ctrl.stationSchema), ctrl.createStation);
router.put('/stations/:id', authenticate, authorize('admin', 'warehouse_manager'), ctrl.updateStation);
router.delete('/stations/:id', authenticate, authorize('admin'), ctrl.deleteStation);

// Farmers
router.get('/farmers', authenticate, staff, ctrl.listFarmers);
router.post('/farmers', authenticate, authorize('admin', 'warehouse_manager'), validate(ctrl.farmerSchema), ctrl.createFarmer);
router.put('/farmers/:id', authenticate, authorize('admin', 'warehouse_manager'), ctrl.updateFarmer);
router.delete('/farmers/:id', authenticate, authorize('admin'), ctrl.deleteFarmer);

// Coffee batches
router.get('/batches', authenticate, staff, ctrl.listBatches);
router.post('/batches', authenticate, authorize('admin', 'warehouse_manager'), validate(ctrl.batchSchema), ctrl.createBatch);
router.put('/batches/:id', authenticate, authorize('admin', 'warehouse_manager'), ctrl.updateBatch);
router.delete('/batches/:id', authenticate, authorize('admin'), ctrl.deleteBatch);

export default router;
