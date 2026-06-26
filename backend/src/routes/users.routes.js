import { Router } from 'express';
import * as ctrl from '../controllers/users.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Profile (any authenticated user).
router.put('/me', validate(ctrl.updateProfileSchema), ctrl.updateProfile);

// Admin user management.
router.get('/', authorize('admin'), ctrl.listUsers);
router.post('/', authorize('admin'), validate(ctrl.createUserSchema), ctrl.createUser);
router.get('/:id', authorize('admin'), ctrl.getUser);
router.put('/:id', authorize('admin'), validate(ctrl.updateUserSchema), ctrl.updateUser);
router.delete('/:id', authorize('admin'), ctrl.deleteUser);

export default router;
