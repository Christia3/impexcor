import { Router } from 'express';
import * as ctrl from '../controllers/products.controller.js';
import * as reviews from '../controllers/reviews.controller.js';
import * as impexcor from '../controllers/impexcor.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', ctrl.listProducts);
router.get('/:id', ctrl.getProduct);
router.get('/:productId/trace', impexcor.traceProduct);
router.get('/:productId/reviews', reviews.listProductReviews);
router.post('/:productId/reviews', authenticate, validate(reviews.reviewSchema), reviews.createReview);

router.post('/', authenticate, authorize('admin'), validate(ctrl.productSchema), ctrl.createProduct);
router.put('/:id', authenticate, authorize('admin'), validate(ctrl.updateProductSchema), ctrl.updateProduct);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteProduct);

export default router;
