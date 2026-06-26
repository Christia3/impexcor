import { Router } from 'express';
import * as ctrl from '../controllers/reviews.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/wishlist', ctrl.listWishlist);
router.post('/wishlist/:productId', ctrl.addWishlist);
router.delete('/wishlist/:productId', ctrl.removeWishlist);
router.delete('/:id', authorize('admin'), ctrl.deleteReview);

export default router;
