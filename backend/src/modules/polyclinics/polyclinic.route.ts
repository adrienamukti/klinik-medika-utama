import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.ts';
import { requireRole, requirePermission } from '../../middlewares/permission.middleware.ts';
import * as controller from './polyclinic.controller.ts';

const router = Router();
router.use(authenticate, requireRole('SYSTEM_ADMIN'));
router.get('/', requirePermission('polyclinics.read'), controller.list);
router.get('/:id', requirePermission('polyclinics.read'), controller.detail);
router.post('/', requirePermission('polyclinics.create'), controller.create);
router.put('/:id', requirePermission('polyclinics.update'), controller.update);
router.patch('/:id/status', requirePermission('polyclinics.status'), controller.status);
export default router;
