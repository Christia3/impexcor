import { Router } from 'express';
import * as ctrl from '../controllers/coupons.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/validate/:code', ctrl.validateCoupon);
router.get('/', authenticate, authorize('admin'), ctrl.listCoupons);
router.post('/', authenticate, authorize('admin'), validate(ctrl.couponSchema), ctrl.createCoupon);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteCoupon);

export default router;
