import {useEffect,useRef,useState} from 'react';
import {Link,useLocation,useParams} from 'react-router-dom';
import {ArrowLeft,CheckCircle2,Printer,ShoppingBasket} from 'lucide-react';
import {cashierApi,methodLabel,rupiah,tanggal} from './cashier.api';
import type {CashierVisit} from './cashier.types';
import {errorMessage} from '../system-admin/user.api';
export default function CashierReceiptPage(){
 const {visitId}=useParams<{visitId:string}>();const location=useLocation();
 const [receipt,setReceipt]=useState<CashierVisit|null>(null);const [error,setError]=useState('');
 const autoPrint=useRef(false);
 useEffect(()=>{if(!visitId)return;let alive=true;void cashierApi.receipt(visitId).then(v=>{if(alive)setReceipt(v);}).catch(e=>{if(alive)setError(errorMessage(e));});return()=>{alive=false;};},[visitId]);
 useEffect(()=>{if(!receipt||autoPrint.current||!(location.state as {justPaid?:boolean}|null)?.justPaid)return;
  autoPrint.current=true; // Setelah pembayaran, preview cetak kuitansi ditampilkan (tetap pilih printer sendiri).
  const timer=window.setTimeout(()=>window.print(),350);return()=>window.clearTimeout(timer);
 },[receipt,location.state]);
 const invoice=receipt?.invoice;const payment=invoice?.payment;
 return <div className="space-y-5"><style>{`@media print { @page {size:80mm auto;margin:3mm} body * {visibility:hidden!important} #cashier-print-root,#cashier-print-root * {visibility:visible!important} #cashier-print-root {position:absolute!important;left:0!important;top:0!important;width:74mm!important;max-width:74mm!important;visibility:visible!important;padding:0!important;margin:0!important;border:none!important;box-shadow:none!important;background:white!important;color:black!important;font-size:11px!important} .receipt-no-print{display:none!important} }`}</style>
 <header className="receipt-no-print flex flex-wrap items-center justify-between gap-3"><Link className="inline-flex items-center gap-2 text-sm font-semibold text-primary" to="/cashier/invoices"><ArrowLeft size={18}/> Kembali ke Kasir</Link><div className="flex gap-2"><Link to="/cashier/invoices" className="clinic-button-secondary"><ShoppingBasket size={17}/> Transaksi berikutnya</Link><button className="clinic-button" disabled={!invoice} onClick={()=>window.print()}><Printer size={17}/> Cetak kuitansi</button></div></header>
 {error&&<p role="alert" className="notice-error receipt-no-print">{error}</p>}
 {!receipt&&!error&&<p className="text-sm text-muted">Memuat kuitansi...</p>}
 {receipt&&invoice&&payment&&<><div className="receipt-no-print rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"><p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18}/> Pembayaran lunas</p><p className="mt-1 text-sm">{receipt.hasPrescription?'Pasien dapat menerima obat dari Apoteker setelah petugas mengonfirmasi penyerahan.':'Kunjungan tanpa resep telah selesai.'} Kasir tidak melakukan panggilan ulang.</p></div>
 {['MCU','HEALTH_CERTIFICATE'].includes(receipt.visitType)&&<div className="receipt-no-print rounded-xl border border-teal-200 bg-teal-50 p-4"><h3 className="font-semibold text-primary">Dokumen pelayanan tersedia</h3><p className="mt-1 text-sm text-muted">{receipt.visitType==='MCU'?'Hasil Medical Check Up':'Surat Keterangan Sehat'} telah disahkan Dokter. Cetak dan minta tanda tangan serta cap manual setelahnya.</p><Link to={`/cashier/medical-document/${receipt.visitId}`} className="clinic-button mt-3 inline-flex"><Printer size={17}/> Cetak {receipt.visitType==='MCU'?'Hasil MCU':'Surat Keterangan Sehat'}</Link></div>}
 <div className="flex justify-center"><article id="cashier-print-root" className="w-full max-w-[400px] bg-white p-7 font-mono text-[12px] leading-relaxed text-slate-950 shadow-sm sm:border sm:border-line">
 <div className="text-center"><h1 className="text-base font-extrabold">KLINIK MEDIKA UTAMA</h1><p>BUKTI PEMBAYARAN</p><p>{invoice.number??'KUITANSI'}</p></div>
 <div className="my-4 border-t border-dashed border-slate-600"/>
 <div className="space-y-1"><p>Tanggal : {tanggal(payment.paidAt)}</p><p>Pasien  : {receipt.patient.name}</p><p>No. RM : {receipt.patient.rm??'—'}</p><p>Antrean : {receipt.queueNumber}</p><p>Kunjungan: {receipt.visitNumber??'—'}</p><p>Kasir   : {payment.cashierName}</p></div>
 <div className="my-4 border-t border-dashed border-slate-600"/>
 {invoice.items.map((x,i)=><div key={i} className="mb-3"><p className="font-semibold">{x.description}</p><div className="flex justify-between"><span>{x.quantity} {x.unit} × {rupiah(x.unitPrice)}</span><span>{rupiah(x.lineTotal)}</span></div></div>)}
 <div className="my-4 border-t border-dashed border-slate-600"/>
 <div className="space-y-1"><div className="flex justify-between font-extrabold"><span>TOTAL</span><span>{rupiah(invoice.total)}</span></div><div className="flex justify-between"><span>Metode</span><span>{methodLabel[payment.method]??payment.method}</span></div><div className="flex justify-between"><span>Uang diterima</span><span>{rupiah(payment.receivedAmount)}</span></div><div className="flex justify-between"><span>Kembalian</span><span>{rupiah(payment.changeAmount)}</span></div></div>
 <div className="my-4 border-t border-dashed border-slate-600"/><p className="text-center">LUNAS · TERIMA KASIH</p><p className="mt-2 text-center text-[10px]">Simpan kuitansi ini sebagai bukti pembayaran.</p>
 </article></div></>}
 </div>;
}
