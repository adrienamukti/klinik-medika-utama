import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.ts';
import { requireRole, requirePermission } from '../../middlewares/permission.middleware.ts';
import * as controller from './doctor.controller.ts';

const router = Router();
router.use(authenticate, requireRole('SYSTEM_ADMIN'));
router.get('/', requirePermission('doctors.read'), controller.list);
router.get('/:id', requirePermission('doctors.read'), controller.detail);
export default router;
