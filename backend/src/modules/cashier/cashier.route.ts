import {Router} from 'express';
import {authenticate} from '../../middlewares/auth.middleware.ts';
import {requireRole,requirePermission} from '../../middlewares/permission.middleware.ts';
import {getAuth} from '../auth/auth.types.ts';
import {parseBody,parseId,wrap} from '../registration/registration.utils.ts';
import {paySchema} from './cashier.validation.ts';
import * as service from './cashier.service.ts';
const router=Router();
router.use(authenticate,requireRole('CASHIER'));
function send(res:import('express').Response,data:unknown,status=200){res.setHeader('Cache-Control','no-store');res.status(status).json({success:true,data});}
router.get('/summary',requirePermission('cashier.read'),wrap(async(_req,res)=>send(res,await service.summary())));
router.get('/tariffs',requirePermission('cashier.read'),wrap(async(_req,res)=>send(res,await service.tariffs())));
router.get('/invoices',requirePermission('cashier.read'),wrap(async(_req,res)=>send(res,await service.listInvoices())));
router.get('/payments',requirePermission('cashier.read'),wrap(async(_req,res)=>send(res,await service.listPayments())));
router.get('/invoices/:visitId',requirePermission('cashier.read'),wrap(async(req,res)=>send(res,await service.invoiceDetail(parseId(req.params.visitId)))));
router.get('/receipt/:visitId',requirePermission('cashier.read'),wrap(async(req,res)=>send(res,await service.receiptDetail(parseId(req.params.visitId)))));
router.get('/medical-document/:visitId',requirePermission('cashier.read'),wrap(async(req,res)=>send(res,await service.printableMedicalDocument(parseId(req.params.visitId)))));
router.post('/invoices/:visitId/pay',requirePermission('cashier.pay'),wrap(async(req,res)=>send(res,await service.pay(parseId(req.params.visitId),parseBody(paySchema,req.body),BigInt(getAuth(res).user.id)),201)));
export default router;
