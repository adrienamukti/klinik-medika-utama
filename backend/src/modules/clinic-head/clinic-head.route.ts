import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.ts';
import { requirePermission, requireRole } from '../../middlewares/permission.middleware.ts';
import { wrap } from '../registration/registration.utils.ts';
import { getClinicDashboard, getClinicReport } from './clinic-head.service.ts';

const router = Router();
router.use(authenticate, requireRole('CLINIC_HEAD'), requirePermission('dashboard.clinic_head'));
router.get('/summary', wrap(async (_req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ success: true, data: await getClinicDashboard() });
}));
router.get('/reports/:kind', wrap(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');

  const kind = req.params.kind;

  if (typeof kind !== 'string') {
    res.status(400).json({
      success: false,
      message: 'Jenis laporan tidak valid.',
    });
    return;
  }

  const data = await getClinicReport(
    kind,
    req.query.from,
    req.query.to
  );

  res.json({
    success: true,
    data,
  });
}));
export default router;
