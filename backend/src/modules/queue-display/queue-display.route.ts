import {Router} from 'express';
import {queueDisplaySnapshot} from './queue-display.service.ts';
const router=Router();
// Layar TV: hanya nomor antrean, poli, ruangan; tidak ada NIK/nama/keluhan.
router.get('/',async(_req,res,next)=>{
    try{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await queueDisplaySnapshot()});}
    catch(err){next(err);}
});
export default router;
