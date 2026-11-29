import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.ts';
import { requireRole, requirePermission } from '../../middlewares/permission.middleware.ts';
import * as controller from './room.controller.ts';

const router = Router();
router.use(authenticate, requireRole('SYSTEM_ADMIN'));
router.get('/', requirePermission('rooms.read'), controller.list);
router.get('/:id', requirePermission('rooms.read'), controller.detail);
router.post('/', requirePermission('rooms.create'), controller.create);
router.put('/:id', requirePermission('rooms.update'), controller.update);
router.patch('/:id/status', requirePermission('rooms.status'), controller.status);
export default router;
