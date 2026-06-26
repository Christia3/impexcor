import { Router } from 'express';
import * as ctrl from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/register', authLimiter, validate(ctrl.registerSchema), ctrl.register);
router.post('/login', authLimiter, validate(ctrl.loginSchema), ctrl.login);
router.get('/me', authenticate, ctrl.me);
router.get('/verify/:token', ctrl.verifyEmail);
router.post('/forgot-password', authLimiter, validate(ctrl.forgotSchema), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(ctrl.resetSchema), ctrl.resetPassword);
router.post('/change-password', authenticate, validate(ctrl.changePasswordSchema), ctrl.changePassword);

export default router;
