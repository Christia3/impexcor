import { Router } from 'express';
import * as ctrl from '../controllers/categories.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', ctrl.listCategories);
router.post('/', authenticate, authorize('admin'), validate(ctrl.categorySchema), ctrl.createCategory);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateCategory);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteCategory);

export default router;
