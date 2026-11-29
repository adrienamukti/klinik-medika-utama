import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.ts';
import { requireRole, requirePermission } from '../../middlewares/permission.middleware.ts';
import * as controller from './schedule.controller.ts';

const router = Router();
router.use(authenticate, requireRole('SYSTEM_ADMIN'));
router.get('/', requirePermission('schedules.read'), controller.list);
router.get('/:id', requirePermission('schedules.read'), controller.detail);
router.post('/', requirePermission('schedules.create'), controller.create);
router.put('/:id', requirePermission('schedules.update'), controller.update);
router.patch('/:id/status', requirePermission('schedules.status'), controller.status);
export default router;
